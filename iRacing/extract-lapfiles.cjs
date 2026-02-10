/**
 * iRacing Lapfile Extractor — Incremental
 * ========================================
 * Extracts telemetry & lap data from iRacing .olap / .blap files.
 * Run this whenever new tracks/sessions are added to the lapfiles folder.
 *
 * Usage:
 *   node iRacing/extract-lapfiles.cjs          # Incremental — only new/changed files
 *   node iRacing/extract-lapfiles.cjs --all    # Force full re-extraction
 *
 * Output → exports/iracing_lapfiles/
 *   _index.json           Master index + metadata (always regenerated)
 *   _all_laptimes.csv     All lap records (always regenerated)
 *   _all_telemetry.csv    Full telemetry (always regenerated)
 *   _manifest.json        Tracks source file sizes/dates for incremental detection
 *   + per-file JSON with full telemetry
 *
 * FILE FORMAT (iRacing OLAP/BLAP v3):
 * ====================================
 * [0x000] Header: magic(4) + version(i32) + flags(i32) + customerID(i32)
 * [0x010] Driver name (64 bytes, null-padded ASCII)
 * [0x088] Car class ID (i32) + car internal name (64 bytes)
 * [0x0D0] Class rating + class label + 3x paint/livery strings
 * [0x144] Driver/session flags
 * [0x150] Repeated customerID + driver last name (64 bytes)
 * [0x1D8] Helmet/suit paint string
 * [0x200] Block 2 flags
 * [0x280] Mirror of driver/car/paint block (for multi-class rendering)
 * [0x3B0] Session reference block
 * [0x4FE] Car name (full) + track path + 3x season date strings
 * [0x5B0] Track length float + counters
 * [0x5C0] Lap records (N x 32 bytes each):
 *           startTime(f32), endTime(f32), sampleCount(i16), flags(i16),
 *           avgSpeedMetric(f32), reserved(i32), reserved(i32),
 *           trackDistance(f32), lapStatus(i32)
 * [after laps] Telemetry block: best lap samples only (28 bytes each):
 *           trackPos(f32), lateralOffset(f32), heading(f32),
 *           pitch(f32), roll(f32), field6(f32), packed(u32)
 *           packed = [byte3:flags][byte2:0xFF][byte1:speed_int][byte0:speed_frac]
 *           speed (km/h) = byte1 + byte0/256
 *
 * The telemetry block is pre-allocated for ALL laps but only the best
 * lap's data is written (from offset 0). Remaining space is zero-filled.
 */
const fs = require('fs');
const path = require('path');
const { parseOlapBuffer, generateFingerprint } = require('./driver-settings-extractor.cjs');

// ===================== CONFIG =====================

const LAPFILES_DIR = path.join('C:', 'Users', 'danym', 'OneDrive', 'Documents', 'iRacing', 'lapfiles');
const OUTPUT_DIR = path.join(__dirname, '..', 'exports', 'iracing_lapfiles');
const MANIFEST_PATH = path.join(OUTPUT_DIR, '_manifest.json');

const FORCE_ALL = process.argv.includes('--all');

// ===================== UTILITIES =====================

function readStr(buf, offset, length) {
  const end = buf.indexOf(0, offset);
  const realEnd = end >= offset && end < offset + length ? end : offset + length;
  return buf.toString('ascii', offset, realEnd).trim();
}

function parsePaint(str) {
  if (!str || str.length < 3) return null;
  const p = str.split(',');
  if (p.length >= 4) {
    return {
      raw: str, index: parseInt(p[0], 10) || 0,
      primary: '#' + p[1], secondary: '#' + p[2], tertiary: '#' + p[3],
      ...(p[4] ? { quaternary: '#' + p[4] } : {}),
      ...(p[5] ? { quinary: '#' + p[5] } : {}),
    };
  }
  return { raw: str };
}

function formatLapTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) return 'INVALID';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

const CAR_NAMES = {
  acuransxevo22gt3: 'Acura NSX Evo 22 GT3',
  amvantageevogt3: 'Aston Martin Vantage Evo GT3',
  audir18: 'Audi R18',
  audir8lmsevo2gt3: 'Audi R8 LMS Evo 2 GT3',
  bmwm4gt3: 'BMW M4 GT3',
  bmwm8gte: 'BMW M8 GTE',
  chevyvettez06rgt3: 'Chevrolet Corvette Z06R GT3',
  crosscartn11: 'CrossCar TN1.1',
  dallarair18: 'Dallara IR-18 IndyCar',
  dirtministock: 'Dirt Mini Stock',
  ferrari296gt3: 'Ferrari 296 GT3',
  ferrari499p: 'Ferrari 499P',
  'fordgt\\gt3': 'Ford GT GT3',
  fordgtgt3: 'Ford GT GT3',
  fordmustanggt3: 'Ford Mustang GT3',
  formulavee: 'Formula Vee',
  lotus79: 'Lotus 79',
  mclaren720sgt3: 'McLaren 720S GT3',
  mercedesamgevogt3: 'Mercedes AMG Evo GT3',
  porsche963gtp: 'Porsche 963 GTP',
  porsche9922cup: 'Porsche 992/2 Cup',
  porsche992cup: 'Porsche 992 Cup',
  porsche992rgt3: 'Porsche 992R GT3',
  'protrucks\\pro2lite': 'Pro Trucks Pro 2 Lite',
  protruckspro2lite: 'Pro Trucks Pro 2 Lite',
  radicalsr10: 'Radical SR10',
  raygr22: 'Ray GR22',
  superformulalights324: 'Super Formula Lights 324',
  'vwbeetlegrc\\lite': 'VW Beetle GRC Lite',
  vwbeetlegrclite: 'VW Beetle GRC Lite',
};

// ===================== MANIFEST =====================

function loadManifest() {
  if (FORCE_ALL) return {};
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function fileFingerprint(filePath) {
  const stat = fs.statSync(filePath);
  return `${stat.size}:${stat.mtimeMs}`;
}

// ===================== PARSER =====================

function parseFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const size = buf.length;
  const r = {};

  // === HEADER ===
  r.magic = buf.toString('ascii', 0, 4);
  r.fileType = r.magic === 'OLAP' ? 'Optimal Lap' : r.magic === 'BLAP' ? 'Best Lap' : 'Unknown';
  r.formatVersion = buf.readInt32LE(4);
  r.headerFlags = buf.readInt32LE(8);
  r.customerID = buf.readInt32LE(12);

  // === DRIVER ===
  r.driverName = readStr(buf, 0x10, 64);
  r.driverLastName = readStr(buf, 0x15A, 64);

  // === CAR ===
  r.carClassID = buf.readInt32LE(0x88);
  r.carInternalName = readStr(buf, 0x90, 64);
  r.carDisplayName = CAR_NAMES[r.carInternalName] || r.carInternalName;

  // === CLASS/RATING ===
  r.iRatingOrClassID = buf.readInt32LE(0xD0);
  r.classLabel = readStr(buf, 0xD4, 16);

  // === LIVERY ===
  const paint1str = readStr(buf, 0xE4, 30);
  const paint2str = readStr(buf, 0x104, 30);
  const paint3str = readStr(buf, 0x124, 30);
  const helmetStr = readStr(buf, 0x1DE, 40);
  r.livery = {
    carPaint1: parsePaint(paint1str),
    carPaint2: parsePaint(paint2str),
    carPaint3: parsePaint(paint3str),
    helmet: parsePaint(helmetStr),
  };

  // === SESSION FLAGS ===
  r.sessionFlags = {
    byte_144: buf.readUInt8(0x144),
    byte_148: buf.readUInt8(0x148),
    byte_149: buf.readUInt8(0x149),
    byte_14A: buf.readUInt8(0x14A),
    byte_14B: buf.readUInt8(0x14B),
    byte_14C: buf.readUInt8(0x14C),
    byte_14D: buf.readUInt8(0x14D),
    byte_14E: buf.readUInt8(0x14E),
    byte_14F: buf.readUInt8(0x14F),
  };

  // === TRACK + DATES ===
  r.carNameFull = readStr(buf, 0x4FE, 48);
  r.trackPath = readStr(buf, 0x534, 64);
  r.trackVenue = '';
  r.trackConfig = '';
  if (r.trackPath) {
    const tp = r.trackPath.replace(/\//g, '\\').split('\\');
    r.trackVenue = tp[0] || '';
    r.trackConfig = tp[1] || '';
  }

  r.seasonDate1 = readStr(buf, 0x57E, 14);
  r.seasonDate2 = readStr(buf, 0x58E, 14);
  r.seasonDate3 = readStr(buf, 0x59E, 14);

  const parseDt = (d) => {
    if (!d) return null;
    const p = d.split('.');
    return p.length >= 3 ? { year: +p[0], month: +p[1], day: +p[2], build: p[3] || '0' } : null;
  };
  r.dates = {
    date1: parseDt(r.seasonDate1),
    date2: parseDt(r.seasonDate2),
    date3: parseDt(r.seasonDate3),
  };

  // === PRE-LAP DATA ===
  r.trackLengthMetric = buf.readFloatLE(0x5B0);
  r.preLapInt1 = buf.readInt32LE(0x5B4);
  r.preLapInt2 = buf.readInt32LE(0x5B8);
  r.preLapInt3 = buf.readInt32LE(0x5BC);

  // === LAP RECORDS ===
  r.laps = [];
  let offset = 0x5C0;
  let bestLapIdx = -1;
  let bestLapTime = Infinity;

  for (let i = 0; i < 50; i++) {
    if (offset + 32 > size) break;
    const st = buf.readFloatLE(offset);
    const et = buf.readFloatLE(offset + 4);
    const lt = et - st;
    if (i > 0 && (lt < 0 || lt > 50000 || (st === 0 && et === 0))) break;

    const sampleCount = buf.readInt16LE(offset + 8);
    const lapFlags = buf.readInt16LE(offset + 10);
    const avgSpeedMetric = buf.readFloatLE(offset + 12);
    const reserved1 = buf.readInt32LE(offset + 16);
    const reserved2 = buf.readInt32LE(offset + 20);
    const trackDistance = buf.readFloatLE(offset + 24);
    const lapStatus = buf.readInt32LE(offset + 28);

    const lap = {
      lapNumber: i + 1,
      lapIndex: i,
      startTimeSeconds: parseFloat(st.toFixed(3)),
      endTimeSeconds: parseFloat(et.toFixed(3)),
      lapTimeSeconds: parseFloat(lt.toFixed(3)),
      lapTimeFormatted: formatLapTime(lt),
      telemetrySampleCount: sampleCount,
      lapFlags,
      avgSpeedMetric: parseFloat(avgSpeedMetric.toFixed(4)),
      trackDistanceKm: parseFloat(trackDistance.toFixed(4)),
      lapStatus,
      hasTelemetry: trackDistance > 0,
    };

    r.laps.push(lap);

    if (lt > 0.1 && lt < bestLapTime) {
      bestLapTime = lt;
      bestLapIdx = i;
    }

    offset += 32;
  }

  r.bestLap = bestLapIdx >= 0 ? {
    lapNumber: bestLapIdx + 1,
    lapIndex: bestLapIdx,
    timeSeconds: parseFloat(bestLapTime.toFixed(3)),
    timeFormatted: formatLapTime(bestLapTime),
  } : null;

  r.totalLaps = r.laps.length;
  r.totalAllocatedSamples = r.laps.reduce((a, l) => a + l.telemetrySampleCount, 0);

  // === TELEMETRY ===
  const SAMPLE_SIZE = 28;
  const telStart = offset;
  r.telemetryOffset = '0x' + telStart.toString(16);

  // Find actual non-zero sample count
  let realSampleCount = 0;
  for (let i = telStart; i + SAMPLE_SIZE <= size; i += SAMPLE_SIZE) {
    const pos = buf.readFloatLE(i);
    const lat = buf.readFloatLE(i + 4);
    const head = buf.readFloatLE(i + 8);
    if (pos === 0 && lat === 0 && head === 0) break;
    realSampleCount++;
  }

  r.telemetry = {
    sampleSize: SAMPLE_SIZE,
    allocatedSamples: r.totalAllocatedSamples,
    activeSamples: realSampleCount,
    allocatedBytes: r.totalAllocatedSamples * SAMPLE_SIZE,
    activeBytes: realSampleCount * SAMPLE_SIZE,
    samples: [],
    perLapSummary: [],
  };

  // Read all active samples
  let maxTrackPos = 0;
  let prevPos = 0;
  let lapBoundaries = [0];

  for (let i = 0; i < realSampleCount; i++) {
    const sOff = telStart + i * SAMPLE_SIZE;

    const trackPos = buf.readFloatLE(sOff);
    const lateral = buf.readFloatLE(sOff + 4);
    const heading = buf.readFloatLE(sOff + 8);
    const pitch = buf.readFloatLE(sOff + 12);
    const roll = buf.readFloatLE(sOff + 16);
    const field6 = buf.readFloatLE(sOff + 20);
    const packed = buf.readUInt32LE(sOff + 24);

    // Decode packed field
    const flagsByte = (packed >> 24) & 0xFF;
    const alwaysFF = (packed >> 16) & 0xFF;
    const speedInt = (packed >> 8) & 0xFF;
    const speedFrac = packed & 0xFF;
    const speedKph = speedInt + speedFrac / 256;

    // Detect lap boundary
    if (i > 0 && trackPos < prevPos - 1.0) {
      lapBoundaries.push(i);
    }

    const sample = {
      i,
      trackPositionKm: parseFloat(trackPos.toFixed(6)),
      lateralOffsetM: parseFloat(lateral.toFixed(6)),
      headingRad: parseFloat(heading.toFixed(6)),
      headingDeg: parseFloat((heading * 180 / Math.PI).toFixed(2)),
      pitchRad: parseFloat(pitch.toFixed(6)),
      pitchDeg: parseFloat((pitch * 180 / Math.PI).toFixed(2)),
      rollRad: parseFloat(roll.toFixed(6)),
      rollDeg: parseFloat((roll * 180 / Math.PI).toFixed(2)),
      field6: parseFloat(field6.toFixed(6)),
      speedKph: parseFloat(speedKph.toFixed(2)),
      flagsByte,
      packedHex: '0x' + (packed >>> 0).toString(16).padStart(8, '0'),
    };

    r.telemetry.samples.push(sample);
    if (trackPos > maxTrackPos) maxTrackPos = trackPos;
    prevPos = trackPos;
  }

  // Statistics
  if (realSampleCount > 0) {
    const statOf = (arr) => {
      if (arr.length === 0) return { min: 0, max: 0, avg: 0, range: 0 };
      const min = Math.min(...arr);
      const max = Math.max(...arr);
      const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
      return {
        min: parseFloat(min.toFixed(4)),
        max: parseFloat(max.toFixed(4)),
        avg: parseFloat(avg.toFixed(4)),
        range: parseFloat((max - min).toFixed(4)),
      };
    };

    const spdArr = r.telemetry.samples.map(s => s.speedKph).filter(s => s > 1);

    r.telemetry.statistics = {
      trackPosition: statOf(r.telemetry.samples.map(s => s.trackPositionKm)),
      lateralOffset: statOf(r.telemetry.samples.map(s => s.lateralOffsetM)),
      heading: statOf(r.telemetry.samples.map(s => s.headingDeg)),
      pitch: statOf(r.telemetry.samples.map(s => s.pitchDeg)),
      roll: statOf(r.telemetry.samples.map(s => s.rollDeg)),
      speed: statOf(spdArr),
    };

    r.telemetry.maxTrackPositionKm = parseFloat(maxTrackPos.toFixed(4));

    if (realSampleCount > 1) {
      r.telemetry.avgSampleSpacingKm = parseFloat((maxTrackPos / (realSampleCount - 1)).toFixed(6));
    }
  }

  // Lap boundaries + per-lap telemetry
  r.telemetry.lapBoundaries = lapBoundaries;
  r.telemetry.telemetryLapCount = lapBoundaries.length;

  for (let lb = 0; lb < lapBoundaries.length; lb++) {
    const start = lapBoundaries[lb];
    const end = lb + 1 < lapBoundaries.length ? lapBoundaries[lb + 1] : realSampleCount;
    const lapSamples = r.telemetry.samples.slice(start, end);
    if (lapSamples.length === 0) continue;

    const speeds = lapSamples.map(s => s.speedKph).filter(s => s > 1);
    const positions = lapSamples.map(s => s.trackPositionKm);

    r.telemetry.perLapSummary.push({
      telemetryLapIndex: lb,
      sampleRange: [start, end - 1],
      sampleCount: lapSamples.length,
      trackPosRange: [positions[0], positions[positions.length - 1]],
      maxPosition: parseFloat(Math.max(...positions).toFixed(4)),
      speedMin: speeds.length ? parseFloat(Math.min(...speeds).toFixed(2)) : 0,
      speedMax: speeds.length ? parseFloat(Math.max(...speeds).toFixed(2)) : 0,
      speedAvg: speeds.length ? parseFloat((speeds.reduce((a, b) => a + b, 0) / speeds.length).toFixed(2)) : 0,
    });
  }

  // === DECODED SESSION/AIDS/FINGERPRINT (from driver-settings-extractor) ===
  try {
    const decoded = parseOlapBuffer(buf);
    r.sessionType = decoded.session.type;
    r.drivingAids = decoded.drivingConfig.aids;
    r.driverProfile = {
      customerID: decoded.driver.customerID,
      displayName: decoded.driver.displayName,
      lastName: decoded.driver.lastName,
      reversedName: decoded.driver.reversedName,
      initials: decoded.driver.initials,
    };
    r.carResolved = {
      uniqueID: decoded.car.uniqueID,
      resolvedName: decoded.car.resolvedName,
      categoryCode: decoded.car.categoryCode,
    };
    r.trackDecoded = {
      venue: decoded.track.venue,
      config: decoded.track.config,
      capacityIndex: decoded.track.capacityIndex,
      capacityLabel: decoded.track.capacityLabel,
    };
    r.dates = {
      ...r.dates,
      season1: decoded.dates.season1,
      season2: decoded.dates.season2,
      season3: decoded.dates.season3,
    };
    r.fingerprint = generateFingerprint(decoded);
  } catch (e) {
    r._decodingError = e.message;
  }

  // === MIRROR BLOCK ===
  r.mirrorBlock = {
    customerID: buf.readInt32LE(0x284),
    driverName: readStr(buf, 0x28C, 64),
    carClassID: buf.readInt32LE(0x2D0),
    carName: readStr(buf, 0x2D4, 64),
    classLabel: readStr(buf, 0x314, 16),
    paint1: readStr(buf, 0x326, 30),
    paint2: readStr(buf, 0x346, 30),
    paint3: readStr(buf, 0x366, 30),
    helmet: readStr(buf, 0x38A, 40),
  };

  return r;
}

// ===================== MAIN =====================

function run() {
  console.log('='.repeat(70));
  console.log('  iRacing Lapfile Extractor');
  console.log('  Mode: ' + (FORCE_ALL ? 'FULL (--all)' : 'INCREMENTAL'));
  console.log('='.repeat(70));

  if (!fs.existsSync(LAPFILES_DIR)) {
    console.error(`\n  Source not found: ${LAPFILES_DIR}`);
    console.error('  Make sure iRacing lapfiles folder exists.\n');
    process.exit(1);
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // Load previous manifest for incremental detection
  const prevManifest = loadManifest();

  // Discover all source files
  const trackFolders = fs.readdirSync(LAPFILES_DIR).filter(f =>
    fs.statSync(path.join(LAPFILES_DIR, f)).isDirectory()
  );

  const sourceFiles = [];
  for (const trackFolder of trackFolders) {
    const trackDir = path.join(LAPFILES_DIR, trackFolder);
    const files = fs.readdirSync(trackDir).filter(f => f.endsWith('.olap') || f.endsWith('.blap'));
    for (const file of files) {
      sourceFiles.push({ trackFolder, file, filePath: path.join(trackDir, file) });
    }
  }

  // Determine which files need processing
  const newManifest = {};
  const toProcess = [];
  let skipped = 0;

  for (const src of sourceFiles) {
    const key = `${src.trackFolder}/${src.file}`;
    const fp = fileFingerprint(src.filePath);
    newManifest[key] = fp;

    if (!FORCE_ALL && prevManifest[key] === fp) {
      skipped++;
    } else {
      toProcess.push(src);
    }
  }

  // Detect removed files
  const removedKeys = Object.keys(prevManifest).filter(k => !newManifest[k]);

  console.log(`\n  Source:  ${LAPFILES_DIR}`);
  console.log(`  Output:  ${OUTPUT_DIR}`);
  console.log(`  Found:   ${sourceFiles.length} files across ${trackFolders.length} track folders`);
  console.log(`  New/Changed: ${toProcess.length}  |  Unchanged: ${skipped}  |  Removed: ${removedKeys.length}\n`);

  // Clean up JSON exports for removed files
  for (const key of removedKeys) {
    const [tf, f] = key.split('/');
    const isBlap = f.endsWith('.blap');
    const tag = isBlap ? 'BLAP' : 'OLAP';
    const safeName = `${tf.replace(/[^a-z0-9_-]/gi, '_')}__${f.replace(/\.[ob]lap$/, '')}_${tag}.json`;
    const jsonPath = path.join(OUTPUT_DIR, safeName);
    if (fs.existsSync(jsonPath)) {
      fs.unlinkSync(jsonPath);
      console.log(`  [REMOVED] ${key}`);
    }
  }

  // Process new/changed files — extract individual JSONs
  const results = new Map(); // key -> parsed result
  let processed = 0;
  let errors = 0;

  for (const src of toProcess) {
    try {
      const p = parseFile(src.filePath);
      const key = `${src.trackFolder}/${src.file}`;
      results.set(key, p);

      // Store source metadata for incremental rebuilds
      p._source = {
        trackFolder: src.trackFolder,
        fileName: src.file,
        sourceKey: key,
      };

      const isBlap = src.file.endsWith('.blap');
      const tag = isBlap ? 'BLAP' : 'OLAP';
      const safeName = `${src.trackFolder.replace(/[^a-z0-9_-]/gi, '_')}__${src.file.replace(/\.[ob]lap$/, '')}_${tag}`;
      fs.writeFileSync(path.join(OUTPUT_DIR, `${safeName}.json`), JSON.stringify(p, null, 2));

      processed++;
      const spdInfo = p.telemetry.statistics?.speed;
      const spdStr = spdInfo && spdInfo.max > 0 ? ` | spd: ${spdInfo.avg.toFixed(0)}-${spdInfo.max.toFixed(0)} kph` : '';
      console.log(`  [${processed}/${toProcess.length}] ${key} => ${p.totalLaps} laps | best: ${p.bestLap?.timeFormatted || 'N/A'} | ${p.telemetry.activeSamples} tel${spdStr}`);
    } catch (e) {
      errors++;
      console.error(`  ERROR: ${src.trackFolder}/${src.file}: ${e.message}`);
    }
  }

  // Now re-read ALL existing JSONs to rebuild the master index + CSVs
  // (includes both newly processed and previously extracted files)
  console.log('\n  Rebuilding master index and CSVs from all extracted files...');

  const allJsonFiles = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.json') && !f.startsWith('_'));

  const masterIndex = {
    generated: new Date().toISOString(),
    source: LAPFILES_DIR,
    driver: null,
    customerID: null,
    summary: { total: 0, olap: 0, blap: 0, tracks: 0, cars: 0, totalTelemetrySamples: 0 },
    sessionTypeBreakdown: {},
    drivingAidBreakdown: {},
    driverFingerprint: null,
    tracks: [],
    cars: [],
    trackCarMatrix: {},
    bestLapsPerTrack: {},
    files: [],
  };

  const allCarSet = new Set();
  const allTrackSet = new Set();
  const trackCarMap = {};
  let totalSamples = 0;

  let lapCsv = 'Track,TrackConfig,Car,CarDisplayName,FileType,Date,LapNumber,LapTimeSeconds,LapTimeFormatted,SampleCount,AvgSpeedMetric,TrackDistanceKm,LapStatus,IsBestLap\n';
  const telCsvLines = [];

  for (const jsonFile of allJsonFiles) {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(OUTPUT_DIR, jsonFile), 'utf8'));

      masterIndex.summary.total++;
      const isBlap = p.magic === 'BLAP';
      if (isBlap) masterIndex.summary.blap++;
      else masterIndex.summary.olap++;

      if (!masterIndex.driver) {
        masterIndex.driver = p.driverName;
        masterIndex.customerID = p.customerID;
      }

      const trackFolder = p._source?.trackFolder || p.trackVenue || (p.trackPath ? p.trackPath.split(/[/\\]/)[0] : 'unknown');
      allCarSet.add(p.carInternalName);
      allTrackSet.add(trackFolder);
      if (!trackCarMap[trackFolder]) trackCarMap[trackFolder] = new Set();
      trackCarMap[trackFolder].add(p.carInternalName);
      totalSamples += (p.telemetry?.activeSamples || 0);

      const tag = isBlap ? 'BLAP' : 'OLAP';

      masterIndex.files.push({
        file: p._source?.sourceKey || `${trackFolder}/${p.carInternalName}.${isBlap ? 'blap' : 'olap'}`,
        exportFile: jsonFile,
        type: p.magic,
        car: p.carInternalName,
        carDisplay: p.carDisplayName,
        track: p.trackPath || trackFolder,
        date: p.seasonDate1,
        totalLaps: p.totalLaps,
        bestLap: p.bestLap,
        sessionType: p.sessionType || null,
        drivingAids: p.drivingAids || null,
        telemetry: {
          activeSamples: p.telemetry?.activeSamples || 0,
          maxTrackPosKm: p.telemetry?.maxTrackPositionKm || 0,
          speedStats: p.telemetry?.statistics?.speed || null,
          telemetryLapCount: p.telemetry?.telemetryLapCount || 0,
        },
      });

      // Aggregate session types
      if (p.sessionType?.name) {
        masterIndex.sessionTypeBreakdown[p.sessionType.name] = (masterIndex.sessionTypeBreakdown[p.sessionType.name] || 0) + 1;
      }

      // Aggregate driving aids
      if (p.drivingAids?.label) {
        masterIndex.drivingAidBreakdown[p.drivingAids.label] = (masterIndex.drivingAidBreakdown[p.drivingAids.label] || 0) + 1;
      }

      // Capture first fingerprint as driver fingerprint
      if (!masterIndex.driverFingerprint && p.fingerprint) {
        masterIndex.driverFingerprint = {
          customerID: p.fingerprint.customerID,
          driverName: p.fingerprint.driverName,
          l1_identity: p.fingerprint.l1_identity,
        };
      }

      // Lap CSV
      for (const lap of (p.laps || [])) {
        const isBest = p.bestLap && lap.lapIndex === p.bestLap.lapIndex;
        lapCsv += `"${trackFolder}","${p.trackConfig || ''}","${p.carInternalName}","${p.carDisplayName}","${tag}","${p.seasonDate1 || ''}",${lap.lapNumber},${lap.lapTimeSeconds},"${lap.lapTimeFormatted}",${lap.telemetrySampleCount},${lap.avgSpeedMetric},${lap.trackDistanceKm},${lap.lapStatus},${isBest}\n`;
      }

      // Telemetry CSV
      for (const s of (p.telemetry?.samples || [])) {
        telCsvLines.push(`"${trackFolder}","${p.carInternalName}","${tag}",${s.i},${s.trackPositionKm},${s.lateralOffsetM},${s.headingDeg},${s.pitchDeg},${s.rollDeg},${s.speedKph},${s.flagsByte}`);
      }

      // Best lap per track
      if (p.bestLap) {
        const key = trackFolder;
        if (!masterIndex.bestLapsPerTrack[key] || p.bestLap.timeSeconds < masterIndex.bestLapsPerTrack[key].timeSeconds) {
          masterIndex.bestLapsPerTrack[key] = {
            ...p.bestLap,
            car: p.carInternalName,
            carDisplay: p.carDisplayName,
            fileType: tag,
          };
        }
      }
    } catch (e) {
      console.error(`  WARN: Could not read ${jsonFile}: ${e.message}`);
    }
  }

  // Finalize master index
  masterIndex.summary.tracks = allTrackSet.size;
  masterIndex.summary.cars = allCarSet.size;
  masterIndex.summary.totalTelemetrySamples = totalSamples;
  masterIndex.tracks = [...allTrackSet].sort();
  masterIndex.cars = [...allCarSet].sort().map(c => ({ internal: c, display: CAR_NAMES[c] || c }));
  for (const [t, cars] of Object.entries(trackCarMap)) {
    masterIndex.trackCarMatrix[t] = [...cars].sort();
  }

  // Write aggregated outputs
  fs.writeFileSync(path.join(OUTPUT_DIR, '_index.json'), JSON.stringify(masterIndex, null, 2));
  fs.writeFileSync(path.join(OUTPUT_DIR, '_all_laptimes.csv'), lapCsv);

  const telOut = fs.createWriteStream(path.join(OUTPUT_DIR, '_all_telemetry.csv'));
  telOut.write('Track,Car,FileType,SampleIndex,TrackPositionKm,LateralOffsetM,HeadingDeg,PitchDeg,RollDeg,SpeedKph,FlagsByte\n');
  for (const line of telCsvLines) {
    telOut.write(line + '\n');
  }
  telOut.end();

  // Write manifest for next incremental run
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(newManifest, null, 2));

  // Summary
  console.log('\n' + '='.repeat(70));
  console.log('  EXTRACTION COMPLETE');
  console.log('='.repeat(70));
  console.log(`  Processed: ${processed} new/changed  |  Skipped: ${skipped} unchanged  |  Errors: ${errors}`);
  console.log(`  Total files in index: ${masterIndex.summary.total} (${masterIndex.summary.olap} OLAP, ${masterIndex.summary.blap} BLAP)`);
  console.log(`  Tracks: ${allTrackSet.size}  |  Cars: ${allCarSet.size}`);
  console.log(`  Total telemetry samples: ${totalSamples.toLocaleString()}`);
  console.log(`  Output: ${OUTPUT_DIR}\n`);

  console.log('  Exports:');
  console.log('    _index.json              Master index + metadata');
  console.log(`    _all_laptimes.csv        All lap records (${(lapCsv.split('\n').length - 2)} rows)`);
  console.log(`    _all_telemetry.csv       Full telemetry (${telCsvLines.length.toLocaleString()} rows)`);
  console.log(`    _manifest.json           Incremental change tracker`);
  console.log(`    + ${allJsonFiles.length} individual JSON files\n`);

  if (Object.keys(masterIndex.bestLapsPerTrack).length) {
    console.log('  BEST LAPS PER TRACK:');
    for (const [track, b] of Object.entries(masterIndex.bestLapsPerTrack).sort((a, b) => a[0].localeCompare(b[0]))) {
      console.log(`    ${track.padEnd(38)} ${b.timeFormatted.padStart(10)}  ${b.carDisplay}  [${b.fileType}]`);
    }
    console.log('');
  }
}

run();

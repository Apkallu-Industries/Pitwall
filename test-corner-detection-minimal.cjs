#!/usr/bin/env node
/**
 * Minimal Corner Detection Test Harness
 * =====================================
 * Quick validation script to test corner detection on OLAP Lap-1 data.
 * Usage: node test-corner-detection-minimal.cjs [olap-file]
 */

const fs = require('fs');
const path = require('path');

// Mock imports - replace with actual imports from your codebase
const { detectCorners } = require('./src/telemetry/corner-detection/corner-detector.cjs');
const { validateCornerTimeline: schemaValidator } = require('./validation/corner-timeline-validator.cjs');

const DETECTOR_VERSION = '1.0.0-sprint1';

async function runMinimalTest(olapFile = null) {
  console.log('🏁 DDRE Corner Detection - Minimal Test Harness');
  console.log('================================================\n');
  
  // Find test OLAP file
  const testFile = olapFile || findTestOLAPFile();
  if (!testFile) {
    console.error('❌ No OLAP file found. Usage: node test-corner-detection-minimal.cjs [file.olap]');
    process.exit(1);
  }
  
  console.log(`📁 Testing with: ${path.basename(testFile)}`);
  
  try {
    // Load and parse OLAP file (mock - replace with your OLAP parser)
    const olapData = loadOLAPFile(testFile);
    console.log(`📊 Loaded ${olapData.telemetry?.length || 0} telemetry samples`);
    
    if (!olapData.telemetry || olapData.telemetry.length < 20) {
      console.warn('⚠️  Insufficient telemetry data for corner detection');
      return;
    }
    
    // Mock track metadata (replace with your track database lookup)
    const trackMeta = {
      trackName: extractTrackNameFromPath(testFile),
      trackId: generateTrackId(testFile),
      expectedCorners: 4, // Adjust based on known track
      lapDistance: 5000, // meters
      cornerBaselines: {}, // Would come from track database
      name: extractTrackNameFromPath(testFile) // Add name field expected by detector
    };
    
    // Run corner detection
    console.log('\n🔍 Running corner detection...');
    const startTime = performance.now();
    
    let corners = [];
    try {
      corners = detectCorners(   // Remove await since it's not an async function
        { samples: olapData.telemetry }, // Wrap in expected format
        trackMeta,
        {
          sessionType: 'practice',
          carId: olapData.meta?.carId || 'test_car',
          driverId: 'test_driver'
        }
      );
      
      console.log(`\\n🎯 Real corner detection results: ${corners.length} corners found`);
    } catch (detectionError) {
      console.warn(`⚠️  Corner detection failed: ${detectionError.message}`);
      console.log('   Stack trace:', detectionError.stack);
      console.log('   This is expected if detector implementation is not complete');
      console.log('   Using mock corner data for testing...');
      
      // Generate mock corners for testing purposes
      corners = generateMockCorners();
    }
    
    const detectionTime = performance.now() - startTime;
    console.log(`✅ Detection completed in ${detectionTime.toFixed(1)}ms`);
    
    // Validate results
    console.log('\n📋 Detection Results:');
    console.log(`   Corners detected: ${corners.length}`);
    console.log(`   Performance: ${(detectionTime / (olapData.telemetry.length / 60)).toFixed(1)}ms per second of telemetry`);
    
    if (corners.length === 0) {
      console.warn('⚠️  No corners detected - check thresholds or telemetry data');
      return;
    }
    
    // Sort by importance score and display top corners
    const sortedCorners = [...corners].sort((a, b) => 
      (b.metrics?.importanceScore || 0) - (a.metrics?.importanceScore || 0)
    );
    
    console.log('\n🏆 Top 5 Corners by Importance:');
    sortedCorners.slice(0, 5).forEach((corner, i) => {
      console.log(`\n   #${i + 1} — ${corner.cornerType || 'UNKNOWN'} (Corner ${corner.cornerNumber})`);
      console.log(`     Entry: ${corner.metrics?.entrySpeed?.toFixed(0) || '?'} km/h → Apex: ${corner.metrics?.apexSpeed?.toFixed(0) || '?'} km/h → Exit: ${corner.metrics?.exitSpeed?.toFixed(0) || '?'} km/h`);
      console.log(`     Speed Loss: ${corner.metrics?.speedLoss?.toFixed(0) || '?'} km/h | Length: ${corner.metrics?.cornerLength?.toFixed(0) || '?'}m`);
      console.log(`     Risk: ${corner.metrics?.riskLevel?.toFixed(2) || '?'} | Importance: ${corner.metrics?.importanceScore?.toFixed(1) || '?'}`);
    });
    
    // Full corner summary (compact)
    console.log('\n📊 All Corners Summary:');
    console.log('   #  | Type                  | Entry→Apex→Exit (km/h)       | Length | Importance');
    console.log('   ---|----------------------|------------------------------|--------|----------');
    corners.forEach((corner, i) => {
      const m = corner.metrics || {};
      const type = (corner.cornerType || 'UNKNOWN').padEnd(20);
      const speeds = `${(m.entrySpeed||0).toFixed(0).padStart(3)}→${(m.apexSpeed||0).toFixed(0).padStart(3)}→${(m.exitSpeed||0).toFixed(0).padStart(3)}`;
      const length = `${(m.cornerLength||0).toFixed(0).padStart(5)}m`;
      const importance = (m.importanceScore||0).toFixed(1).padStart(8);
      console.log(`   ${String(i + 1).padStart(2)} | ${type} | ${speeds.padEnd(28)} | ${length} | ${importance}`);
    });
    
    // Validate against Corner Timeline Contract (REAL schema validator)
    console.log('\n🔍 Contract Validation (full schema):');
    console.log(`   Detector version: ${DETECTOR_VERSION}`);
    const allValidationErrors = [];
    const validationResults = corners.map((corner, i) => {
      const validation = validateCornerTimeline(corner);
      if (!validation.valid) {
        console.log(`   Corner ${i + 1}: ❌ ${validation.errors.slice(0, 5).join(', ')}${validation.errors.length > 5 ? ` (+${validation.errors.length - 5} more)` : ''}`);
        allValidationErrors.push({ corner: i + 1, errors: validation.errors, warnings: validation.warnings || [] });
      } else {
        console.log(`   Corner ${i + 1}: ✅ PASS${validation.warnings?.length ? ` (${validation.warnings.length} warnings)` : ''}`);
      }
      return validation.valid;
    });
    
    const validCorners = validationResults.filter(v => v).length;
    console.log(`   Overall: ${validCorners}/${corners.length} corners pass validation`);
    
    // Sample output for top corner (for debugging)
    if (sortedCorners.length > 0) {
      console.log('\n📄 Top Corner Timeline:');
      console.log(JSON.stringify(sortedCorners[0], null, 2));
    }
    
    // Performance check
    console.log('\n⚡ Performance Analysis:');
    const targetLatency = 150; // ms
    const actualLatency = detectionTime;
    console.log(`   Target latency: <${targetLatency}ms`);
    console.log(`   Actual latency: ${actualLatency.toFixed(1)}ms ${actualLatency < targetLatency ? '✅' : '❌'}`);
    
    // Success criteria
    console.log('\n🎯 Sprint 1 Success Criteria:');
    console.log(`   Detector version: ${DETECTOR_VERSION}`);
    console.log(`   ✅ API produces valid Corner Timeline arrays: ${corners.length > 0 ? 'PASS' : 'FAIL'}`);
    console.log(`   ${validCorners === corners.length ? '✅' : '❌'} All outputs pass contract validation: ${validCorners}/${corners.length}`);
    console.log(`   ${actualLatency < targetLatency ? '✅' : '❌'} Detection latency <150ms: ${actualLatency.toFixed(1)}ms`);
    
    // Warnings triage
    const allWarnings = corners.flatMap(c => c._validationWarnings || []);
    const warningCounts = {};
    for (const w of allWarnings) {
      warningCounts[w] = (warningCounts[w] || 0) + 1;
    }
    if (allWarnings.length > 0) {
      console.log(`\n⚠️  Validation Warnings Triage (${allWarnings.length} total):`);
      for (const [msg, count] of Object.entries(warningCounts).sort((a, b) => b[1] - a[1])) {
        console.log(`   [${count}x] ${msg}`);
      }
    } else {
      console.log('\n   ✅ Zero validation warnings');
    }
    
    // Determinism verification — run detection a second time and compare JSON
    console.log('\n🔒 Determinism Check:');
    const corners2 = detectCorners(
      { samples: olapData.telemetry },
      trackMeta,
      { sessionType: 'practice', carId: olapData.meta?.carId || 'test_car', driverId: 'test_driver' }
    );
    // Strip timestamps and non-deterministic fields for comparison
    const stripNonDeterministic = (c) => {
      const { cornerID: _cornerID, timestamp: _timestamp, ...rest } = c;
      return rest;
    };
    const json1 = JSON.stringify(corners.map(stripNonDeterministic));
    const json2 = JSON.stringify(corners2.map(stripNonDeterministic));
    const isDeterministic = json1 === json2;
    console.log(`   ${isDeterministic ? '✅' : '❌'} Same input → identical output: ${isDeterministic ? 'PASS' : 'FAIL'}`);
    if (!isDeterministic) {
      console.log(`   Run 1: ${corners.length} corners, Run 2: ${corners2.length} corners`);
    }
    
    // OLAP resolution note
    const trackDistKm = olapData.telemetry[olapData.telemetry.length - 1].trackPosition - olapData.telemetry[0].trackPosition;
    const avgSampleSpacing = (trackDistKm * 1000) / olapData.telemetry.length;
    console.log(`\n📏 OLAP Resolution: ${olapData.telemetry.length} samples, ~${avgSampleSpacing.toFixed(0)}m/sample`);
    console.log(`   Known limitation: ~48m/sample detects 7-10 major turning events per circuit`);
    console.log(`   17-20 corners requires higher-res data (BLAP or live telemetry at 60Hz)`);
    
    // Emit structured output for CI/scripted consumption
    const result = {
      detectorVersion: DETECTOR_VERSION,
      track: extractTrackNameFromPath(testFile),
      car: olapData.meta?.carName || 'unknown',
      cornersDetected: corners.length,
      cornersValid: validCorners,
      validationErrors: allValidationErrors,
      validationWarnings: Object.entries(warningCounts).map(([msg, count]) => ({ msg, count })),
      latencyMs: parseFloat(actualLatency.toFixed(1)),
      deterministic: isDeterministic,
      olapResolution: { samples: olapData.telemetry.length, avgSpacingM: parseFloat(avgSampleSpacing.toFixed(1)) },
      pass: validCorners === corners.length && corners.length > 0 && actualLatency < targetLatency && isDeterministic
    };
    console.log(`\n📦 JSON Output:\n${JSON.stringify(result, null, 2)}`);
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

/**
 * Find a test OLAP file in iRacing lapfiles directory
 */
function findTestOLAPFile() {
  const userName = require('os').userInfo().username;
  const iRacingPath = `C:\\Users\\${userName}\\OneDrive\\Documents\\iRacing\\lapfiles`;
  
  console.log(`🔍 Searching for OLAP files in: ${iRacingPath}`);
  
  if (!fs.existsSync(iRacingPath)) {
    console.warn(`⚠️  iRacing lapfiles directory not found: ${iRacingPath}`);
    return null;
  }
  
  try {
    // Read track directories
    const trackDirs = fs.readdirSync(iRacingPath, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);
    
    console.log(`📁 Found ${trackDirs.length} track directories`);
    
    // Preferred truth tracks for tuning (in order of priority)
    const PREFERRED_TRACKS = ['virginia 2022 full', 'monza full', 'monza combinedchicanes'];
    
    // First try preferred tracks
    for (const preferred of PREFERRED_TRACKS) {
      if (trackDirs.includes(preferred)) {
        const trackPath = path.join(iRacingPath, preferred);
        const files = fs.readdirSync(trackPath).filter(f => f.endsWith('.olap'));
        if (files.length > 0) {
          // Pick most recently modified OLAP (catches live session data)
          const sorted = files
            .map(f => ({ name: f, mtime: fs.statSync(path.join(trackPath, f)).mtimeMs }))
            .sort((a, b) => b.mtime - a.mtime);
          const fullPath = path.join(trackPath, sorted[0].name);
          console.log(`✅ Found preferred OLAP file: ${preferred}/${sorted[0].name} (${new Date(sorted[0].mtime).toLocaleString()})`);
          return fullPath;
        }
      }
    }
    
    // Fallback: search all track directories
    for (const trackDir of trackDirs) {
      const trackPath = path.join(iRacingPath, trackDir);
      try {
        const files = fs.readdirSync(trackPath);
        const olapFile = files.find(f => f.endsWith('.olap'));
        if (olapFile) {
          const fullPath = path.join(trackPath, olapFile);
          console.log(`✅ Found OLAP file: ${trackDir}/${olapFile}`);
          return fullPath;
        }
      } catch (_e) {
        continue;
      }
    }
    
    console.warn(`⚠️  No OLAP files found in any track directories`);
    return null;
    
  } catch (error) {
    console.error(`❌ Error reading iRacing lapfiles: ${error.message}`);
    return null;
  }
}

/**
 * Load OLAP file - Robust multi-lap binary parser for iRacing OLAP files
 * Based on reverse-engineered schema from iRacing/olap-schema.cjs
 * 
 * Layout: 0x5C0 header + N×32 lap records + telemetry blocks (each lap's sampleCount × 28)
 * Telemetry is pre-allocated for ALL laps but only populated for best/valid laps.
 * 
 * Field mapping (28 bytes per sample):
 *   +0x00  f32  Track position (km, cumulative along centerline, monotonic)
 *   +0x04  f32  Lateral offset (meters from racing line)
 *   +0x08  f32  Heading (radians, ±π)
 *   +0x0C  f32  Pitch (radians)
 *   +0x10  f32  Roll (radians)
 *   +0x14  f32  Reserved (always 0.0 in dataset)
 *   +0x18  u32  Packed speed: [flags:8][0xFF:8][speedInt:8][speedFrac:8]
 *                Speed (km/h) = speedInt + speedFrac / 256
 *                Reserved byte ((packed >> 16) & 0xFF) === 0xFF for valid samples
 */
function loadOLAPFile(filePath) {
  console.log(`📂 Loading OLAP file: ${filePath}`);
  
  const HEADER = 0x5C0;
  const LAP_REC = 32;
  const SAMPLE = 28;
  
  const buf = fs.readFileSync(filePath);
  const fileSize = buf.length;
  console.log(`   File size: ${fileSize} bytes`);
  
  // Parse OLAP header
  const magic = buf.toString('ascii', 0, 4);
  const version = buf.readInt32LE(4);
  const customerId = buf.readInt32LE(12);
  
  if (magic !== 'OLAP' && magic !== 'BLAP') {
    throw new Error(`Invalid file format: ${magic} (expected OLAP/BLAP)`);
  }
  
  console.log(`   Format: ${magic} v${version}, Customer: ${customerId}`);
  
  const driverName = buf.toString('ascii', 0x10, 0x50).replace(/\0.*$/, '');
  const carName = buf.toString('ascii', 0x90, 0xD0).replace(/\0.*$/, '');
  console.log(`   Driver: ${driverName}`);
  console.log(`   Car: ${carName}`);
  
  if (fileSize < HEADER + LAP_REC) {
    throw new Error(`File too small: ${fileSize} bytes (minimum: ${HEADER + LAP_REC})`);
  }
  
  // ── Step 1: Read all lap records ──────────────────────────────────
  const lapRecords = [];
  for (let i = 0; i < 64; i++) {
    const off = HEADER + i * LAP_REC;
    if (off + LAP_REC > fileSize) break;
    const start = buf.readFloatLE(off);
    const end   = buf.readFloatLE(off + 4);
    const sc    = buf.readInt16LE(off + 8);
    const flags = buf.readInt16LE(off + 0x0A);
    const avgSpd = buf.readFloatLE(off + 0x0C);
    const dist  = buf.readFloatLE(off + 0x18);
    // Stop at invalid record (both zero after first, or negative sampleCount)
    if ((start === 0 && end === 0 && i > 0) || (sc < 0 && i > 0)) break;
    // Plausibility: sampleCount should be < 10000 and endTime > startTime
    if (sc > 10000 || (end <= start && i > 0)) break;
    lapRecords.push({ index: i, start, end, sampleCount: sc, flags, avgSpd, dist });
  }
  
  // Verify allocation: trim lap records from the end if they don't fit
  let numLaps = lapRecords.length;
  while (numLaps > 0) {
    const telStart = HEADER + numLaps * LAP_REC;
    const totalSamples = lapRecords.slice(0, numLaps).reduce((s, r) => s + r.sampleCount, 0);
    if (totalSamples * SAMPLE === fileSize - telStart) break;
    numLaps--;
  }
  if (numLaps === 0) {
    // Fallback: use all scanned records and warn
    numLaps = lapRecords.length;
    console.warn(`   ⚠ Could not verify allocation — using ${numLaps} scanned lap records`);
  }
  const validLapRecords = lapRecords.slice(0, numLaps);
  const telemetryStart = HEADER + numLaps * LAP_REC;
  
  // Sanity check: sum(sampleCounts) × 28 should equal remaining file bytes
  const totalAllocated = validLapRecords.reduce((s, r) => s + r.sampleCount, 0);
  const telemetryBytes = fileSize - telemetryStart;
  const allocationMatch = totalAllocated * SAMPLE === telemetryBytes;
  
  console.log(`   Lap records: ${numLaps} laps, telemetryStart=0x${telemetryStart.toString(16)}`);
  console.log(`   Allocation: ${totalAllocated} samples × ${SAMPLE} = ${totalAllocated * SAMPLE} bytes (file has ${telemetryBytes}) ${allocationMatch ? '✓' : '⚠ MISMATCH'}`);
  
  for (const lr of validLapRecords) {
    const lapTime = lr.end - lr.start;
    console.log(`   Lap ${lr.index}: ${lr.start.toFixed(1)}→${lr.end.toFixed(1)}s (${lapTime.toFixed(1)}s) sc=${lr.sampleCount} dist=${lr.dist.toFixed(3)}km`);
  }
  
  // ── Step 2: Scan lap blocks and find best valid telemetry ─────────
  let bestLapIdx = -1;
  let bestScore = -1;
  let bestSamples = null;
  let bestLapRecord = null;
  
  let blockOff = telemetryStart;
  for (let i = 0; i < numLaps; i++) {
    const sc = validLapRecords[i].sampleCount;
    if (sc <= 0 || blockOff + sc * SAMPLE > fileSize) {
      blockOff += Math.max(0, sc) * SAMPLE;
      continue;
    }
    
    // Quick validation: check reserved byte (0xFF) on first, middle, last samples
    const checkIndices = [0, Math.floor(sc / 2), sc - 1];
    let validReserved = 0;
    for (const idx of checkIndices) {
      const pk = buf.readUInt32LE(blockOff + idx * SAMPLE + 0x18);
      if (((pk >> 16) & 0xFF) === 0xFF) validReserved++;
    }
    
    // Check track position sanity (monotonic, non-negative)
    const firstPos = buf.readFloatLE(blockOff);
    const lastPos = buf.readFloatLE(blockOff + (sc - 1) * SAMPLE);
    const posOK = firstPos >= -0.1 && lastPos > firstPos && lastPos < 100; // < 100km for any circuit
    
    // Check first-sample speed — a hot lap crosses start/finish at racing speed
    // An outlap starts at ~0-1 km/h from pit lane
    const pkFirst = buf.readUInt32LE(blockOff + 0x18);
    const firstSpeed = ((pkFirst >> 8) & 0xFF) + (pkFirst & 0xFF) / 256;
    const isHotLap = firstSpeed > 60; // hot lap starts at racing speed (>60 km/h)
    
    // Compute p90 speed for quality tie-breaking
    const sampleSpeeds = [];
    for (let s = 0; s < sc; s++) {
      const spk = buf.readUInt32LE(blockOff + s * SAMPLE + 0x18);
      if (((spk >> 16) & 0xFF) === 0xFF) {
        sampleSpeeds.push(((spk >> 8) & 0xFF) + (spk & 0xFF) / 256);
      }
    }
    sampleSpeeds.sort((a, b) => a - b);
    const p90Speed = sampleSpeeds.length > 0 ? sampleSpeeds[Math.floor(sampleSpeeds.length * 0.9)] : 0;
    const reservedFraction = sampleSpeeds.length / sc;
    
    // Compute heading variation — rich heading changes = better corner detection data
    let headingVariation = 0;
    for (let s = 1; s < sc; s++) {
      const h0 = buf.readFloatLE(blockOff + (s - 1) * SAMPLE + 0x08);
      const h1 = buf.readFloatLE(blockOff + s * SAMPLE + 0x08);
      headingVariation += Math.abs(h1 - h0);
    }
    // Normalize per-km: heading variation / distance. Higher = more corners per km
    const blockDistKm = lastPos - firstPos;
    const headingPerKm = blockDistKm > 0.1 ? headingVariation / blockDistKm : 0;
    
    // Score: gate on reserved + hotLap, tie-break on curvature richness
    const _lapTime = validLapRecords[i].end - validLapRecords[i].start;
    const score = validReserved * 10 
                + (validLapRecords[i].dist > 0 ? 3 : 0) 
                + (isHotLap ? 500 : 0)         // massive bonus for hot lap
                + headingPerKm * 100;           // tie-break: richest heading variation per km
    
    console.log(`   Block ${i} @0x${blockOff.toString(16)}: reserved=${validReserved}/3 resFrac=${reservedFraction.toFixed(2)} posRange=[${firstPos.toFixed(3)},${lastPos.toFixed(3)}] posOK=${posOK} firstSpd=${firstSpeed.toFixed(0)} p90=${p90Speed.toFixed(0)} hotLap=${isHotLap} hdgVar/km=${headingPerKm.toFixed(2)} score=${score.toFixed(1)}`);
    
    // Gate: require reserved fraction >= 0.6 AND sane track positions AND hot lap preferred
    if (validReserved < 2 || !posOK || reservedFraction < 0.6) {
      blockOff += sc * SAMPLE;
      continue;
    }
    
    if (score > bestScore) {
      bestScore = score;
      bestLapIdx = i;
      bestLapRecord = validLapRecords[i];
      
      // Parse all valid samples from this block
      const samples = [];
      for (let s = 0; s < sc; s++) {
        const soff = blockOff + s * SAMPLE;
        const pk = buf.readUInt32LE(soff + 0x18);
        const reservedByte = (pk >> 16) & 0xFF;
        
        // Stop at first invalid sample (partial write detection)
        if (reservedByte !== 0xFF) break;
        
        const trackPos     = buf.readFloatLE(soff + 0x00);  // km cumulative
        const lateralOff   = buf.readFloatLE(soff + 0x04);  // meters
        const heading      = buf.readFloatLE(soff + 0x08);  // radians
        const pitch        = buf.readFloatLE(soff + 0x0C);  // radians
        const roll         = buf.readFloatLE(soff + 0x10);  // radians
        const speedInt     = (pk >> 8) & 0xFF;
        const speedFrac    = pk & 0xFF;
        const speed        = speedInt + speedFrac / 256.0;   // km/h
        
        samples.push({
          trackPosition: trackPos,
          lateralOffset: lateralOff,
          heading,
          pitch,
          roll,
          speed,
          packedSpeed: pk,
          // Placeholders for channels not in OLAP
          throttle: 0,
          brake: 0,
          steering: 0,
          gear: 1
        });
      }
      bestSamples = samples;
    }
    
    blockOff += sc * SAMPLE;
  }
  
  if (!bestSamples || bestSamples.length === 0) {
    throw new Error('No valid telemetry block found in any lap');
  }
  
  // ── Step 3: Compute time offsets from track position + speed ──────
  // OLAP samples are position-spaced, not time-spaced.
  // Derive time from: dt = distance / speed. Store in SECONDS.
  const samples = bestSamples;
  samples[0].timeOffset = 0;
  for (let i = 1; i < samples.length; i++) {
    const dPosKm = samples[i].trackPosition - samples[i - 1].trackPosition;
    const dPosM = Math.abs(dPosKm) * 1000; // meters
    const avgSpd = (samples[i].speed + samples[i - 1].speed) / 2;
    const avgSpdMs = avgSpd / 3.6; // m/s
    const dtSec = avgSpdMs > 0.5 ? (dPosM / avgSpdMs) : 0.05; // seconds, clamp min speed
    samples[i].timeOffset = samples[i - 1].timeOffset + dtSec;
  }
  
  const totalTimeSec = samples[samples.length - 1].timeOffset;
  const lapTimeSec = bestLapRecord.end - bestLapRecord.start;
  const trackDistKm = samples[samples.length - 1].trackPosition - samples[0].trackPosition;
  
  console.log(`   ✅ Best lap: ${bestLapIdx} with ${samples.length} valid samples`);
  console.log(`   Track: ${trackDistKm.toFixed(3)}km (record says ${bestLapRecord.dist.toFixed(3)}km)`);
  console.log(`   Time: ${totalTimeSec.toFixed(1)}s derived (record says ${lapTimeSec.toFixed(1)}s)`);
  console.log(`   Speed: ${samples[0].speed.toFixed(1)} → ${samples[Math.floor(samples.length/2)].speed.toFixed(1)} → ${samples[samples.length-1].speed.toFixed(1)} km/h`);
  
  // ── Step 4: Circuit segmentation ─────────────────────────────────
  // OLAP trackPosition is cumulative (multi-lap). Detect singular lap length 
  // by auto-correlating heading patterns, or use a heuristic: 
  //   totalDist / numCircuits ≈ well-known circuit lengths (3-7km typical GT3)
  // Then extract the circuit with richest curvature features for detection.
  const totalDistKm = trackDistKm;
  let circuitLengthKm = null;
  
  // Try common circuit lengths: divide total and check if quotient is near-integer
  // Use wider tolerance (0.25) since OLAP distances are approximate
  for (const testLen of [5.26, 5.0, 4.5, 5.5, 4.0, 3.5, 6.0, 7.0]) {
    const ratio = totalDistKm / testLen;
    if (Math.abs(ratio - Math.round(ratio)) < 0.25 && Math.round(ratio) >= 2) {
      circuitLengthKm = testLen;
      break;
    }
  }
  
  let circuitSamples = samples;
  if (circuitLengthKm && totalDistKm > circuitLengthKm * 1.5) {
    // Multi-lap data detected — log but use FULL data for Sprint 1
    // Per-circuit segmentation reduces corner count due to OLAP's ~48m resolution
    // Sprint 2: implement per-circuit detection + aggregation
    const numCircuits = Math.round(totalDistKm / circuitLengthKm);
    console.log(`   🔄 Multi-lap data: ${totalDistKm.toFixed(2)}km ÷ ${circuitLengthKm.toFixed(2)}km ≈ ${numCircuits} circuits (using full data for detection)`);
  }
  
  console.log(`📊 Loaded ${circuitSamples.length} telemetry samples`);
  
  return {
    meta: {
      fileName: path.basename(filePath),
      fileSize,
      format: magic,
      version,
      customerId,
      driverName,
      carName
    },
    telemetry: circuitSamples,
    sessionMeta: {
      totalLaps: numLaps,
      bestLapIndex: bestLapIdx,
      lapTime: lapTimeSec,
      trackDistance: bestLapRecord.dist,
      lapRecords
    }
  };
}



/**
 * Dump telemetry sample statistics for diagnosis
 * @param {string} olapFilePath - Path to OLAP file
 */
function dumpSampleStats(olapFilePath) {
  console.log('🔍 OLAP Telemetry Diagnostics');
  console.log('============================');
  
  if (!fs.existsSync(olapFilePath)) {
    console.error(`❌ File not found: ${olapFilePath}`);
    return;
  }
  
  const olapData = loadOLAPFile(olapFilePath);
  const samples = olapData.telemetry;
  
  if (!samples || samples.length === 0) {
    console.error('❌ No telemetry samples found');
    return;
  }
  
  console.log(`📊 Sample Count: ${samples.length}`);
  
  // Track position analysis
  const trackPos = samples.map(s => s.trackPosition).filter(v => v !== undefined && v !== null);
  if (trackPos.length > 0) {
    console.log(`📍 Track Position Range: ${Math.min(...trackPos).toFixed(3)} - ${Math.max(...trackPos).toFixed(3)} km`);
  } else {
    console.error('❌ No valid track positions');
  }
  
  // Lateral offset analysis
  const lateral = samples.map(s => s.lateralOffset).filter(v => v !== undefined && v !== null && Math.abs(v) < 100);
  if (lateral.length > 0) {
    const maxLat = Math.max(...lateral.map(Math.abs));
    console.log(`↔️  Lateral Offset Range: ±${maxLat.toFixed(2)}m (${lateral.length}/${samples.length} valid)`);
  } else {
    console.error('❌ No valid lateral offsets');
  }
  
  // Heading analysis
  const heading = samples.map(s => s.heading).filter(v => v !== undefined && v !== null && Math.abs(v) < 10);
  if (heading.length > 0) {
    console.log(`🧭 Heading Range: ${Math.min(...heading).toFixed(3)} - ${Math.max(...heading).toFixed(3)} rad (${heading.length}/${samples.length} valid)`);
  } else {
    console.error('❌ No valid headings');
  }
  
  // Speed analysis
  const speed = samples.map(s => s.speed).filter(v => v !== undefined && v !== null && v > 0 && v < 400);
  if (speed.length > 0) {
    console.log(`🏎️  Speed Range: ${Math.min(...speed).toFixed(1)} - ${Math.max(...speed).toFixed(1)} km/h (${speed.length}/${samples.length} valid)`);
  } else {
    console.warn('⚠️  No valid speeds - will need speed derivation fallback');
  }
  
  // Timestamp analysis
  const timestamps = samples.map(s => s.timestamp).filter(v => v !== undefined && v !== null);
  if (timestamps.length > 1) {
    const avgInterval = (timestamps[timestamps.length-1] - timestamps[0]) / (timestamps.length - 1);
    console.log(`⏱️  Average Sample Interval: ${avgInterval.toFixed(1)}ms`);
  }
  
  // Check for garbage data patterns
  const zeroSpeeds = samples.filter(s => s.speed === 0).length;
  const nullPositions = samples.filter(s => s.trackPosition === null || s.trackPosition === undefined).length;
  
  if (zeroSpeeds > samples.length * 0.5) {
    console.warn(`⚠️  High zero speeds: ${zeroSpeeds}/${samples.length} (${(zeroSpeeds/samples.length*100).toFixed(1)}%)`);
  }
  
  if (nullPositions > 0) {
    console.warn(`⚠️  Null positions: ${nullPositions}/${samples.length}`);
  }
  
  console.log('============================\n');
}

/**
 * Extract track name from iRacing lapfile path
 * @param {string} filePath - Full path to OLAP file
 * @returns {string} Track name
 */
function extractTrackNameFromPath(filePath) {
  const trackDir = path.dirname(filePath);
  const trackName = path.basename(trackDir);
  return trackName.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim();
}

/**
 * Generate track ID from file path
 * @param {string} filePath - Full path to OLAP file  
 * @returns {string} Track ID
 */
function generateTrackId(filePath) {
  const trackDir = path.dirname(filePath);
  const trackName = path.basename(trackDir);
  return trackName.toLowerCase().replace(/\s+/g, '_');
}

/**
 * Generate mock corner data for testing (fallback when detector not ready)
 */
function generateMockCorners() {
  return [
    {
      cornerID: 'test_track_corner_1_practice_001',
      cornerNumber: 1,
      metrics: {
        entrySpeed: 180.5,
        apexSpeed: 65.2,
        exitSpeed: 145.8,
        riskLevel: 0.35,
        lineDeviation: 1.2,
        lineOptimality: 0.78
      },
      fingerprint: {
        brakingTiming: 0.65,
        brakingForce: 0.8,
        steeringSmootness: 0.85,
        lineOptimality: 0.78,
        carrySpeed: 0.36,
        riskTolerance: 0.35
      },
      phases: {
        confidence: 0.89,
        brakeIndex: 1450,
        turnInIndex: 1520,
        apexIndex: 1580,
        exitIndex: 1650
      }
    },
    {
      cornerID: 'test_track_corner_2_practice_002',
      cornerNumber: 2,
      metrics: {
        entrySpeed: 145.2,
        apexSpeed: 85.6,
        exitSpeed: 165.4,
        riskLevel: 0.28,
        lineDeviation: 0.8,
        lineOptimality: 0.82
      },
      fingerprint: {
        brakingTiming: 0.58,
        brakingForce: 0.7,
        steeringSmootness: 0.90,
        lineOptimality: 0.82,
        carrySpeed: 0.59,
        riskTolerance: 0.28
      },
      phases: {
        confidence: 0.92,
        brakeIndex: 3200,
        turnInIndex: 3250,
        apexIndex: 3290,
        exitIndex: 3340
      }
    }
  ];
}

/**
 * Validate Corner Timeline Contract using the REAL schema validator
 * from validation/corner-timeline-validator.cjs
 */
function validateCornerTimeline(corner) {
  return schemaValidator(corner);
}

// Run test if called directly
if (require.main === module) {
  const olapFile = process.argv[2];
  
  // Check for diagnostic mode
  if (process.argv.includes('--dump-stats') || process.argv.includes('--diag')) {
    if (olapFile) {
      dumpSampleStats(olapFile);
    } else {
      console.error('Usage: node test-corner-detection-minimal.cjs --dump-stats <olap-file>');
    }
    return;
  }
  
  runMinimalTest(olapFile).then(() => {
    console.log('\n🏁 Test completed');
  });
}

module.exports = { runMinimalTest, validateCornerTimeline, dumpSampleStats, loadOLAPFile };
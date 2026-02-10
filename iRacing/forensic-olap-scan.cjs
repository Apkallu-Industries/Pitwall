/**
 * iRacing OLAP/BLAP Forensic Field Scanner
 * =========================================
 * Scans every byte in the header/metadata regions of all lapfiles
 * to identify stable user-settings, variable session data, and
 * decode flag bitmasks.
 *
 * Outputs a comprehensive field map with cross-file correlation.
 */
const fs = require('fs');
const path = require('path');

const LAPFILES_DIR = path.join('C:', 'Users', 'danym', 'OneDrive', 'Documents', 'iRacing', 'lapfiles');
const OUTPUT_DIR = path.join(__dirname, '..', 'exports', 'iracing_lapfiles');

function readStr(buf, offset, length) {
  const end = buf.indexOf(0, offset);
  const realEnd = end >= offset && end < offset + length ? end : offset + length;
  return buf.toString('ascii', offset, realEnd).trim();
}

// ===================== COLLECT ALL FILES =====================

const allFiles = [];
const trackFolders = fs.readdirSync(LAPFILES_DIR).filter(f =>
  fs.statSync(path.join(LAPFILES_DIR, f)).isDirectory()
);

for (const tf of trackFolders) {
  const dir = path.join(LAPFILES_DIR, tf);
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.olap') || x.endsWith('.blap'))) {
    allFiles.push({ trackFolder: tf, file: f, path: path.join(dir, f) });
  }
}

console.log(`Scanning ${allFiles.length} files...\n`);

// ===================== DEFINE SCAN REGIONS =====================
// We'll read every byte from 0x000 to 0x5C0 (the pre-telemetry region)
// and categorize each offset by its behavior across files.

const PRE_TEL_END = 0x5C0; // Lap records start here

// Known string fields to skip (already decoded)
const STRING_REGIONS = [
  [0x010, 0x050, 'driverName'],
  [0x090, 0x0D0, 'carInternalName'],
  [0x0D4, 0x0E4, 'classLabel'],
  [0x0E4, 0x104, 'carPaint1'],
  [0x104, 0x124, 'carPaint2'],
  [0x124, 0x144, 'carPaint3'],
  [0x15C, 0x19C, 'driverLastName'],
  [0x1DE, 0x218, 'helmetPaint'],
  [0x28C, 0x2CC, 'mirrorDriverName'],
  [0x2D4, 0x314, 'mirrorCarName'],
  [0x314, 0x326, 'mirrorClassLabel'],
  [0x326, 0x346, 'mirrorPaint1'],
  [0x346, 0x366, 'mirrorPaint2'],
  [0x366, 0x386, 'mirrorPaint3'],
  [0x38A, 0x3B0, 'mirrorHelmet'],
  [0x4FE, 0x534, 'carNameFull'],
  [0x534, 0x574, 'trackPath'],
  [0x57E, 0x58E, 'seasonDate1'],
  [0x58E, 0x59E, 'seasonDate2'],
  [0x59E, 0x5AE, 'seasonDate3'],
];

function isInStringRegion(offset) {
  for (const [start, end] of STRING_REGIONS) {
    if (offset >= start && offset < end) return true;
  }
  return false;
}

// ===================== SCAN =====================

// For each byte offset, collect its value across all files
const byteMap = new Map(); // offset -> Set of values seen

// Also collect i32/f32 interpretations for aligned offsets
const i32Map = new Map();
const f32Map = new Map();

// Collect per-file data for correlation
const fileData = [];

for (const src of allFiles) {
  const buf = fs.readFileSync(src.path);
  const size = buf.length;
  const scanEnd = Math.min(PRE_TEL_END, size);

  const entry = {
    key: `${src.trackFolder}/${src.file}`,
    trackFolder: src.trackFolder,
    file: src.file,
    magic: buf.toString('ascii', 0, 4),
    size,
    bytes: {},
    i32s: {},
    f32s: {},
  };

  for (let off = 0; off < scanEnd; off++) {
    const val = buf.readUInt8(off);
    if (!byteMap.has(off)) byteMap.set(off, new Set());
    byteMap.get(off).add(val);
    entry.bytes[off] = val;
  }

  // 4-byte aligned reads
  for (let off = 0; off < scanEnd - 3; off += 4) {
    const i32 = buf.readInt32LE(off);
    const f32 = buf.readFloatLE(off);
    if (!i32Map.has(off)) i32Map.set(off, new Set());
    if (!f32Map.has(off)) f32Map.set(off, new Set());
    i32Map.get(off).add(i32);
    f32Map.get(off).add(f32);
    entry.i32s[off] = i32;
    entry.f32s[off] = f32;
  }

  fileData.push(entry);
}

// ===================== CLASSIFY BYTES =====================
// Category: constant_zero, constant_nonzero, stable_user (same for all files from same user),
//           varies_by_car, varies_by_track, varies_by_session, varies_random

const classifications = [];

for (let off = 0; off < PRE_TEL_END; off++) {
  if (isInStringRegion(off)) continue;

  const vals = byteMap.get(off);
  if (!vals) continue;

  const uniqueVals = [...vals];
  const allZero = uniqueVals.length === 1 && uniqueVals[0] === 0;
  const constant = uniqueVals.length === 1;

  if (allZero) {
    classifications.push({ offset: off, type: 'zero', values: uniqueVals });
    continue;
  }

  if (constant) {
    classifications.push({ offset: off, type: 'constant', values: uniqueVals });
    continue;
  }

  // Check if it varies by car or track
  const byTrack = new Map();
  const byCar = new Map();
  const byMagic = new Map();
  const byFile = new Map();

  for (const fd of fileData) {
    if (fd.bytes[off] === undefined) continue;
    const val = fd.bytes[off];
    const car = fd.file.replace(/^899551_/, '').replace(/\.[ob]lap$/, '');
    const track = fd.trackFolder;
    const magic = fd.magic;

    if (!byTrack.has(track)) byTrack.set(track, new Set());
    byTrack.get(track).add(val);

    if (!byCar.has(car)) byCar.set(car, new Set());
    byCar.get(car).add(val);

    if (!byMagic.has(magic)) byMagic.set(magic, new Set());
    byMagic.get(magic).add(val);
  }

  // Does it correlate with car? (each car always has same value)
  const carCorrelated = [...byCar.entries()].every(([_, valSet]) => valSet.size === 1);
  const trackCorrelated = [...byTrack.entries()].every(([_, valSet]) => valSet.size === 1);
  const magicCorrelated = [...byMagic.entries()].every(([_, valSet]) => valSet.size === 1);

  let type = 'variable';
  if (carCorrelated && !trackCorrelated) type = 'car-specific';
  else if (trackCorrelated && !carCorrelated) type = 'track-specific';
  else if (carCorrelated && trackCorrelated) type = 'car+track';
  else if (magicCorrelated) type = 'filetype-specific';

  classifications.push({
    offset: off,
    type,
    uniqueCount: uniqueVals.length,
    values: uniqueVals.sort((a, b) => a - b),
  });
}

// ===================== GROUP INTO FIELDS =====================
// Find contiguous non-zero, non-string regions and classify them

const nonTrivial = classifications.filter(c => c.type !== 'zero');
const interesting = nonTrivial.filter(c => c.type !== 'constant' || c.values[0] !== 0);

// Group contiguous offsets into field blocks
const fieldBlocks = [];
let currentBlock = null;

for (const cls of interesting) {
  if (currentBlock && cls.offset === currentBlock.endOffset + 1) {
    currentBlock.endOffset = cls.offset;
    currentBlock.bytes.push(cls);
  } else {
    if (currentBlock) fieldBlocks.push(currentBlock);
    currentBlock = { startOffset: cls.offset, endOffset: cls.offset, bytes: [cls] };
  }
}
if (currentBlock) fieldBlocks.push(currentBlock);

// ===================== DETAILED FLAG ANALYSIS =====================
// Focus on the known flag regions

const FLAG_REGIONS = [
  { name: 'headerFlags', offset: 0x008, size: 4 },
  { name: 'customerID', offset: 0x00C, size: 4 },
  { name: 'carClassID', offset: 0x088, size: 4 },
  { name: 'iRatingOrClassID', offset: 0x0D0, size: 4 },
  { name: 'sessionFlags_144', offset: 0x144, size: 16 },
  { name: 'block_150', offset: 0x150, size: 12 },
  { name: 'block_19C', offset: 0x19C, size: 66 },
  { name: 'block_200', offset: 0x200, size: 128 },
  { name: 'block_280', offset: 0x280, size: 12 },
  { name: 'block_3B0', offset: 0x3B0, size: 256 },
  { name: 'block_4B0', offset: 0x4B0, size: 78 },
  { name: 'preLap_5B0', offset: 0x5B0, size: 16 },
];

const flagAnalysis = {};

for (const region of FLAG_REGIONS) {
  const analysis = {
    name: region.name,
    offsetHex: '0x' + region.offset.toString(16).padStart(3, '0'),
    size: region.size,
    byteDetails: [],
    i32Values: [],
  };

  // Byte-level analysis
  for (let i = 0; i < region.size; i++) {
    const off = region.offset + i;
    const vals = byteMap.get(off);
    if (!vals) continue;
    const unique = [...vals].sort((a, b) => a - b);
    const cls = classifications.find(c => c.offset === off);
    analysis.byteDetails.push({
      relOffset: i,
      absOffset: '0x' + off.toString(16).padStart(3, '0'),
      type: cls?.type || 'unknown',
      uniqueValues: unique.length,
      values: unique.length <= 10 ? unique : `${unique.length} distinct values`,
      hex: unique.length <= 10 ? unique.map(v => '0x' + v.toString(16).padStart(2, '0')) : null,
      binary: unique.length <= 4 ? unique.map(v => '0b' + v.toString(2).padStart(8, '0')) : null,
    });
  }

  // i32-level for aligned offsets
  for (let i = 0; i < region.size - 3; i += 4) {
    const off = region.offset + i;
    const vals = i32Map.get(off);
    if (!vals) continue;
    const unique = [...vals].sort((a, b) => a - b);
    analysis.i32Values.push({
      relOffset: i,
      absOffset: '0x' + off.toString(16).padStart(3, '0'),
      uniqueValues: unique.length,
      values: unique.length <= 15 ? unique : { min: Math.min(...unique), max: Math.max(...unique), count: unique.length },
    });
  }

  flagAnalysis[region.name] = analysis;
}

// ===================== BITMASK DECODE =====================
// For flag bytes with small value sets, try to decode bitmasks

const bitmaskReport = [];

for (const region of FLAG_REGIONS) {
  for (let i = 0; i < region.size; i++) {
    const off = region.offset + i;
    const vals = byteMap.get(off);
    if (!vals) continue;
    const unique = [...vals].sort((a, b) => a - b);

    // Only interesting if varies and has pattern
    if (unique.length < 2 || unique.length > 20) continue;
    if (unique.every(v => v === 0)) continue;

    // Check if values are bitmask-like (powers of 2 combinations)
    const allBits = unique.reduce((a, b) => a | b, 0);
    const bitPositions = [];
    for (let bit = 0; bit < 8; bit++) {
      if (allBits & (1 << bit)) bitPositions.push(bit);
    }

    // Collect per-file values for correlation
    const perFile = fileData.map(fd => ({
      key: fd.key,
      car: fd.file.replace(/^899551_/, '').replace(/\.[ob]lap$/, ''),
      track: fd.trackFolder,
      magic: fd.magic,
      value: fd.bytes[off],
      binary: '0b' + (fd.bytes[off] || 0).toString(2).padStart(8, '0'),
    }));

    // Check each bit individually for car/track/filetype correlation
    const bitCorrelations = {};
    for (const bit of bitPositions) {
      const bitByTrack = new Map();
      const bitByCar = new Map();
      const bitByMagic = new Map();
      let setCount = 0;

      for (const pf of perFile) {
        const bitVal = (pf.value >> bit) & 1;
        if (bitVal) setCount++;

        if (!bitByTrack.has(pf.track)) bitByTrack.set(pf.track, new Set());
        bitByTrack.get(pf.track).add(bitVal);

        if (!bitByCar.has(pf.car)) bitByCar.set(pf.car, new Set());
        bitByCar.get(pf.car).add(bitVal);

        if (!bitByMagic.has(pf.magic)) bitByMagic.set(pf.magic, new Set());
        bitByMagic.get(pf.magic).add(bitVal);
      }

      const alwaysSet = setCount === perFile.length;
      const neverSet = setCount === 0;
      const carCorr = [...bitByCar.entries()].every(([_, s]) => s.size === 1);
      const trackCorr = [...bitByTrack.entries()].every(([_, s]) => s.size === 1);
      const magicCorr = [...bitByMagic.entries()].every(([_, s]) => s.size === 1);

      bitCorrelations[`bit${bit}`] = {
        setCount,
        total: perFile.length,
        percentage: Math.round(setCount / perFile.length * 100),
        alwaysSet, neverSet,
        correlatesWithCar: carCorr && !alwaysSet && !neverSet,
        correlatesWithTrack: trackCorr && !alwaysSet && !neverSet,
        correlatesWithFileType: magicCorr && !alwaysSet && !neverSet,
      };
    }

    bitmaskReport.push({
      region: region.name,
      absOffset: '0x' + off.toString(16).padStart(3, '0'),
      relOffset: i,
      uniqueValues: unique.length,
      values: unique,
      hex: unique.map(v => '0x' + v.toString(16).padStart(2, '0')),
      activeBits: bitPositions,
      bitCorrelations,
    });
  }
}

// ===================== CROSS-FILE STABILITY ANALYSIS =====================
// Find bytes that are IDENTICAL across ALL files (user fingerprint)

const stableUserBytes = [];
const stableNonZero = [];

for (let off = 0; off < PRE_TEL_END; off++) {
  if (isInStringRegion(off)) continue;
  const vals = byteMap.get(off);
  if (!vals || vals.size !== 1) continue;
  const val = [...vals][0];
  stableUserBytes.push({ offset: off, offsetHex: '0x' + off.toString(16).padStart(3, '0'), value: val });
  if (val !== 0) stableNonZero.push({ offset: off, offsetHex: '0x' + off.toString(16).padStart(3, '0'), value: val, hex: '0x' + val.toString(16).padStart(2, '0') });
}

// ===================== FULL BYTE DUMP OF KEY REGIONS =====================
// Dump every byte in 0x144-0x1DD and 0x200-0x280 for manual inspection

function dumpRegion(name, start, end) {
  const rows = [];
  for (let off = start; off < end; off++) {
    const vals = byteMap.get(off);
    if (!vals) continue;
    const unique = [...vals].sort((a, b) => a - b);
    const cls = classifications.find(c => c.offset === off);
    rows.push({
      offset: '0x' + off.toString(16).padStart(3, '0'),
      type: cls?.type || (unique.length === 1 && unique[0] === 0 ? 'zero' : 'unknown'),
      uniqueCount: unique.length,
      values: unique.length <= 8 ? unique.map(v => v.toString(16).padStart(2, '0')).join(' ') : `${unique.length} distinct`,
    });
  }
  return { name, startHex: '0x' + start.toString(16), endHex: '0x' + end.toString(16), rows };
}

const regionDumps = [
  dumpRegion('FLAGS_BLOCK_1 (0x144-0x19C)', 0x144, 0x19C),
  dumpRegion('IDENTITY_BLOCK (0x19C-0x200)', 0x19C, 0x200),
  dumpRegion('BLOCK2_FLAGS (0x200-0x280)', 0x200, 0x280),
  dumpRegion('MIRROR_BLOCK_PRE (0x280-0x28C)', 0x280, 0x28C),
  dumpRegion('SESSION_BLOCK (0x3B0-0x4FE)', 0x3B0, 0x4FE),
  dumpRegion('PRE_TRACK (0x574-0x5C0)', 0x574, 0x5C0),
];

// ===================== OUTPUT =====================

const report = {
  generated: new Date().toISOString(),
  filesScanned: allFiles.length,
  scanRange: '0x000 - 0x5C0',

  summary: {
    totalBytesScanned: PRE_TEL_END,
    zeroBytes: classifications.filter(c => c.type === 'zero').length,
    constantNonZero: classifications.filter(c => c.type === 'constant').length,
    carSpecific: classifications.filter(c => c.type === 'car-specific').length,
    trackSpecific: classifications.filter(c => c.type === 'track-specific').length,
    carAndTrack: classifications.filter(c => c.type === 'car+track').length,
    fileTypeSpecific: classifications.filter(c => c.type === 'filetype-specific').length,
    variable: classifications.filter(c => c.type === 'variable').length,
    stringRegionBytes: STRING_REGIONS.reduce((a, [s, e]) => a + (e - s), 0),
    stableNonZeroBytes: stableNonZero.length,
  },

  stableUserFingerprint: {
    description: 'Bytes identical across ALL 81 files (user-constant). Non-zero values form the user fingerprint.',
    nonZeroCount: stableNonZero.length,
    bytes: stableNonZero,
  },

  flagAnalysis,
  bitmaskReport,
  regionDumps,

  fieldBlocks: fieldBlocks.map(b => ({
    startOffset: '0x' + b.startOffset.toString(16).padStart(3, '0'),
    endOffset: '0x' + b.endOffset.toString(16).padStart(3, '0'),
    size: b.endOffset - b.startOffset + 1,
    types: [...new Set(b.bytes.map(x => x.type))],
    hasVariable: b.bytes.some(x => x.type !== 'constant' && x.type !== 'zero'),
  })),
};

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const outPath = path.join(OUTPUT_DIR, '_forensic_scan.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

// ===================== CONSOLE SUMMARY =====================

console.log('='.repeat(70));
console.log('  iRacing OLAP/BLAP FORENSIC FIELD SCAN');
console.log('='.repeat(70));
console.log(`  Files: ${allFiles.length}`);
console.log(`  Scan range: 0x000 - 0x${(PRE_TEL_END - 1).toString(16)}`);
console.log('');
console.log('  BYTE CLASSIFICATION:');
console.log(`    Always zero:        ${report.summary.zeroBytes}`);
console.log(`    Constant non-zero:  ${report.summary.constantNonZero}`);
console.log(`    String regions:     ${report.summary.stringRegionBytes}`);
console.log(`    Car-specific:       ${report.summary.carSpecific}`);
console.log(`    Track-specific:     ${report.summary.trackSpecific}`);
console.log(`    Car+Track:          ${report.summary.carAndTrack}`);
console.log(`    FileType-specific:  ${report.summary.fileTypeSpecific}`);
console.log(`    Variable:           ${report.summary.variable}`);
console.log(`    Stable user (≠0):   ${report.summary.stableNonZeroBytes}`);
console.log('');

console.log('  USER FINGERPRINT (non-zero bytes constant across ALL files):');
for (const b of stableNonZero.slice(0, 40)) {
  console.log(`    ${b.offsetHex}  = ${b.hex} (${b.value})`);
}
if (stableNonZero.length > 40) console.log(`    ... and ${stableNonZero.length - 40} more`);
console.log('');

console.log('  BITMASK FLAGS (bytes that vary with detectable patterns):');
for (const bm of bitmaskReport.slice(0, 30)) {
  const corrs = Object.entries(bm.bitCorrelations)
    .filter(([_, v]) => v.correlatesWithCar || v.correlatesWithTrack || v.correlatesWithFileType)
    .map(([k, v]) => {
      const parts = [];
      if (v.correlatesWithCar) parts.push('CAR');
      if (v.correlatesWithTrack) parts.push('TRACK');
      if (v.correlatesWithFileType) parts.push('FTYPE');
      return `${k}→${parts.join('+')}`;
    });

  const corrStr = corrs.length ? ` [${corrs.join(', ')}]` : '';
  console.log(`    ${bm.absOffset}  ${bm.region.padEnd(20)}  vals: ${bm.hex.join(' ')}${corrStr}`);
}
if (bitmaskReport.length > 30) console.log(`    ... and ${bitmaskReport.length - 30} more`);
console.log('');

console.log('  REGION DUMPS:');
for (const rd of regionDumps) {
  const variableRows = rd.rows.filter(r => r.type !== 'zero' && r.type !== 'constant');
  console.log(`    ${rd.name}: ${rd.rows.length} bytes, ${variableRows.length} variable`);
}
console.log('');

console.log(`  Full report: ${outPath}`);
console.log('');

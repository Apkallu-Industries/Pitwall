/**
 * Deep correlation of OLAP/BLAP flag fields per car and track.
 * Maps actual values to identify what each flag byte encodes.
 */
const fs = require('fs');
const path = require('path');

const LAPFILES_DIR = path.join('C:', 'Users', 'danym', 'OneDrive', 'Documents', 'iRacing', 'lapfiles');
const OUTPUT_DIR = path.join(__dirname, '..', 'exports', 'iracing_lapfiles');

function readStr(buf, off, len) {
  const end = buf.indexOf(0, off);
  const re = end >= off && end < off + len ? end : off + len;
  return buf.toString('ascii', off, re).trim();
}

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

// Key offsets we want to decode
const INTERESTING = [
  // Session/driver flags block
  { off: 0x144, name: 'flags_144', size: 1 },
  { off: 0x145, name: 'flags_145', size: 1 },
  { off: 0x148, name: 'flags_148', size: 1 },
  { off: 0x149, name: 'flags_149', size: 1 },
  { off: 0x14A, name: 'flags_14A', size: 1 },
  { off: 0x14B, name: 'flags_14B', size: 1 },
  { off: 0x14C, name: 'flags_14C', size: 1 },
  { off: 0x14D, name: 'flags_14D', size: 1 },
  { off: 0x14E, name: 'flags_14E', size: 1 },
  { off: 0x14F, name: 'flags_14F', size: 1 },
  { off: 0x150, name: 'flags_150', size: 1 },
  { off: 0x151, name: 'flags_151', size: 1 },
  { off: 0x152, name: 'flags_152', size: 1 },
  { off: 0x153, name: 'flags_153', size: 1 },
  // identity-adjacent
  { off: 0x156, name: 'id_156_i32', size: 4, type: 'i32' },
  { off: 0x1DA, name: 'id_1DA', size: 1 },
  { off: 0x1DC, name: 'id_1DC', size: 1 },
  // block2
  { off: 0x200, name: 'b2_200', size: 1 },
  { off: 0x204, name: 'b2_204', size: 1 },
  { off: 0x214, name: 'b2_214', size: 1 },
  { off: 0x27E, name: 'b2_27E', size: 1 },
  // mirror block header
  { off: 0x280, name: 'mir_280_i32', size: 4, type: 'i32' },
  { off: 0x286, name: 'mir_286', size: 1 },
  { off: 0x287, name: 'mir_287', size: 1 },
  { off: 0x28A, name: 'mir_28A', size: 1 },
  { off: 0x28B, name: 'mir_28B', size: 1 },
  // session block
  { off: 0x3B0, name: 'ses_3B0_i32', size: 4, type: 'i32' },
  { off: 0x3B4, name: 'ses_3B4_i32', size: 4, type: 'i32' },
  { off: 0x3B8, name: 'ses_3B8', size: 1 },
  { off: 0x3B9, name: 'ses_3B9', size: 1 },
  { off: 0x3BA, name: 'ses_3BA_i32', size: 4, type: 'i32' },
  // Pre-track
  { off: 0x5B0, name: 'pre_5B0_f32', size: 4, type: 'f32' },
  { off: 0x5B4, name: 'pre_5B4_i32', size: 4, type: 'i32' },
  { off: 0x5B8, name: 'pre_5B8_i32', size: 4, type: 'i32' },
  { off: 0x5BC, name: 'pre_5BC_i32', size: 4, type: 'i32' },
  // Extra: some mystery zones
  { off: 0x050, name: 'unk_050_raw', size: 8, type: 'hex' },
  { off: 0x080, name: 'unk_080_i32', size: 4, type: 'i32' },
  { off: 0x084, name: 'unk_084_i32', size: 4, type: 'i32' },
  { off: 0x088, name: 'carClassID', size: 4, type: 'i32' },
  { off: 0x08C, name: 'unk_08C', size: 1 },
  { off: 0x0D0, name: 'classRatingID', size: 4, type: 'i32' },
];

// Collect per-file values
const rows = [];
for (const src of allFiles) {
  const buf = fs.readFileSync(src.path);
  const car = src.file.replace(/^899551_/, '').replace(/\.[ob]lap$/, '');
  const magic = buf.toString('ascii', 0, 4);
  const trackPath = readStr(buf, 0x534, 64);

  const row = {
    key: `${src.trackFolder}/${src.file}`,
    car,
    track: src.trackFolder,
    magic,
    trackPath,
    size: buf.length,
  };

  for (const field of INTERESTING) {
    if (field.type === 'f32') {
      row[field.name] = buf.readFloatLE(field.off);
    } else if (field.type === 'i32') {
      row[field.name] = buf.readInt32LE(field.off);
    } else if (field.type === 'hex') {
      row[field.name] = buf.slice(field.off, field.off + field.size).toString('hex');
    } else {
      row[field.name] = buf.readUInt8(field.off);
    }
  }

  rows.push(row);
}

// ===================== ANALYSIS =====================

// 1. Group by car — find car-constant fields
console.log('='.repeat(80));
console.log('  PER-CAR FLAG VALUES');
console.log('='.repeat(80));

const byCar = {};
for (const r of rows) {
  if (!byCar[r.car]) byCar[r.car] = [];
  byCar[r.car].push(r);
}

const carFields = ['flags_144', 'flags_145', 'flags_148', 'flags_14A', 'flags_14D', 'flags_152',
  'id_1DA', 'id_1DC', 'classRatingID', 'carClassID', 'unk_08C'];
const hdr = 'Car'.padEnd(25) + carFields.map(f => f.replace('flags_', '').replace('classRatingID', 'classR').replace('carClassID', 'carCls').padStart(8)).join('');
console.log(hdr);
console.log('-'.repeat(hdr.length));

for (const [car, fRows] of Object.entries(byCar).sort()) {
  // For each field, show unique values
  const vals = carFields.map(f => {
    const unique = [...new Set(fRows.map(r => r[f]))];
    if (unique.length === 1) return ('0x' + unique[0].toString(16)).padStart(8);
    return unique.map(v => v.toString(16)).join('/').padStart(8);
  });
  console.log(car.padEnd(25) + vals.join(''));
}

// 2. Group by track — find track-driven fields
console.log('\n' + '='.repeat(80));
console.log('  PER-TRACK FLAG VALUES');
console.log('='.repeat(80));

const byTrack = {};
for (const r of rows) {
  if (!byTrack[r.track]) byTrack[r.track] = [];
  byTrack[r.track].push(r);
}

const trackFields = ['pre_5B0_f32', 'pre_5B4_i32', 'pre_5B8_i32', 'pre_5BC_i32', 'b2_204', 'b2_27E'];
const thdr = 'Track'.padEnd(40) + 'trackLen'.padStart(10) + 'pre_5B4'.padStart(10) + 'pre_5B8'.padStart(10) + 'pre_5BC'.padStart(10) + 'b2_204'.padStart(8) + 'b2_27E'.padStart(8);
console.log(thdr);
console.log('-'.repeat(thdr.length));

for (const [track, fRows] of Object.entries(byTrack).sort()) {
  const uniq = (field) => {
    const vals = [...new Set(fRows.map(r => r[field]))];
    if (typeof vals[0] === 'number' && !Number.isInteger(vals[0])) {
      return vals.map(v => v.toFixed(1)).join('/');
    }
    return vals.join('/');
  };
  console.log(track.padEnd(40) + uniq('pre_5B0_f32').padStart(10) + uniq('pre_5B4_i32').padStart(10) + uniq('pre_5B8_i32').padStart(10) + uniq('pre_5BC_i32').padStart(10) + uniq('b2_204').padStart(8) + uniq('b2_27E').padStart(8));
}

// 3. Session flags — Check 0x144-0x153 per file type
console.log('\n' + '='.repeat(80));
console.log('  SESSION FLAGS BLOCK (0x144-0x153) PER FILE');
console.log('='.repeat(80));

const flagBytes = [];
for (let off = 0x144; off <= 0x153; off++) flagBytes.push(off);

const fhdr = 'File'.padEnd(55) + 'Magic ' + flagBytes.map(o => (o & 0xF).toString(16)).join(' ');
console.log(fhdr);
console.log('-'.repeat(fhdr.length));

// Show a representative sample — one per car
const shown = new Set();
for (const r of rows) {
  const carKey = `${r.car}_${r.magic}`;
  if (shown.has(carKey)) continue;
  shown.add(carKey);

  const vals = flagBytes.map(off => {
    const field = INTERESTING.find(f => f.off === off && f.size === 1);
    return field ? (r[field.name] || 0).toString(16).padStart(2, '0') : '??';
  });

  console.log(`${r.key.padEnd(55)}${r.magic} ${vals.join(' ')}`);
}

// 4. Correlation: flags_144 bits
console.log('\n' + '='.repeat(80));
console.log('  0x144 BIT DECOMPOSITION');
console.log('='.repeat(80));

const vals144 = rows.map(r => ({
  key: r.key,
  car: r.car,
  val: r.flags_144,
  bits: r.flags_144.toString(2).padStart(8, '0'),
}));

// Show unique values and which cars have them
const by144 = {};
for (const v of vals144) {
  if (!by144[v.val]) by144[v.val] = { count: 0, cars: new Set(), tracks: new Set() };
  by144[v.val].count++;
  by144[v.val].cars.add(v.car);
  by144[v.val].tracks.add(v.key.split('/')[0]);
}
for (const [val, info] of Object.entries(by144)) {
  console.log(`  0x${parseInt(val).toString(16).padStart(2, '0')} (${parseInt(val).toString(2).padStart(8, '0')}): ${info.count} files, cars: [${[...info.cars].join(', ')}]`);
}

// 5. Session block analysis (0x3B0-0x3C0)
console.log('\n' + '='.repeat(80));
console.log('  SESSION BLOCK (0x3B0-0x3C0)');
console.log('='.repeat(80));

const shown2 = new Set();
for (const r of rows) {
  const trkKey = `${r.track}_${r.magic}`;
  if (shown2.has(trkKey)) continue;
  shown2.add(trkKey);
  console.log(`  ${r.key.padEnd(55)} ses_3B0=${r.ses_3B0_i32.toString().padStart(8)} ses_3B4=${r.ses_3B4_i32.toString().padStart(8)} ses_3B8=0x${r.ses_3B8.toString(16).padStart(2, '0')} ses_3BA=${r.ses_3BA_i32.toString().padStart(12)}`);
}

// 6. Mystery 0x050 block
console.log('\n' + '='.repeat(80));
console.log('  MYSTERY BLOCK 0x050-0x058');
console.log('='.repeat(80));

const shown3 = new Set();
for (const r of rows) {
  if (shown3.has(r.car)) continue;
  shown3.add(r.car);
  console.log(`  ${r.car.padEnd(25)} 0x050: ${r.unk_050_raw}   0x080: ${r.unk_080_i32.toString().padStart(6)}  0x084: ${r.unk_084_i32.toString().padStart(6)}`);
}

// 7. Write full per-file flag dump
const fullDump = rows.map(r => {
  const out = { ...r };
  // Convert numbers to hex for readability
  for (const k of Object.keys(out)) {
    if (k.startsWith('flags_') && typeof out[k] === 'number') {
      out[k + '_hex'] = '0x' + out[k].toString(16).padStart(2, '0');
      out[k + '_bin'] = '0b' + out[k].toString(2).padStart(8, '0');
    }
  }
  return out;
});

fs.writeFileSync(path.join(OUTPUT_DIR, '_forensic_correlation.json'), JSON.stringify(fullDump, null, 2));
console.log(`\nFull dump: ${path.join(OUTPUT_DIR, '_forensic_correlation.json')}`);

const ffi = null;
const ref = { isNull: () => true, reinterpret: () => Buffer.alloc(8192) };
const { Buffer } = require('buffer');
const fs = require('fs');

const FILE_MAP_READ = 0x0004;
const kernel32 = {
  OpenFileMappingW: () => null,
  MapViewOfFile: () => null,
  UnmapViewOfFile: () => 0,
  CloseHandle: () => 0
};

function toWideString(str) {
  return Buffer.from(`${str}\0`, 'ucs2');
}

const PREFIXES = ['Local\\', 'Global\\', ''];
const TAGS = ['acpmf', 'ace', 'acevo', 'evo', 'kunos', 'ac', 'shm', 'sim', 'telemetry'];
const TYPES = ['physics', 'graphics', 'static', 'info', 'metadata', 'session', 'data', 'block'];
const SUFFIXES = ['', '_static', '_graphics', '_physics', '_evo', '_server', '_client'];

const CANDIDATES = new Set();
PREFIXES.forEach(p => {
  TAGS.forEach(t => {
    TYPES.forEach(ty => {
      SUFFIXES.forEach(s => {
        CANDIDATES.add(`${p}${t}_${ty}${s}`);
        CANDIDATES.add(`${p}${t}${ty}${s}`);
        CANDIDATES.add(`${p}${t}_${s}_${ty}`);
      });
    });
  });
});

const found = [];
console.log(`🏛️  CATHEDRAL MONITOR: Launching Exhaustive Scan (${CANDIDATES.size} names)...`);

for (const name of CANDIDATES) {
  if (!name || name.endsWith('_')) continue;
  try {
    const handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, toWideString(name));
    if (!ref.isNull(handle)) {
      const view = kernel32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 8192);
      if (!ref.isNull(view)) {
        const buf = ref.reinterpret(view, 8192, 0);
        let density = 0;
        for (let i = 0; i < 2048; i++) if (buf[i] !== 0) density++;

        const id = buf.readInt32LE(0);
        found.push({ name, id, density });
        console.log(`[FOUND] 🟢 ${name.padEnd(40)} | ID: ${id} | Density: ${density}/2048`);

        // Check for common strings
        const ascii = buf.toString('ascii', 0, 4096).toLowerCase();
        if (ascii.includes('kunos') || ascii.includes('evo') || ascii.includes('spa') || ascii.includes('monza')) {
          console.log(`   ❗ POTENTIAL MATCH in ${name}: ${ascii.substring(0, 100).replace(/[\x00-\x1F\x7F-\xFF]/g, '.')}`);
        }

        kernel32.UnmapViewOfFile(view);
      }
      kernel32.CloseHandle(handle);
    }
  } catch (e) { }
}

fs.writeFileSync('exhaustive_scan.json', JSON.stringify(found, null, 2));
console.log(`\nScan Complete. Found ${found.length} blocks. Results in exhaustive_scan.json`);

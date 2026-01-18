const ffi = null;
const ref = { isNull: () => true, reinterpret: () => Buffer.alloc(4096) };
const { Buffer } = require('buffer');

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
const BASE_NAMES = [
  'acpmf_physics', 'acpmf_graphics', 'acpmf_static',
  'acpmf_evo', 'ace_physics', 'ace_graphics', 'ace_static',
  'acevo_physics', 'acevo_graphics', 'acevo_static',
  'evo_physics', 'evo_graphics', 'evo_static',
  'kunos_physics', 'kunos_graphics', 'kunos_static',
  'acpmf_physics_evo', 'acpmf_graphics_evo', 'acpmf_static_evo'
];

const CANDIDATES = [];
PREFIXES.forEach(p => BASE_NAMES.forEach(b => CANDIDATES.push(p + b)));

console.log(`🏛️  CATHEDRAL MONITOR: Launching Deep Discovery Scan...`);
console.log(`Scanning ${CANDIDATES.length} candidate names...\n`);

CANDIDATES.forEach(name => {
  try {
    const handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, toWideString(name));
    if (!ref.isNull(handle)) {
      const view = kernel32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 4096);
      if (!ref.isNull(view)) {
        const buf = ref.reinterpret(view, 4096, 0);

        let density = 0;
        for (let i = 0; i < 1024; i++) if (buf[i] !== 0) density++;

        const packetId = buf.readInt32LE(0);
        console.log(`[FOUND] 🟢 ${name.padEnd(35)} | ID: ${packetId.toString().padEnd(8)} | Density: ${density}/1024`);

        // String archeology
        const utf16 = buf.toString('utf16le', 0, 1024).replace(/[\x00-\x1F\x7F-\xFF]/g, '.');
        const ascii = buf.toString('ascii', 0, 1024).replace(/[\x00-\x1F\x7F-\xFF]/g, '.');

        if (utf16.includes('EVO') || utf16.includes('KUNOS') || ascii.includes('EVO')) {
          console.log(`   ❗ IDENTITY DETECTED in ${name}`);
          console.log(`   Snippet: ${ascii.substring(0, 128)}`);
        }

        kernel32.UnmapViewOfFile(view);
      }
      kernel32.CloseHandle(handle);
    }
  } catch (e) {
    // Silent fail
  }
});


console.log(`\nScan Complete.`);

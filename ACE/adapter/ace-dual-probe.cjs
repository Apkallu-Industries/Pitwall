const ffi = null;
const ref = { isNull: () => true, reinterpret: () => Buffer.alloc(4096) };
const { Buffer } = require('buffer');

console.warn('[ACEVO-DualProbe] FFI is disabled.');
const kernel32 = {
  OpenFileMappingW: () => null,
  MapViewOfFile: () => null,
  UnmapViewOfFile: () => 0,
  CloseHandle: () => 0
};

function toWideString(str) {
  return Buffer.from(`${str}\0`, 'ucs2');
}

const CANDIDATES = [
  'Local\\acpmf_physics', 'acpmf_physics',
  'Local\\acpmf_graphics', 'acpmf_graphics',
  'Local\\acpmf_static', 'acpmf_static'
];

CANDIDATES.forEach(name => {
  const handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, toWideString(name));
  if (!ref.isNull(handle)) {
    const view = kernel32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 0);
    if (!ref.isNull(view)) {
      const buf = ref.reinterpret(view, 4096, 0);
      let sum = 0;
      for (let i = 0; i < 1024; i++) sum += buf[i];

      console.log(`[PROBE] ${name.padEnd(25)} | Mapped | Entropy Sum: ${sum}`);

      if (sum > 0) {
        console.log(`  - PacketID (Offset 0): ${buf.readInt32LE(0)}`);
        // Try to find strings
        const ascii = buf.toString('ascii', 0, 512).replace(/[\x00-\x1F\x7F-\xFF]/g, '.');
        console.log(`  - ASCII Snippet: ${ascii.substring(0, 64)}...`);
      }

      kernel32.UnmapViewOfFile(view);
    }
    kernel32.CloseHandle(handle);
  } else {
    console.log(`[PROBE] ${name.padEnd(25)} | Not Found`);
  }
});

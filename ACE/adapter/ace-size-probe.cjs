const ffi = null;
const ref = { isNull: () => true };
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

const NAMES = ['Local\\acpmf_physics', 'Local\\acpmf_graphics', 'Local\\acpmf_static'];

console.log('--- ACE SECTION SIZE PROBE ---');

NAMES.forEach(name => {
  const handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, toWideString(name));
  if (!ref.isNull(handle)) {
    // We try to map with size 0 which maps the whole thing, 
    // but Windows doesn't easily tell us the size back through MapViewOfFile.
    // However, we can use virtual query or just try to read until crash (not ideal).
    // Instead, we'll try to map specific power-of-two chunks to find the limit.

    let size = 1024;
    let lastValidSize = 0;

    while (size <= 65536) {
      const view = kernel32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, size);
      if (!ref.isNull(view)) {
        kernel32.UnmapViewOfFile(view);
        lastValidSize = size;
        size += 1024;
      } else {
        break;
      }
    }

    console.log(`[SIZE] ${name.padEnd(25)} | Max Mappable Size: ${lastValidSize} bytes`);
    kernel32.CloseHandle(handle);
  } else {
    console.log(`[SIZE] ${name.padEnd(25)} | Not Found`);
  }
});

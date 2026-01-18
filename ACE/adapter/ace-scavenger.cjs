const ffi = null;
const ref = { isNull: () => true, reinterpret: () => Buffer.alloc(32768) };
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
const SEARCH_STRINGS = ['Nords', 'AC_EVO', 'Player'];

NAMES.forEach(name => {
  const handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, toWideString(name));
  if (!ref.isNull(handle)) {
    // Try to map a large chunk (up to 32KB)
    const view = kernel32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 32768);
    if (!ref.isNull(view)) {
      const buf = ref.reinterpret(view, 32768, 0);

      SEARCH_STRINGS.forEach(s => {
        // Search UTF-16
        const sUtf16 = Buffer.from(s, 'ucs2');
        const idx16 = buf.indexOf(sUtf16);
        if (idx16 !== -1) console.log(`[FOUND] "${s}" (UTF-16) in ${name} at offset 0x${idx16.toString(16)}`);

        // Search ASCII
        const sAscii = Buffer.from(s, 'ascii');
        const idxAscii = buf.indexOf(sAscii);
        if (idxAscii !== -1) console.log(`[FOUND] "${s}" (ASCII) in ${name} at offset 0x${idxAscii.toString(16)}`);
      });

      kernel32.UnmapViewOfFile(view);
    }
    kernel32.CloseHandle(handle);
  }
});

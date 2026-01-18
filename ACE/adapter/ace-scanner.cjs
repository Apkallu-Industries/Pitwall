const fs = require('fs');
const path = require('path');

function findStrings(buffer, label) {
  console.log(`\n--- Strings in ${label} ---`);
  
  // Try UTF-16 (Unicode)
  for (let i = 0; i < buffer.length - 4; i += 2) {
    let str = '';
    let j = i;
    while (j < buffer.length - 1) {
      const charCode = buffer.readUInt16LE(j);
      if (charCode >= 32 && charCode <= 126) {
        str += String.fromCharCode(charCode);
        j += 2;
      } else {
        break;
      }
    }
    if (str.length >= 3) {
      console.log(`[UTF16] 0x${i.toString(16).padStart(3, '0')}: "${str}"`);
      i = j; // Skip to end of string
    }
  }

  // Try ASCII
  for (let i = 0; i < buffer.length - 2; i++) {
    let str = '';
    let j = i;
    while (j < buffer.length) {
      const charCode = buffer[j];
      if (charCode >= 32 && charCode <= 126) {
        str += String.fromCharCode(charCode);
        j++;
      } else {
        break;
      }
    }
    if (str.length >= 3) {
      console.log(`[ASCII] 0x${i.toString(16).padStart(3, '0')}: "${str}"`);
      i = j; // Skip to end of string
    }
  }
}

const dir = path.join(__dirname);
const files = ['dump_physics.bin', 'dump_graphics.bin', 'dump_static.bin'];

files.forEach(f => {
  const p = path.join(dir, f);
  if (fs.existsSync(p)) {
    findStrings(fs.readFileSync(p), f);
  }
});

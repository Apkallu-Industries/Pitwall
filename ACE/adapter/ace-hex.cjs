const fs = require('fs');
const path = require('path');

function hexDump(buffer, length = 512) {
  let out = '';
  for (let i = 0; i < Math.min(buffer.length, length); i += 16) {
    const chunk = buffer.slice(i, i + 16);
    const hex = chunk.toString('hex').match(/.{1,2}/g).join(' ');
    const ascii = chunk.toString('ascii').replace(/[\x00-\x1F\x7F-\xFF]/g, '.');
    out += `0x${i.toString(16).padStart(4, '0')}: ${hex.padEnd(48, ' ')} | ${ascii}\n`;
  }
  return out;
}

const p = path.join(__dirname, 'dump_physics.bin');
if (fs.existsSync(p)) {
  console.log('ACE Physics Block Hex Dump (First 512 bytes):');
  console.log('---------------------------------------------');
  console.log(hexDump(fs.readFileSync(p)));
}

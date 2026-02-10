/**
 * ACEVO Archeology Inspector (ace-inspector.cjs)
 * Inspects binary dumps for strings and patterns.
 */

const fs = require('fs');
const path = require('path');

function hexDump(buffer, length = 4096) {
  let out = '';
  for (let i = 0; i < Math.min(buffer.length, length); i += 16) {
    const chunk = buffer.slice(i, i + 16);
    const hex = chunk.toString('hex').match(/.{1,2}/g).join(' ');
    // UTF-16 strings often look like ASCII with dots between them
    const ascii = chunk.toString('ascii').replace(/[\x00-\x1F\x7F-\xFF]/g, '.');
    const utf16 = chunk.toString('utf16le').replace(/[\x00-\x1F\x7F-\xFF]/g, '.');
    out += `0x${i.toString(16).padStart(4, '0')}: ${hex.padEnd(48, ' ')} | ${ascii} | ${utf16}\n`;
  }
  return out;
}

function findStrings(buffer) {
  const strings = [];
  // Search for UTF-16 strings
  for (let i = 0; i < buffer.length - 8; i += 2) {
    const slice = buffer.slice(i, i + 64);
    const str = slice.toString('utf16le').split('\0')[0];
    if (str.length > 3 && /^[A-Za-z0-9_\- ]+$/.test(str)) {
      strings.push({ offset: i, type: 'UTF-16', val: str });
      i += str.length * 2; // skip
    }
  }
  // Search for ASCII strings
  for (let i = 0; i < buffer.length - 4; i++) {
    const slice = buffer.slice(i, i + 32);
    const str = slice.toString('ascii').split('\0')[0];
    if (str.length > 3 && /^[A-Za-z0-9_\- ]+$/.test(str)) {
      strings.push({ offset: i, type: 'ASCII', val: str });
      i += str.length; // skip
    }
  }
  return strings;
}

['dump_static.bin', 'dump_graphics.bin', 'dump_physics.bin'].forEach(file => {
  const p = path.join(__dirname, file);
  if (fs.existsSync(p)) {
    console.log(`\n🏛️  INSPECTING ${file} (${fs.statSync(p).size} bytes)`);
    console.log('='.repeat(80));
    const buf = fs.readFileSync(p);
    
    const strings = findStrings(buf);
    console.log(`Found ${strings.length} string candidates:`);
    strings.forEach(s => console.log(`  [${s.type}] 0x${s.offset.toString(16).toUpperCase().padStart(4, '0')}: "${s.val}"`));

    console.log('\nTop 256 bytes hex dump:');
    console.log(hexDump(buf, 256));
  }
});

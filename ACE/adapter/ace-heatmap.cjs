const fs = require('fs');
const path = require('path');

function generateHeatmap(buffer, label) {
  console.log(`\n=== Heatmap for ${label} (${buffer.length} bytes) ===`);
  const chunkSize = 32;
  for (let i = 0; i < buffer.length; i += chunkSize) {
    const chunk = buffer.slice(i, i + chunkSize);
    let sum = 0;
    for (let b of chunk) sum += b;
    
    if (sum > 0) {
      const hex = chunk.toString('hex').substring(0, 16);
      const ascii = chunk.toString('ascii').replace(/[\x00-\x1F\x7F-\xFF]/g, '.');
      console.log(`0x${i.toString(16).padStart(4, '0')}: [SUM ${sum.toString().padStart(5, ' ')}] | ${hex}... | ${ascii}`);
    }
  }
}

const files = ['dump_physics.bin', 'dump_graphics.bin', 'dump_static.bin'];
files.forEach(f => {
  const p = path.join(__dirname, f);
  if (fs.existsSync(p)) {
    generateHeatmap(fs.readFileSync(p), f);
  }
});

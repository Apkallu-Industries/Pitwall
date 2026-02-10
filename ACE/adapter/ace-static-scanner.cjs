// ace-static-scanner.cjs
// Scans the 4096‑byte static block for candidate offsets.
// Emits JSON with offset, confidence, preview, and type classification.

const fs = require('fs');

function entropy(buffer, start, length) {
  const slice = buffer.slice(start, start + length);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < slice.length; i++) {
    histogram[slice[i]]++;
  }
  let ent = 0;
  const total = slice.length;
  for (let i = 0; i < 256; i++) {
    if (histogram[i] === 0) continue;
    const p = histogram[i] / total;
    ent -= p * Math.log2(p);
  }
  return ent;
}

function isPrintableAscii(buf) {
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i];
    if (c < 0x20 || c > 0x7E) return false;
  }
  return true;
}

function scanStatic(buffer) {
  const results = [];
  const blockSize = buffer.length;
  const window = 32; // examine 32‑byte windows
  for (let i = 0; i < blockSize - window; i += 4) {
    const slice = buffer.slice(i, i + window);
    const ent = entropy(buffer, i, window);
    // Heuristic: low entropy may indicate strings or padding, high entropy may indicate binary structs
    let type = 'unknown';
    let confidence = 0.5;
    if (isPrintableAscii(slice)) {
      type = 'ascii_string';
      confidence = 0.9;
    } else if (ent > 7) {
      type = 'binary_struct';
      confidence = 0.7;
    }
    results.push({
      offset: i,
      entropy: ent.toFixed(2),
      type,
      confidence,
      preview: slice.toString('hex')
    });
  }
  // Sort by confidence descending
  results.sort((a, b) => b.confidence - a.confidence);
  return results;
}

if (require.main === module) {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: node ace-static-scanner.cjs <dump.bin>');
    process.exit(1);
  }
  const data = fs.readFileSync(file);
  const scan = scanStatic(data);
  console.log(JSON.stringify({file, results: scan.slice(0, 20), total: scan.length}, null, 2));
}

module.exports = { scanStatic };

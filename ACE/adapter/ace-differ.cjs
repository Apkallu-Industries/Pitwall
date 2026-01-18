/**
 * ACEVO Memory Differentiator (ace-differ.cjs)
 * Part of the Cathedral Sovereign Suite.
 * 
 * Compares two binary memory dumps to identify migrated offsets and deferred metadata.
 */

const fs = require('fs');
const path = require('path');

function entropy(buffer) {
    if (buffer.length === 0) return 0;
    const freq = new Array(256).fill(0);
    for (const b of buffer) freq[b]++;
    let ent = 0;
    for (const f of freq) {
        if (f > 0) {
            const p = f / buffer.length;
            ent -= p * Math.log2(p);
        }
    }
    return ent;
}

function extractStrings(buffer, offset, length) {
    const slice = buffer.slice(offset, offset + length);
    const strings = { utf16: [], ascii: [] };

    // UTF-16LE
    const utf16 = slice.toString('utf16le').split('\0');
    utf16.forEach(s => {
        if (s.length > 3 && /^[A-Za-z0-9_\- ]+$/.test(s)) {
            strings.utf16.push(s.trim());
        }
    });

    // ASCII
    const ascii = slice.toString('ascii').replace(/[\x00-\x1F\x7F-\xFF]/g, '\0').split('\0');
    ascii.forEach(s => {
        if (s.length > 3 && /^[A-Za-z0-9_\- ]+$/.test(s)) {
            strings.ascii.push(s.trim());
        }
    });

    return strings;
}

function runDiff(fileA, fileB) {
    const bufA = fs.readFileSync(fileA);
    const bufB = fs.readFileSync(fileB);

    if (bufA.length !== bufB.length) {
        console.warn(`[WARNING] Buffer sizes differ: ${bufA.length} vs ${bufB.length}`);
    }

    const length = Math.min(bufA.length, bufB.length);
    const diffs = [];
    let currentCluster = null;

    for (let i = 0; i < length; i++) {
        if (bufA[i] !== bufB[i]) {
            if (!currentCluster) {
                currentCluster = { start: i, end: i };
            } else {
                currentCluster.end = i;
            }
        } else if (currentCluster) {
            // Gap found, close cluster if gap is significant or cluster is long enough
            if (i - currentCluster.end > 4) {
                diffs.push(currentCluster);
                currentCluster = null;
            }
        }
    }
    if (currentCluster) diffs.push(currentCluster);

    console.log(`\n🏛️  ACEVO DEEP ARCHAEOLOGY DIFF: ${path.basename(fileA)} vs ${path.basename(fileB)}`);
    console.log('='.repeat(80));

    diffs.forEach(d => {
        const clusterLen = d.end - d.start + 1;
        const entA = entropy(bufA.slice(d.start, d.end + 1));
        const entB = entropy(bufB.slice(d.start, d.end + 1));
        const stringsA = extractStrings(bufA, d.start, clusterLen);
        const stringsB = extractStrings(bufB, d.start, clusterLen);

        console.log(`\n[DIFF] Offset 0x${d.start.toString(16).toUpperCase()} - 0x${d.end.toString(16).toUpperCase()} (Len: ${clusterLen})`);
        console.log(`  Entropy: ${entA.toFixed(2)} -> ${entB.toFixed(2)}`);

        if (stringsA.utf16.length || stringsB.utf16.length) {
            console.log(`  UTF-16 Change:`);
            console.log(`    A: ${stringsA.utf16.join(', ') || '(none)'}`);
            console.log(`    B: ${stringsB.utf16.join(', ') || '(none)'}`);
        }

        if (stringsA.ascii.length || stringsB.ascii.length) {
            console.log(`  ASCII Change:`);
            console.log(`    A: ${stringsA.ascii.join(', ') || '(none)'}`);
            console.log(`    B: ${stringsB.ascii.join(', ') || '(none)'}`);
        }

        if (entA < 1 && entB > 4) {
            console.log(`  ❗ [DETECTION] Deferred Population suspected (Low -> High entropy)`);
        }
    });

    console.log('\n' + '='.repeat(80));
    console.log(`Total Diff Clusters: ${diffs.length}`);
}

const [,, fileA, fileB] = process.argv;
if (!fileA || !fileB) {
    console.log('Usage: node ace-differ.cjs <fileA.bin> <fileB.bin>');
    process.exit(1);
}

runDiff(fileA, fileB);

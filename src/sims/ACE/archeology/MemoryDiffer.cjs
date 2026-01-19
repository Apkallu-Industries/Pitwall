/**
 * Cathedral Archaeology — Memory Differentiator (MemoryDiffer.cjs)
 * Part of the Golden Path Protocol v1.
 * 
 * Generic engine for scientific memory comparison.
 * Scans for differences, entropy spikes, and string lineage.
 */

const fs = require('fs');
const path = require('path');

class MemoryDiffer {
    /**
     * Compute Shannon Entropy for a buffer
     */
    static entropy(buffer) {
        if (!buffer || buffer.length === 0) return 0;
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

    /**
     * Extract UTF-16 and ASCII strings from a buffer region
     */
    static extractStrings(buffer, offset, length) {
        const slice = buffer.slice(offset, offset + length);
        const strings = { utf16: [], ascii: [] };

        // UTF-16LE Lineage
        const utf16 = slice.toString('utf16le').split('\0');
        utf16.forEach(s => {
            if (s.length > 3 && /^[A-Za-z0-9_\- ]+$/.test(s)) {
                strings.utf16.push(s.trim());
            }
        });

        // ASCII/Legacy
        const ascii = slice.toString('ascii').replace(/[\x00-\x1F\x7F-\xFF]/g, '\0').split('\0');
        ascii.forEach(s => {
            if (s.length > 3 && /^[A-Za-z0-9_\- ]+$/.test(s)) {
                strings.ascii.push(s.trim());
            }
        });

        return strings;
    }

    /**
     * Perform a Byte-Range Cluster Diff between two buffers
     */
    static diff(bufA, bufB, gapThreshold = 4) {
        const length = Math.min(bufA.length, bufB.length);
        const clusters = [];
        let current = null;

        for (let i = 0; i < length; i++) {
            if (bufA[i] !== bufB[i]) {
                if (!current) {
                    current = { start: i, end: i };
                } else {
                    current.end = i;
                }
            } else if (current) {
                // Bridge small gaps to create meaningful range clusters
                if (i - current.end > gapThreshold) {
                    clusters.push(current);
                    current = null;
                }
            }
        }
        if (current) clusters.push(current);
        return clusters;
    }

    /**
     * Analyze clusters and return a report
     */
    static analyze(bufA, bufB) {
        const clusters = this.diff(bufA, bufB);
        return clusters.map(c => {
            const len = c.end - c.start + 1;
            const sliceA = bufA.slice(c.start, c.end + 1);
            const sliceB = bufB.slice(c.start, c.end + 1);
            
            const entA = this.entropy(sliceA);
            const entB = this.entropy(sliceB);

            return {
                offset: c.start,
                length: len,
                entropyA: entA,
                entropyB: entB,
                isDeferredPopulation: (entA < 1 && entB > 4),
                stringsA: this.extractStrings(bufA, c.start, len),
                stringsB: this.extractStrings(bufB, c.start, len)
            };
        });
    }
}

module.exports = MemoryDiffer;

// CLI Support
if (require.main === module) {
    const [,, fileA, fileB] = process.argv;
    if (!fileA || !fileB) {
        console.log('Usage: node MemoryDiffer.cjs <fileA.bin> <fileB.bin>');
        process.exit(1);
    }

    const report = MemoryDiffer.analyze(fs.readFileSync(fileA), fs.readFileSync(fileB));
    console.log(`\n🏛️  CATHEDRAL ARCHAEOLOGY REPORT`);
    console.log('='.repeat(60));
    report.forEach(r => {
        console.log(`\n[DIFF] Offset 0x${r.offset.toString(16).toUpperCase()} (Len: ${r.length})`);
        console.log(`  Entropy Delta: ${r.entropyA.toFixed(2)} -> ${r.entropyB.toFixed(2)}`);
        if (r.isDeferredPopulation) console.log(`  ❗ DEFERRED POPULATION DETECTED`);
        console.log(`  Strings A: ${r.stringsA.utf16.join(', ')}`);
        console.log(`  Strings B: ${r.stringsB.utf16.join(', ')}`);
    });
}

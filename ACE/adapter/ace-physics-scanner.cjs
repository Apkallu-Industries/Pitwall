const fs = require('fs');
const path = require('path');
const { Buffer } = require('buffer');

// FFI ENABLED
// 🏛️ SOVEREIGN KOFFI INTAKE (FFI-less native compatibility)
let koffi = null;
let kernel32 = null;

function loadKoffi() {
    if (koffi) return { koffi, kernel32 };
    try {
        koffi = require('koffi');
        const k32Lib = koffi.load('kernel32.dll');

        kernel32 = {
            OpenFileMappingW: k32Lib.stdcall('OpenFileMappingW', 'void*', ['uint32', 'bool', 'str']),
            MapViewOfFile: k32Lib.stdcall('MapViewOfFile', 'void*', ['void*', 'uint32', 'uint32', 'uint32', 'size_t']),
            UnmapViewOfFile: k32Lib.stdcall('UnmapViewOfFile', 'int', ['void*']),
            CloseHandle: k32Lib.stdcall('CloseHandle', 'int', ['void*'])
        };
        return { koffi, kernel32 };
    } catch (e) {
        console.error('[Archaeology] Koffi load failed:', e.message);
        return { koffi: null, kernel32: null };
    }
}

/**
 * ACEVO Physics Delta Scanner (ace-physics-scanner.cjs)
 * 
 * Uses "Cathedral Archaeology" to identify physics offsets by 
 * observing value fluctuations and range consistency.
 */

// Win32 Constants
const FILE_MAP_READ = 0x0004;

class PhysicsScanner {
    constructor() {
        this.mappingName = 'Local\\acpmf_physics';
        this.bufferSize = 2048;
        this.snapshots = [];
        this.maxSnapshots = 100;
    }

    async scan() {
        console.log('🏛️  Archaeology: Initializing Physics Delta Scan...');
        const { koffi: k, kernel32: k32 } = loadKoffi();

        if (!k32 || !k) {
            console.error('❌ Archaeology aborted: Native Koffi/Kernel32 is unavailable.');
            return null;
        }

        const handle = k32.OpenFileMappingW(FILE_MAP_READ, false, this.mappingName);

        if (!handle) {
            console.error('❌ Failed to open physics mapping.');
            return null;
        }

        const view = k32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, this.bufferSize);
        if (!view) {
            k32.CloseHandle(handle);
            console.error('❌ Failed to map physics view.');
            return null;
        }

        console.log('⌛ Recording delta snapshots (fluctuate your RPM/Speed now)...');

        // Take 100 snapshots over 1.6 seconds
        for (let i = 0; i < this.maxSnapshots; i++) {
            const raw = k.decode(view, k.array('uint8', this.bufferSize));
            this.snapshots.push(Buffer.from(raw));
            await new Promise(r => setTimeout(r, 16));
        }

        k32.UnmapViewOfFile(view);
        k32.CloseHandle(handle);

        return this.analyze();
    }

    analyze() {
        const results = {};
        const bufferLen = this.snapshots[0].length;

        // Peek at known offset
        const speedVal = this.snapshots[this.snapshots.length - 1].readFloatLE(620);
        console.log(`[🔎 Peek] Value at Offset 620 (Speed detected previously): ${speedVal}`);

        // Candidate identification: Find offsets where values change
        const deltas = [];
        for (let i = 0; i < bufferLen - 4; i += 4) {
            let minValue = Infinity;
            let maxValue = -Infinity;
            let sum = 0;
            let allZeros = true;

            for (const snap of this.snapshots) {
                const val = snap.readFloatLE(i);
                if (val < minValue) minValue = val;
                if (val > maxValue) maxValue = val;
                if (val !== 0) allZeros = false;
                sum += val;
            }

            const range = maxValue - minValue;
            // Capture anything that moves
            if (range > 0.0001) {
                deltas.push({ offset: i, range, avg: sum / this.maxSnapshots, min: minValue, max: maxValue });
            }
        }

        console.log(`[🔎 Deep Scan] Found ${deltas.length} fluctuating signals.`);
        // Sort by range
        deltas.sort((a, b) => b.range - a.range);

        // Print top 10
        console.log('Top 10 Fluctuations:');
        deltas.slice(0, 10).forEach(d => {
            console.log(`Offset ${d.offset}: Range=${d.range.toFixed(2)}, Avg=${d.avg.toFixed(2)} [${d.min.toFixed(2)} - ${d.max.toFixed(2)}]`);
        });

        // 1. Locate RPM (Avg > 700)
        const rpmCandidate = deltas.find(d => d.avg > 700 && d.avg < 15000);
        if (rpmCandidate) results.rpm = rpmCandidate.offset;

        // 2. Locate Speed (Avg < 400, Range > 0)
        const speedCandidate = deltas.find(d => d.avg >= 0 && d.avg < 400 && d.range > 0.5 && d.offset !== results.rpm);
        if (speedCandidate) results.speed = speedCandidate.offset;

        return results;
    }

    /**
     * saveResults - Persists discovered offsets to disk.
     */
    saveResults(results) {
        if (!results || Object.keys(results).length === 0) return;

        try {
            const data = {
                timestamp: Date.now(),
                confidence: 0.85, // Heuristic confidence for now
                mappings: results
            };

            const filePath = path.join(__dirname, 'ace-offsets.json');
            fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
            console.log(`[Archaeology] 💾 Mappings persisted to ${filePath}`);
        } catch (e) {
            console.error('[Archaeology] ❌ Failed to save mappings:', e.message);
        }
    }
}

// CLI Execution
if (require.main === module) {
    const scanner = new PhysicsScanner();
    scanner.scan().then(results => {
        console.log('\n📊 Archaeology Results (Physics Offsets):');
        console.log(JSON.stringify(results, null, 2));
    });
}

module.exports = PhysicsScanner;

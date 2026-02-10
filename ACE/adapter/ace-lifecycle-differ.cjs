const ffi = null;
const ref = { isNull: () => true, reinterpret: () => Buffer.alloc(4096) };
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');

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

const BLOCKS = [
    { name: 'Local\\acpmf_physics', size: 2048 },
    { name: 'Local\\acpmf_graphics', size: 2048 },
    { name: 'Local\\acpmf_static', size: 4096 }
];

const state = BLOCKS.map(b => ({
    ...b,
    handle: null,
    view: null,
    lastBuf: null
}));

console.log(`🏛️  CATHEDRAL ARCHAEOLOGY: Lifecycle Differ Active`);
console.log(`Watching for bit-flips in ${BLOCKS.map(b => b.name).join(', ')}`);
console.log(`Press Ctrl+C to stop and save session log.\n`);

const diffLog = [];

function mapBlocks() {
    state.forEach(s => {
        if (!s.handle || ref.isNull(s.handle)) {
            s.handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, toWideString(s.name));
            if (!ref.isNull(s.handle)) {
                s.view = kernel32.MapViewOfFile(s.handle, FILE_MAP_READ, 0, 0, s.size);
                console.log(`[CONNECTED] ${s.name}`);
            }
        }
    });
}

function poll() {
    mapBlocks();
    state.forEach(s => {
        if (s.view && !ref.isNull(s.view)) {
            const currentBuf = Buffer.from(ref.reinterpret(s.view, s.size, 0));

            if (s.lastBuf) {
                for (let i = 0; i < s.size; i++) {
                    if (currentBuf[i] !== s.lastBuf[i]) {
                        const timestamp = new Date().toISOString().split('T')[1].split('Z')[0];
                        const log = `[${timestamp}] ${s.name} | Offset 0x${i.toString(16).toUpperCase().padStart(4, '0')} | ${s.lastBuf[i].toString(16).padStart(2, '0')} -> ${currentBuf[i].toString(16).padStart(2, '0')}`;

                        // Noise filter: PacketID (0-4) and other high-frequency physics areas might be noisy
                        if (s.name.includes('physics') && i < 16) continue;

                        console.log(log);
                        diffLog.push(log);
                    }
                }
            }
            s.lastBuf = currentBuf;
        }
    });
}

const interval = setInterval(poll, 100);

process.on('SIGINT', () => {
    clearInterval(interval);
    const logPath = path.join(__dirname, 'lifecycle_flips.txt');
    fs.writeFileSync(logPath, diffLog.join('\n'));
    console.log(`\n\n[FINALIZED] Log saved to ${logPath}`);

    state.forEach(s => {
        if (s.view) kernel32.UnmapViewOfFile(s.view);
        if (s.handle) kernel32.CloseHandle(s.handle);
    });
    process.exit();
});

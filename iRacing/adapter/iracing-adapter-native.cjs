/**
 * iRacing Sovereign Adapter (Native/Koffi Edition)
 * 
 * 100% Isolated. Zero dependencies on src/ or shared/ logic.
 * Enforces Cathedral Law: 1 Folder = 1 Sim = 1 Native Language.
 */

const EventEmitter = require('events');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { loadKoffi } = require('./iracing-koffi-bridge.cjs');
const SignalExtractor = require('./iracing-signal-extractor.cjs');
const RacecraftEngine = require('./iracing-racecraft-engine.cjs');

const MEMMAPFILESIZE = 1164 * 1024;
const POLL_MS = 16;
const IRSDK_MEMMAPFILENAME = 'Local\\IRSDKMemMapFileName';
const IRSDK_BROADCASTMSGNAME = 'IRSDK_BROADCASTMSG';
const FILE_MAP_READ = 0x0004;

class IRacingSovereignAdapter extends EventEmitter {
    constructor() {
        super();
        this.id = 'iracing';
        this.isRunning = false;
        this.isConnected = false;
        this.mappingHandle = null;
        this.viewPtr = null;
        this.pollTimer = null;
        this.sidecarProcess = null;
        this.currentSession = null;

        this.extractor = new SignalExtractor();
        this.racecraft = new RacecraftEngine();

        this.sidecarPath = path.join(process.cwd(), 'electron', 'sidecars', 'iRacingSidecar', 'iRacingSidecar', 'bin', 'Release', 'net10.0', 'win-x64', 'publish', 'iRacingSidecar.exe');
    }

    async start() {
        if (this.isRunning) return true;
        console.log('[iracing] 🏛️  Starting Sovereign Ingestion...');

        if (fs.existsSync(this.sidecarPath)) {
            return this._startSidecar();
        }

        console.warn(`[iracing] ⚠️ Sidecar not found. Using Sovereign Koffi intake.`);
        this.pollTimer = setInterval(async () => await this._pollTelemetry(), POLL_MS);
        this.isRunning = true;
        return true;
    }

    async stop() {
        if (this.sidecarProcess) {
            this.sidecarProcess.kill();
            this.sidecarProcess = null;
        }
        if (this.pollTimer) { clearInterval(this.pollTimer); this.pollTimer = null; }

        if (this.viewPtr || this.mappingHandle) {
            const { kernel32: k32 } = await loadKoffi();
            if (this.viewPtr) k32.UnmapViewOfFile(this.viewPtr);
            if (this.mappingHandle) k32.CloseHandle(this.mappingHandle);
            this.viewPtr = null;
            this.mappingHandle = null;
        }

        this.isConnected = false;
        this.isRunning = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'iracing' });
        console.log('[iracing] 🛑 Sovereign Engine shutdown.');
    }

    _startSidecar() {
        console.log('[iracing] 🚀 Launching High-Performance Sidecar...');
        try {
            this.sidecarProcess = spawn(this.sidecarPath, [POLL_MS.toString()]);
            let buffer = '';
            this.sidecarProcess.stdout.on('data', (data) => {
                buffer += data.toString();
                const lines = buffer.split('\n');
                buffer = lines.pop();
                for (const line of lines) {
                    if (line.trim().startsWith('{')) {
                        try { this._handleSidecarFrame(JSON.parse(line)); } catch (e) { }
                    }
                }
            });
            this.isRunning = true;
            return true;
        } catch (e) {
            console.error('[iracing] Sidecar failure:', e.message);
            return false;
        }
    }

    async _pollTelemetry() {
        const { koffi, kernel32: k32 } = await loadKoffi();

        if (!this.viewPtr) {
            try {
                this.mappingHandle = k32.OpenFileMappingA(FILE_MAP_READ, 0, IRSDK_MEMMAPFILENAME);
                if (!this.mappingHandle) return;
                this.viewPtr = k32.MapViewOfFile(this.mappingHandle, FILE_MAP_READ, 0, 0, MEMMAPFILESIZE);
                console.log('[iracing] ✅ Native Memory Link established.');
            } catch (e) { return; }
        }

        try {
            const headerBytes = koffi.decode(this.viewPtr, koffi.array('uint8', 112));
            const buf = Buffer.from(headerBytes);
            const status = buf.readInt32LE(4);

            if (status !== 1) {
                if (this.isConnected) {
                    this.isConnected = false;
                    this.emit('telemetry:state', { state: 'stopped', game: 'iracing' });
                }
                return;
            }

            if (!this.isConnected) {
                this.isConnected = true;
                this._parseInitialMetadata(buf);
            }

            this._readSample(buf);
        } catch (e) {
            console.error('[iracing] Read error:', e.message);
        }
    }

    _parseInitialMetadata(headerBuf) {
        const numVars = headerBuf.readInt32LE(24);
        const varHeaderOffset = headerBuf.readInt32LE(28);
        const { koffi } = require('./iracing-koffi-bridge.cjs');

        const VH_SIZE = 144;
        const varHeaders = [];
        const fullBufBytes = koffi.decode(this.viewPtr, koffi.array('uint8', MEMMAPFILESIZE));
        const fullBuf = Buffer.from(fullBufBytes);

        for (let i = 0; i < numVars; i++) {
            const off = varHeaderOffset + (i * VH_SIZE);
            const type = fullBuf.readInt32LE(off);
            const varOffset = fullBuf.readInt32LE(off + 4);
            const count = fullBuf.readInt32LE(off + 8);
            const name = fullBuf.toString('utf8', off + 16, off + 16 + 32).split('\0')[0];
            varHeaders.push({ name, type, offset: varOffset, count });
        }
        this.extractor.updateVarHeaders(varHeaders);
        this.emit('telemetry:state', { state: 'running', game: 'iracing' });
    }

    _readSample(headerBuf) {
        const { koffi } = require('./iracing-koffi-bridge.cjs');
        const numBuf = headerBuf.readInt32LE(32);
        const bufLen = headerBuf.readInt32LE(36);

        let maxTick = -1;
        let latestIdx = -1;
        for (let i = 0; i < 4; i++) {
            const base = 48 + (i * 16);
            const tick = headerBuf.readInt32LE(base);
            if (tick > maxTick) { maxTick = tick; latestIdx = i; }
        }
        if (latestIdx === -1) return;

        const dataOffset = headerBuf.readInt32LE(48 + (latestIdx * 16) + 4);
        const rawBytes = koffi.decode(this.viewPtr, koffi.array('uint8', MEMMAPFILESIZE));
        const sharedBuffer = Buffer.from(rawBytes);

        const getVal = (name) => this.extractor.getVal(sharedBuffer, dataOffset, name);

        const frame = {
            type: 'telemetry:frame',
            source: 'iracing',
            sequence: maxTick,
            timestampSim: getVal('SessionTime'),
            timestampHost: Date.now(),
            carState: {
                speedKph: Math.round(getVal('Speed') * 3.6),
                gear: getVal('Gear'),
                rpm: Math.round(getVal('RPM')),
                throttle: getVal('Throttle'),
                brake: getVal('Brake')
            },
            position: {
                lap: getVal('Lap'),
                lapDistPct: getVal('LapDistPct')
            },
            tyres: {
                LF: { temp: getVal('LFtempCL') || 0, pressure: getVal('LFpress') || 0, wear: 0 },
                RF: { temp: getVal('RFtempCL') || 0, pressure: getVal('RFpress') || 0, wear: 0 },
                LR: { temp: getVal('LRtempCL') || 0, pressure: getVal('LRpress') || 0, wear: 0 },
                RR: { temp: getVal('RRtempCL') || 0, pressure: getVal('RRpress') || 0, wear: 0 }
            },
            signals: {
                throttle: { pedal: (getVal('Throttle') || 0) * 100 },
                brake: { pedal: (getVal('Brake') || 0) * 100 }
            },
            racecraft: this.racecraft.extract(getVal)
        };

        this.emit('telemetry:frame', frame);
    }

    _handleSidecarFrame(data) {
        if (!data.signals) return;
        const s = data.signals;
        const frame = {
            type: 'telemetry:frame',
            source: 'iracing',
            sequence: data.packetId,
            timestampSim: s.SessionTime || 0,
            timestampHost: data.timestamp,
            carState: {
                speedKph: Math.round((s.Speed || 0) * 3.6),
                gear: s.Gear || 0,
                rpm: Math.round(s.RPM || 0),
                throttle: s.Throttle || 0,
                brake: s.Brake || 0
            },
            position: {
                lap: s.Lap || 0,
                lapDistPct: s.LapDistPct || 0
            },
            tyres: {
                LF: { temp: s.LFtempCL || 0, pressure: s.LFpress || 0, wear: 0 },
                RF: { temp: s.RFtempCL || 0, pressure: s.RFpress || 0, wear: 0 },
                LR: { temp: s.LRtempCL || 0, pressure: s.LRpress || 0, wear: 0 },
                RR: { temp: s.RRtempCL || 0, pressure: s.RRpress || 0, wear: 0 }
            },
            signals: {
                throttle: { pedal: (s.Throttle || 0) * 100 },
                brake: { pedal: (s.Brake || 0) * 100 }
            }
        };

        if (!this.isConnected) {
            this.isConnected = true;
            this.emit('telemetry:state', { state: 'running', game: 'iracing' });
        }
        this.emit('telemetry:frame', frame);
    }

    sendCommand(cmd, v1 = 0) {
        loadKoffi().then(({ user32: u32 }) => {
            const msg = u32.RegisterWindowMessageA(IRSDK_BROADCASTMSGNAME);
            if (msg) u32.SendMessageA(0xFFFF, msg, cmd, v1);
        });
    }
}

module.exports = new IRacingSovereignAdapter();

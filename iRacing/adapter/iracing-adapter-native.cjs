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
const GoldenSeal = require('./iracing-golden-seal.cjs');
const yaml = require('js-yaml');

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
        this._connectionWaiters = [];
        this._missCount = 0;
        this.telemetryDetail = process.env.DDRE_TELEMETRY_DETAIL || 'low';
        this.linkTimeoutMs = parseInt(process.env.IRACING_LINK_TIMEOUT_MS, 10) || 5000;
        this.missThreshold = parseInt(process.env.IRACING_MISS_THRESHOLD, 10)
            || Math.round((parseInt(process.env.IRACING_MISS_WINDOW_MS, 10) || 4800) / POLL_MS);
        this.sidecarEnabled = ['1', 'true', 'on'].includes((process.env.IRACING_SIDECAR || '').toLowerCase());

        // Optimized Sidecar Path
        const rootDir = path.resolve(__dirname, '..', '..');
        this.sidecarPath = path.join(rootDir, 'electron', 'sidecars', 'iRacingSidecar', 'iRacingSidecar', 'bin', 'Release', 'net9.0', 'win-x64', 'publish', 'iRacingSidecar.exe');
    }

    async start() {
        if (this.isRunning) return true;
        console.log('[iracing] 🏛️ Starting Sovereign Ingestion...');

        this.isRunning = true;
        this._missCount = 0;

        // 🛡️ Pre-flight: Wait for iRacing Window (Process Ready)
        this._waitForSimProcess().then(async (ready) => {
            if (!ready || !this.isRunning) return;

            console.log('[iracing] 🏎️ Sim Process Detected. Attempting Link...');

            // Optional: High-performance sidecar (env toggle IRACING_SIDECAR=1)
            if (this.sidecarEnabled) {
                const ok = this._startSidecar();
                if (!ok) console.warn('[iracing] Sidecar failed to launch, reverting to native poller');
            }

            // Metadata Watchdog
            this.metadataWatchdog = setInterval(async () => {
                if (!this.currentSession && this.isRunning) {
                    await this._triggerMetadataProbe();
                }
            }, 5000);

            // Initial metadata probe
            await this._triggerMetadataProbe();

            // Start Polling Loop
            this.pollTimer = setInterval(async () => await this._pollTelemetry(), POLL_MS);
        });

        return true;
    }

    setTelemetryDetail(level = 'low') {
        this.telemetryDetail = level;
    }

    async _waitForSimProcess() {
        let attempts = 0;
        const { user32: u32 } = await loadKoffi();

        while (this.isRunning && attempts < 120) { // 2 minutes timeout
            try {
                // Check if iRacing Simulation Window exists
                // Class Name for iRacing is usually "SimWinClass" or similar, but Title is safer
                const hwnd = u32.FindWindowA(null, "iRacing.com Simulator");

                // Koffi returns raw pointer or null. Null is falsy.
                if (hwnd) {
                    return true;
                }

                // Fallback: Check for generic name just in case
                // const hwnd2 = u32.FindWindowA("SimWinClass", null);
                // if (hwnd2 && !hwnd2.isNull()) return true;

                if (attempts % 10 === 0) console.log('[iracing] ⏳ Waiting for iRacing Window...');
                attempts++;
                await new Promise(r => setTimeout(r, 1000));
            } catch (e) {
                console.error('[iracing] Window probe error:', e.message);
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        if (this.isRunning) {
            console.error('[iracing] ❌ Startup Timeout: Sim Window never appeared.');
            this.stop();
        }
        return false;
    }

    async _triggerMetadataProbe() {
        try {
            const { koffi, kernel32: k32 } = await loadKoffi();
            if (!this.viewPtr) {
                this.mappingHandle = k32.OpenFileMappingA(FILE_MAP_READ, 0, IRSDK_MEMMAPFILENAME);
                if (!this.mappingHandle) return;
                this.viewPtr = k32.MapViewOfFile(this.mappingHandle, FILE_MAP_READ, 0, 0, MEMMAPFILESIZE);
            }

            if (this.viewPtr) {
                const headerBytes = koffi.decode(this.viewPtr, koffi.array('uint8', 112));
                const buf = Buffer.from(headerBytes);
                // Status check
                if (buf.readInt32LE(4) === 1) {
                    this._parseInitialMetadata(buf, koffi);
                    this.isConnected = true;
                    this._resolveConnectionWaiters(true);
                }
            }
        } catch (e) {
            console.warn('[iracing] Metadata probe failed:', e.message);
        }
    }

    async stop() {
        if (this.metadataWatchdog) { clearInterval(this.metadataWatchdog); this.metadataWatchdog = null; }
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
        this._missCount = 0;
        this._flushConnectionWaiters(false);
        this.emit('telemetry:state', { state: 'stopped', game: 'iracing' });
        console.log('[iracing] 🛑 Sovereign Engine shutdown.');
    }

    _startSidecar() {
        console.log('[iracing] 🚀 Launching High-Performance Sidecar...');
        try {
            if (!fs.existsSync(this.sidecarPath)) {
                console.warn('[iracing] Sidecar binary not found at', this.sidecarPath);
                return false;
            }

            this.sidecarProcess = spawn(this.sidecarPath, [POLL_MS.toString()]);
            console.log(`[iracing] Sidecar PID: ${this.sidecarProcess.pid}`);

            this.sidecarProcess.on('error', (err) => {
                console.error('[iracing] Sidecar process error:', err.message);
                this.emit('telemetry:state', { state: 'stopped', game: 'iracing', error: err.message });
            });

            this.sidecarProcess.on('exit', (code) => {
                console.warn(`[iracing] ⚠️ Sidecar process exited (Code: ${code}). Switched to Native Polling.`);
                // Do NOT stop the adapter. Native Koffi reader will sustain the connection.
                this.sidecarProcess = null;
                this.sidecarEnabled = false; // prevent restart thrash
            });

            this.sidecarProcess.stderr.on('data', (data) => {
                console.error(`[iracing-sidecar] STDERR: ${data}`);
            });

            let buffer = '';
            this.sidecarProcess.stdout.on('data', (data) => {
                buffer += data.toString();
                const lines = buffer.split('\n');
                buffer = lines.pop();
                for (const line of lines) {
                    if (line.trim().startsWith('{')) {
                        try {
                            const frame = JSON.parse(line);
                            this._handleSidecarFrame(frame);
                        } catch (e) { }
                    }
                }
            });
            this.isRunning = true;
            return true;
        } catch (e) {
            console.error('[iracing] Sidecar activation failure:', e.message);
            return false;
        }
    }

    async _pollTelemetry() {
        const { koffi, kernel32: k32 } = await loadKoffi();

        if (!this.viewPtr) {
            try {
                this.mappingHandle = k32.OpenFileMappingA(FILE_MAP_READ, 0, IRSDK_MEMMAPFILENAME);
                if (!this.mappingHandle) {
                    // Silent retry, but log first failure
                    if (!this._mappingFailedLogged) {
                        console.warn('[iracing] ❌ OpenFileMappingA failed. Is iRacing running?');
                        this._mappingFailedLogged = true;
                    }
                    return;
                }
                this.viewPtr = k32.MapViewOfFile(this.mappingHandle, FILE_MAP_READ, 0, 0, MEMMAPFILESIZE);
                console.log('[iracing] ✅ Native Memory Link established.');
                this._missCount = 0;
                this._mappingFailedLogged = false;
            } catch (e) {
                console.error('[iracing] Mapping error:', e.message);
                this._markLinkDown('mapping-error');
                return;
            }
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
                this._markLinkDown('memmap-status');
                return;
            }

            this._missCount = 0;

            if (!this.isConnected) {
                this.isConnected = true;
                this._parseInitialMetadata(buf, koffi);
                this._resolveConnectionWaiters(true);
            }

            this._readSample(buf, koffi);
        } catch (e) {
            console.error('[iracing] Read error:', e.message);
            this._markLinkDown('read-error');
        }
    }

    waitForConnection(timeoutMs = 5000) {
        const waitMs = timeoutMs || this.linkTimeoutMs;
        if (this.isConnected) return Promise.resolve(true);

        return new Promise((resolve) => {
            const timer = setTimeout(() => {
                this._connectionWaiters = this._connectionWaiters.filter(w => w.resolve !== resolve);
                resolve(false);
            }, waitMs);

            this._connectionWaiters.push({ resolve, timer });
        });
    }

    _resolveConnectionWaiters(result) {
        if (!this._connectionWaiters.length) return;
        this._connectionWaiters.forEach(w => {
            clearTimeout(w.timer);
            w.resolve(result);
        });
        this._connectionWaiters = [];
    }

    _flushConnectionWaiters(result) {
        this._resolveConnectionWaiters(result);
    }

    _markLinkDown(reason) {
        this._missCount += 1;

        // After missThreshold counts, close handles and signal stopped so router can retry
        const MISS_THRESHOLD = this.missThreshold || 300;

        if (this._missCount >= MISS_THRESHOLD) {
            this._closeMapping();
            if (this.isConnected) {
                this.isConnected = false;
                this.emit('telemetry:state', { state: 'stopped', game: 'iracing', reason });
            } else if (this._missCount === MISS_THRESHOLD) {
                this.emit('telemetry:state', { state: 'stopped', game: 'iracing', reason });
            }
            this._missCount = MISS_THRESHOLD; // clamp
        }
    }

    async _closeMapping() {
        if (this.viewPtr || this.mappingHandle) {
            const { kernel32: k32 } = await loadKoffi();
            if (this.viewPtr) k32.UnmapViewOfFile(this.viewPtr);
            if (this.mappingHandle) k32.CloseHandle(this.mappingHandle);
        }
        this.viewPtr = null;
        this.mappingHandle = null;
    }

    _parseInitialMetadata(headerBuf, koffi) {
        const numVars = headerBuf.readInt32LE(24);
        const varHeaderOffset = headerBuf.readInt32LE(28);
        // const { koffi } = require('./iracing-koffi-bridge.cjs'); // Incorrect

        const VH_SIZE = 144;
        const varHeaders = [];
        const fullBufBytes = koffi.decode(this.viewPtr, koffi.array('uint8', MEMMAPFILESIZE));
        const fullBuf = Buffer.from(fullBufBytes);

        // 1. Extract and Parse Session Info (YAML)
        const yamlStr = fullBuf.toString('utf8', 112, varHeaderOffset).split('\0')[0];
        console.log(`[iracing] 📜 YAML Extract (500 chars): ${yamlStr.substring(0, 500)}`);
        this._parseSessionYAML(yamlStr);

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

    _parseSessionYAML(yamlStr) {
        try {
            // Clean YAML string if necessary (sometimes iRacing has null bytes or garbage at the end)
            // The split('\0')[0] in the caller usually handles this, but extra safety doesn't hurt if we pass raw
            const cleanYaml = yamlStr.replace(/\0/g, '');

            // 🏛️ SOVEREIGN PARSE: Load full structure using js-yaml
            const doc = yaml.load(cleanYaml);

            if (!doc) throw new Error("Empty YAML document");

            // Normalize to our expected session structure
            const session = {
                ...doc, // Keep original structure available

                // Ensure critical paths exist
                DriverInfo: doc.DriverInfo || { DriverCarIdx: 0, Drivers: [] },
                WeekendInfo: doc.WeekendInfo || { TrackName: 'Unknown' },
                SessionInfo: doc.SessionInfo || {}
            };

            // 1. Identify Player Index
            const playerIdx = session.DriverInfo.DriverCarIdx;

            // 2. Identify Driver Object
            // Drivers list is usually indexed by CarIdx, but let's be safe and find it explicitly
            // Note: In iRacing YAML, 'Drivers' is an array where key 'CarIdx' matches our playerIdx
            const driverData = session.DriverInfo.Drivers.find(d => d.CarIdx === playerIdx) || {};

            // 3. Extract Car Name (Preferred: ScreenName, Fallback: CarPath)
            let carName = driverData.CarScreenName; // e.g., "Ferrari 296 GT3"

            // Fallback: use path (e.g., "ferrari296gt3")
            if (!carName && driverData.CarPath) {
                carName = driverData.CarPath;
            }
            // Secondary Fallback: ScreenNameShort
            if (!carName && driverData.CarScreenNameShort) {
                carName = driverData.CarScreenNameShort;
            }

            // Normalize "Unknown"
            if (!carName) carName = 'Awaiting Deployment';

            // 4. Extract Track Name
            // iRacing usually provides 'TrackName' (e.g. "Monza Circuit") and 'TrackConfigName' (e.g. "Grand Prix")
            let trackName = session.WeekendInfo.TrackDisplayName || session.WeekendInfo.TrackName; // TrackDisplayName is often cleaner
            if (!trackName || trackName === 'null') trackName = 'Unknown Track';

            // Augment session object for Cathedral Consumption
            session.carName = carName;
            session.trackName = trackName;
            session.trackConfig = session.WeekendInfo.TrackConfigName;
            session.trackId = session.WeekendInfo.TrackID;
            session.sessionId = session.WeekendInfo.SessionID;

            // Update local cache
            if (!this.currentSession || this.currentSession.sessionId !== session.sessionId) {
                this.currentSession = session;
                console.log(`[iracing-head] 🏛️ INTEGRATED: ${session.trackName.toUpperCase()} | ${session.carName} (Idx: ${playerIdx})`);
                this.emit('telemetry:sessionInfo', session);
            }

        } catch (e) {
            console.error('[iracing-head] ⚠️ Archeology Error (YAML Parse):', e.message);
        }
    }

    _readSample(headerBuf, koffi) {
        // const { koffi } = require('./iracing-koffi-bridge.cjs');
        const numBuf = headerBuf.readInt32LE(32);
        const bufLen = headerBuf.readInt32LE(36);

        let maxTick = -1;
        let latestIdx = -1;
        for (let i = 0; i < 4; i++) {
            const base = 48 + (i * 16);
            const tick = headerBuf.readInt32LE(base);
            if (tick > maxTick) { maxTick = tick; latestIdx = i; }
        }
        if (latestIdx === -1) {
            if (Math.random() < 0.05) console.warn('[iracing-native] ⚠️ No valid buffer found (Ticks <= -1)');
            return;
        }

        const dataOffset = headerBuf.readInt32LE(48 + (latestIdx * 16) + 4);
        const rawBytes = koffi.decode(this.viewPtr, koffi.array('uint8', MEMMAPFILESIZE));
        const sharedBuffer = Buffer.from(rawBytes);

        const getVal = (name) => this.extractor.getVal(sharedBuffer, dataOffset, name);

        // DEBUG: Reliable Heartbeat (Counter based, not Tick based)
        this._debugFrameCount = (this._debugFrameCount || 0) + 1;
        if (this._debugFrameCount % 300 === 0) { // Approx 5s interval (reduces log pressure)
            const debugRPM = Math.round(getVal('RPM'));
            const debugGear = getVal('Gear');
            console.log(`[iracing-native] 🧬 Loop Active. MaxTick: ${maxTick} | RPM: ${debugRPM} | Gear: ${debugGear}`);
        }

        // 🏛️ The Golden Seal Protocol: Map Chaos to UI Pins
        const sealPins = {};
        Object.values(GoldenSeal).flat().forEach(pin => {
            const val = getVal(pin.simVar);
            sealPins[pin.uiPin] = (pin.scale) ? val * pin.scale : val;
        });

        const frame = {
            type: 'telemetry:frame',
            source: 'iracing',
            sequence: maxTick,
            timestampSim: getVal('SessionTime'),
            timestampHost: Date.now(),

            // 🏷️ Pinned Receptors (Flat Access)
            ...sealPins,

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
            flags: {
                onTrack: getVal('IsOnTrack') === 1,
                isInPit: getVal('IsInPits') === 1,
                isReplay: getVal('IsReplay') === 1
            },
            timing: {
                lapDeltaToOptimalLap: getVal('LapDeltaToOptimalLap'),
                lapDeltaToSessionBest: getVal('LapDeltaToSessionBest'),
                lapCurrentLapTime: Math.max(0, getVal('LapCurrentLapTime') || 0),
                lapBestLapTime: Math.max(0, getVal('LapBestLapTime') || 0),
                lastLapTime: Math.max(0, getVal('LapLastLapTime') || 0) // Normalize -1 → 0
            },
            // Car Index Arrays for Relative Widget
            CarIdxLapDistPct: getVal('CarIdxLapDistPct'),
            CarIdxPosition: getVal('CarIdxPosition'),
            CarIdxClassPosition: getVal('CarIdxClassPosition'),
            tyres: {
                LF: { temp: getVal('LFtempCL') || 0, pressure: getVal('LFpress') || 0, wear: 0 },
                RF: { temp: getVal('RFtempCL') || 0, pressure: getVal('RFpress') || 0, wear: 0 },
                LR: { temp: getVal('LRtempCL') || 0, pressure: getVal('LRpress') || 0, wear: 0 },
                RR: { temp: getVal('RRtempCL') || 0, pressure: getVal('RRpress') || 0, wear: 0 }
            },
            signals: {
                throttle: { pedal: (getVal('Throttle') || 0) * 100 },
                brake: { pedal: (getVal('Brake') || 0) * 100 },
                isOnTrack: getVal('IsOnTrack'),
                isInPits: getVal('IsInPits')
            },
            environment: {
                airTemp: getVal('AirTemp'),
                trackTemp: getVal('TrackTempCrew'),
                windVel: getVal('WindVel'),
                windDir: getVal('WindDir'),
                skies: getVal('Skies')
            },
            racecraft: this.racecraft.extract(getVal),
            raw: {
                fuel: getVal('FuelLevel') || 0,
                latAccel: getVal('LatAccel') || 0,
                longAccel: getVal('LongAccel') || 0,
                vertAccel: getVal('VertAccel') || 0
            }
        };

        if (this.telemetryDetail === 'full' && this.extractor?.varHeaders?.length) {
            const rawAll = {};
            for (const header of this.extractor.varHeaders) {
                rawAll[header.name] = this.extractor.getValByHeader(sharedBuffer, dataOffset, header);
            }
            frame.rawAll = rawAll;
        }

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

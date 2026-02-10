const EventEmitter = require('events');
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// Internal Archaeology Components
const PhysicsScanner = require('./ace-physics-scanner.cjs');
const { decodeMetadata } = require('./ace-metadata-decoder.cjs');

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
        console.error('[ACEVO] Koffi load failed:', e.message);
        return { koffi: null, kernel32: null };
    }
}

// Win32 Constants
const FILE_MAP_READ = 0x0004;

/**
 * ACE Shared Memory Adapter
 */
class AceAdapter extends EventEmitter {
    constructor() {
        super();
        this.id = 'acevo';
        this.pollInterval = 16; // ~60Hz
        this._timer = null;
        this._sidecar = null;

        // Sidecar path (relative to repo root)
        const rootDir = path.resolve(__dirname, '..', '..');
        this.sidecarPath = path.join(rootDir, 'electron', 'sidecars', 'AceSidecar', 'AceSidecar', 'bin', 'Release', 'net10.0', 'win-x64', 'publish', 'AceSidecar.exe');

        this.mappings = {
            physics: { name: 'Local\\acpmf_physics', handle: null, view: null, size: 2048 },
            graphics: { name: 'Local\\acpmf_graphics', handle: null, view: null, size: 2048 },
            static: { name: 'Local\\acpmf_static', handle: null, view: null, size: 4096 }
        };

        this.lastPacketId = -1;
        this.lastLapCount = -1;
        this.stableFrameThreshold = 500;
        this.isFirstLapCompleted = false;
        this.metadataDecoded = false;

        // Initial Offsets (Try persistence first, fallback to Heritage)
        this.offsets = this._loadPersistentOffsets();
        this.archaeologyConfidence = 0.0;

        // Internal cache for adaptive metadata
        this.sessionMetadata = {
            smVersion: '',
            carModel: '',
            track: 'EVO Discovery',
            confidence: 0,
            origin: 'Initial'
        };
    }

    start() {
        if (this._timer || this._sidecar) return;

        console.log('[ACEVO] 🏁 Starting Shared Memory intake...');

        // Try High-Performance Sidecar first
        if (fs.existsSync(this.sidecarPath)) {
            this._startSidecar();
        } else {
            console.warn('[ACEVO] Sidecar not found. Using Sovereign Koffi intake.');
            this._connect();
            this._timer = setInterval(() => this._tick(), this.pollInterval);
        }
    }

    _startSidecar() {
        console.log('[ACEVO] 🚀 Launching High-Performance Native Sidecar...');
        try {
            this._sidecar = spawn(this.sidecarPath, [this.pollInterval.toString()]);

            let buffer = '';
            this._sidecar.stdout.on('data', (data) => {
                buffer += data.toString();
                const lines = buffer.split('\n');
                buffer = lines.pop(); // Keep partial line

                for (const line of lines) {
                    if (line.trim().startsWith('{')) {
                        try {
                            const frame = JSON.parse(line);
                            this._handleSidecarFrame(frame);
                        } catch (e) {
                            // Ignored malformed JSON
                        }
                    }
                }
            });

            this._sidecar.stderr.on('data', (data) => {
                console.error('[ACEVO-Sidecar] Error:', data.toString());
            });

            this._sidecar.on('close', (code) => {
                console.warn(`[ACEVO] Sidecar exited with code ${code}. Falling back to JS.`);
                this._sidecar = null;
                if (!this._timer) {
                    this._connect();
                    this._timer = setInterval(() => this._tick(), this.pollInterval);
                }
            });
        } catch (e) {
            console.error('[ACEVO] Failed to launch sidecar:', e.message);
            if (!this._timer) {
                this._connect();
                this._timer = setInterval(() => this._tick(), this.pollInterval);
            }
        }
    }

    _handleSidecarFrame(data) {
        // data contains { packetId, timestamp, physics, graphics, staticInfo }
        if (data.packetId === this.lastPacketId) return;
        this.lastPacketId = data.packetId;

        const { physics, graphics, staticInfo } = data;

        // Metadata detection (same logic as JS version)
        if (graphics.CompletedLaps > this.lastLapCount && this.lastLapCount !== -1) {
            this.isFirstLapCompleted = true;
        }
        this.lastLapCount = graphics.CompletedLaps;

        // Construct Unified Frame
        const frame = {
            game: 'acevo',
            timestamp: data.timestamp,
            packetId: data.packetId,
            signals: {
                speedKmh: physics.SpeedKmh,
                rpm: physics.Rpms,
                gear: physics.Gear - 1,
                throttle: physics.Gas,
                brake: physics.Brake,
                steering: physics.SteerAngle,
                fuel: physics.Fuel,
                gLat: physics.AccG[0],
                gLong: physics.AccG[2],
                gVert: physics.AccG[1],
                tireTemps: physics.TyreCoreTemperature,
                tirePressures: physics.WheelsPressure
            },
            session: {
                trackName: staticInfo.Track || this.sessionMetadata.track,
                carName: staticInfo.CarModel || this.sessionMetadata.carModel,
                smVersion: staticInfo.SMVersion,
                confidence: staticInfo.Track ? 1.0 : this.sessionMetadata.confidence,
                origin: staticInfo.Track ? 'Sidecar-Static' : this.sessionMetadata.origin
            }
        };

        this.emit('telemetry:frame', frame);
    }

    stop() {
        if (this._sidecar) {
            this._sidecar.kill();
            this._sidecar = null;
        }
        if (this._timer) {
            clearInterval(this._timer);
            this._timer = null;
        }
        this._disconnect();
    }

    _connect() {
        const { koffi: k, kernel32: k32 } = loadKoffi();
        if (!k || !k32) return;

        console.log('[ACEVO] 🔌 Mapping Shared Memory via Koffi...');

        for (const key of Object.keys(this.mappings)) {
            const map = this.mappings[key];
            if (map.view) continue;

            const handle = k32.OpenFileMappingW(FILE_MAP_READ, false, map.name);

            if (handle) {
                const view = k32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, map.size);

                if (view) {
                    map.handle = handle;
                    map.view = view;
                    console.log(`[ACEVO] ✅ Mapped ${key}`);
                } else {
                    k32.CloseHandle(handle);
                }
            }
        }
    }

    _disconnect() {
        const { kernel32: k32 } = loadKoffi();
        if (!k32) return;

        for (const key of Object.keys(this.mappings)) {
            const map = this.mappings[key];
            if (map.view) {
                k32.UnmapViewOfFile(map.view);
                map.view = null;
            }
            if (map.handle) {
                k32.CloseHandle(map.handle);
                map.handle = null;
            }
        }
    }

    _tick() {
        try {
            if (!this.mappings.physics.view) {
                this._connect();
                return;
            }

            const { koffi: k } = loadKoffi();
            const rawPhys = k.decode(this.mappings.physics.view, k.array('uint8', this.mappings.physics.size));
            const physBuf = Buffer.from(rawPhys);

            const packetId = physBuf.readInt32LE(0);

            if (packetId === this.lastPacketId) return;
            this.lastPacketId = packetId;

            // Lap Count monitoring (ACC offset for laps is 200 in graphics, or in physics?)
            // Actually let's check graphics for laps
            let currentLap = -1;
            if (this.mappings.graphics.view) {
                const rawGraphs = k.decode(this.mappings.graphics.view, k.array('uint8', this.mappings.graphics.size));
                const graphBuf = Buffer.from(rawGraphs);
                currentLap = graphBuf.readInt32LE(156); // ACC completed laps offset
            }

            if (currentLap > this.lastLapCount && this.lastLapCount !== -1) {
                console.log(`[ACEVO] Lap completed: ${currentLap}. Initializing metadata archeology.`);
                this.isFirstLapCompleted = true;
                this._triggerMetadataScan();
            }
            this.lastLapCount = currentLap;

            // Stable frame threshold trigger
            if (!this.metadataDecoded && packetId > this.stableFrameThreshold) {
                console.log(`[ACEVO] Stable packet stream reached (${packetId}). Scanning for metadata.`);
                this._triggerMetadataScan();
            }

            // Decode Logic (ACC Template)
            const frame = {
                game: 'acevo',
                timestamp: Date.now(),
                packetId,
                signals: {
                    speedKmh: physBuf.readFloatLE(this.offsets.speed),
                    rpm: physBuf.readInt32LE(this.offsets.rpm),
                    gear: physBuf.readInt32LE(this.offsets.gear) - 1,
                    throttle: physBuf.readFloatLE(this.offsets.throttle),
                    brake: physBuf.readFloatLE(this.offsets.brake),
                    steering: physBuf.readFloatLE(this.offsets.steering),
                    fuel: physBuf.readFloatLE(this.offsets.fuel),
                    // High-Fidelity Signals (Fallback checking)
                    gLat: this.offsets.gLat ? physBuf.readFloatLE(this.offsets.gLat) : 0,
                    gLong: this.offsets.gLong ? physBuf.readFloatLE(this.offsets.gLong) : 0,
                    gVert: this.offsets.gVert ? physBuf.readFloatLE(this.offsets.gVert) : 0,
                    tireTemps: this.offsets.tireTemps ? [
                        physBuf.readFloatLE(this.offsets.tireTemps),
                        physBuf.readFloatLE(this.offsets.tireTemps + 4),
                        physBuf.readFloatLE(this.offsets.tireTemps + 8),
                        physBuf.readFloatLE(this.offsets.tireTemps + 12)
                    ] : [0, 0, 0, 0],
                    tirePressures: this.offsets.tirePressures ? [
                        physBuf.readFloatLE(this.offsets.tirePressures),
                        physBuf.readFloatLE(this.offsets.tirePressures + 4),
                        physBuf.readFloatLE(this.offsets.tirePressures + 8),
                        physBuf.readFloatLE(this.offsets.tirePressures + 12)
                    ] : [0, 0, 0, 0]
                },
                session: {
                    trackName: this.sessionMetadata.track,
                    carName: this.sessionMetadata.carModel,
                    smVersion: this.sessionMetadata.smVersion,
                    confidence: this.sessionMetadata.confidence,
                    origin: this.sessionMetadata.origin
                }
            };

            this.emit('telemetry:frame', frame);

            // Watchdog for Graphics/Static
            if (packetId % 300 === 0) {
                this._checkAuxBlocks();
            }

        } catch (err) {
            console.error('[ACE] Tick error:', err.message);
        }
    }

    _triggerMetadataScan() {
        if (!this.mappings.static.view) return;

        try {
            const { koffi: k } = loadKoffi();
            const rawStat = k.decode(this.mappings.static.view, k.array('uint8', this.mappings.static.size));
            const statBuf = Buffer.from(rawStat);

            const metadata = decodeMetadata(statBuf);

            this.sessionMetadata = metadata;
            this.metadataDecoded = metadata.valid;

            // Emit for UI (Sovereign Hub) - Golden Standard Protocol
            const sessionInfo = {
                ...metadata,
                trackName: metadata.track,
                carName: metadata.carModel,
                staticReady: metadata.valid && metadata.confidence >= 0.6
            };

            this.emit('telemetry:metadata', sessionInfo); // Legacy support
            this.emit('telemetry:sessionInfo', sessionInfo); // Golden Standard v4

            console.log(`[ACEVO] Adaptive Archeology Result: ${metadata.track} / ${metadata.carModel} (Conf: ${metadata.confidence.toFixed(2)}) via ${metadata.origin}`);
        } catch (e) {
            console.error('[ACEVO] Metadata scan failed:', e.message);
        }
    }

    _checkAuxBlocks() {
        // Attempt to re-connect if missing
        if (!this.mappings.graphics.view || !this.mappings.static.view) {
            this._connect();
        }

        // Periodic scan if not yet decoded
        if (!this.metadataDecoded && this.mappings.static.view) {
            this._triggerMetadataScan();
        }

        // Periodic Physics Scan if data looks like garbage
        if (this.lastPacketId === 1000) { // Bootstrap check at 1k frames
            this._runPhysicsDiscovery();
        }
    }

    async _runPhysicsDiscovery() {
        console.log('[ACEVO] 🔎 Initiating Physics Blueprint Discovery...');
        try {
            const scanner = new PhysicsScanner();
            const results = await scanner.scan();
            if (results && Object.keys(results).length > 0) {
                console.log('[ACEVO] 💎 Archaeology Success: Locked new physics offsets:', results);
                this.offsets = { ...this.offsets, ...results };
                this.archaeologyConfidence = 0.9;
                scanner.saveResults(this.offsets);
            }
        } catch (e) {
            console.warn('[ACEVO] Physics discovery failed, falling back to heritage offsets.');
            this.archaeologyConfidence = 0.1;
        }
    }

    _loadPersistentOffsets() {
        const heritage = {
            // Updated via Archaeology Deep Scan (2025-01-16)
            packetId: 0,
            speed: 608,
            rpm: 636,
            gear: 16,
            throttle: 4,
            brake: 8,
            steering: 24,
            fuel: 12,
            gLat: 44,
            gLong: 48,
            gVert: 52,
            tireTemps: 60,
            tirePressures: 76
        };

        try {
            const filePath = path.join(__dirname, 'ace-offsets.json');
            if (fs.existsSync(filePath)) {
                const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
                console.log(`[ACEVO] 📚 Loaded persistent archaeology from ${data.timestamp}`);
                return data.mappings || heritage;
            }
        } catch (e) { }
        return heritage;
    }
}

module.exports = AceAdapter;

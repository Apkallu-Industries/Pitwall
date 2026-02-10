const EventEmitter = require('events');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

class AccAdapter extends EventEmitter {
    constructor() {
        super();
        this.id = 'acc';
        this.isRunning = false;
        this.isConnected = false;
        this.sidecarProcess = null;
        this.pollIntervalMs = 16;
        this._lastSectorIndex = -1; // Track sector transitions

        // Path to high-performance C# sidecar
        const rootDir = path.resolve(__dirname, '..', '..');
        this.sidecarPath = path.join(rootDir, 'electron', 'sidecars', 'AccSidecar', 'AccSidecar', 'bin', 'Release', 'net10.0', 'win-x64', 'publish', 'AccSidecar.exe');
    }

    async start() {
        if (this.isRunning) return true;
        console.log('[ACC] 🏛️  Starting Sovereign Ingestion...');

        if (fs.existsSync(this.sidecarPath)) {
            console.log('[ACC] 🚀 High-Performance Sidecar found. Activating...');
            return this._startSidecar();
        }

        console.error(`[ACC] ❌ Sidecar not found at ${this.sidecarPath}. Native ACC reader required.`);
        return false;
    }

    _startSidecar() {
        try {
            this.sidecarProcess = spawn(this.sidecarPath, [this.pollIntervalMs.toString()]);

            let buffer = '';
            this.sidecarProcess.stdout.on('data', (data) => {
                buffer += data.toString();
                const lines = buffer.split('\n');
                buffer = lines.pop(); // Keep partial line

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (trimmed.startsWith('{')) {
                        try {
                            const raw = JSON.parse(trimmed);
                            this._handleSidecarFrame(raw);
                        } catch (e) {
                            // JSON fragments ignored
                        }
                    }
                }
            });

            this.sidecarProcess.stderr.on('data', (data) => {
                console.warn(`[AccSidecar] ⚠️  ${data.toString().trim()}`);
            });

            this.sidecarProcess.on('close', (code) => {
                console.log(`[AccSidecar] 🛑 Process exited with code ${code}`);
                this.isRunning = false;
                this.isConnected = false;
                this.emit('telemetry:state', { state: 'stopped', game: 'acc' });
            });

            this.isRunning = true;
            return true;
        } catch (e) {
            console.error('[ACC] ❌ Sidecar activation failed:', e.message);
            return false;
        }
    }

    _handleSidecarFrame(data) {
        // Map raw ACC sidecar data to Cathedral Frame Schema
        const p = data.physics || {};
        const g = data.graphics || {};
        const s = data['static'] || {};

        if (!this.isConnected && p.PacketId > 0) {
            this.isConnected = true;
            this.emit('telemetry:state', { state: 'running', game: 'acc' });

            // Emit Session Info
            this.emit('telemetry:sessionInfo', {
                trackName: this._decodeUTF16(s.Track),
                carName: this._decodeUTF16(s.CarModel),
                driverName: `${this._decodeUTF16(s.PlayerName)} ${this._decodeUTF16(s.PlayerSurname)}`,
                session: g.SessionIndex
            });
        }

        // Track sector transitions for delta calculation
        const prevSector = this._lastSectorIndex;
        const currentSector = g.CurrentSectorIndex ?? g.currentSectorIndex ?? 0;
        const lastSectorTime = g.LastSectorTime ?? g.lastSectorTime ?? 0;
        this._lastSectorIndex = currentSector;

        const frame = {
            type: 'telemetry:frame',
            source: 'acc',
            sequence: p.PacketId,
            timestampSim: (g.ICurrentTime ?? g.iCurrentTime ?? 0) / 1000, // Convert ms to seconds
            timestampHost: data.timestamp || Date.now(),
            carState: {
                speedKph: Math.round(p.SpeedKmh || 0),
                gear: (p.Gear || 0) - 1, // ACC 0=R, 1=N, 2=1... Cathedral wants R, N, 1...
                rpm: Math.round(p.Rpms || 0),
                throttle: p.Gas || 0,
                brake: p.Brake || 0,
                clutch: p.Clutch || 0,
                steeringAngle: p.SteeringAngle || 0,
                gForceLat: p.AccG?.[0] || 0,
                gForceLon: p.AccG?.[2] || 0
            },
            position: {
                lap: g.CompletedLaps ?? g.completedLaps ?? 0,
                // 🔑 Critical: normalizedCarPosition is the ACC equivalent of lapDistPct (0-1)
                lapDistPct: g.NormalizedCarPosition ?? g.normalizedCarPosition ?? 0
            },
            timing: {
                currentLapTime: (g.ICurrentTime ?? g.iCurrentTime ?? 0) / 1000, // ms to seconds
                lastLapTime: (g.ILastTime ?? g.iLastTime ?? 0) / 1000,
                bestLapTime: (g.IBestTime ?? g.iBestTime ?? 0) / 1000,
                currentSector: currentSector,
                lastSectorTime: lastSectorTime / 1000 // ms to seconds
            },
            tyres: {
                // ACC delivers 4 values
                LF: { temp: p.TyreTemp?.[0] || 0, pressure: p.TyrePressure?.[0] || 0 },
                RF: { temp: p.TyreTemp?.[1] || 0, pressure: p.TyrePressure?.[1] || 0 },
                LR: { temp: p.TyreTemp?.[2] || 0, pressure: p.TyrePressure?.[2] || 0 },
                RR: { temp: p.TyreTemp?.[3] || 0, pressure: p.TyrePressure?.[3] || 0 }
            },
            signals: {
                throttle: { pedal: (p.Gas || 0) * 100 },
                brake: { pedal: (p.Brake || 0) * 100 },
                gLat: p.AccG?.[0] || 0,
                gLong: p.AccG?.[2] || 0, // ACC Z axis is forward/back
                gVert: p.AccG?.[1] || 0,
                sector: currentSector,
                lastSectorTime: lastSectorTime / 1000
            },
            flags: {
                isInPit: g.IsInPit ?? g.isInPit ?? 0,
                isInPitLane: g.IsInPitLane ?? g.isInPitLane ?? 0,
                onTrack: (g.IsInPit ?? g.isInPit ?? 0) === 0 && (g.Status ?? g.status ?? 0) === 2
            }
        };

        this.emit('telemetry:frame', frame);
    }

    _decodeUTF16(arr) {
        if (!arr || !Array.isArray(arr)) return '';
        let str = '';
        for (let i = 0; i < arr.length; i++) {
            if (arr[i] === 0) break;
            str += String.fromCharCode(arr[i]);
        }
        return str.trim();
    }

    stop() {
        if (this.sidecarProcess) {
            this.sidecarProcess.kill();
            this.sidecarProcess = null;
        }
        this.isRunning = false;
        this.isConnected = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'acc' });
        console.log('[ACC] 🛑 Stopped.');
    }
}

module.exports = AccAdapter;

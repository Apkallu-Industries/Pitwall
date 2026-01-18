/**
 * LMU (Le Mans Ultimate) Native Adapter
 * 
 * Implements the Cathedral Telemetry Contract using a HYBRID strategy:
 * 1. REST: Polls LMUTools API for session metadata, standings, and multi-car positions.
 * 2. UDP: Receives high-frequency (30-60Hz) player-only physics from native plugin.
 * 
 * This ensures high-fidelity input tracking (UDP) without losing session context (REST).
 */

const EventEmitter = require('events');
const axios = require('axios');
const dgram = require('dgram');

class LmuAdapter extends EventEmitter {
    constructor(options = {}) {
        super();
        this.options = {
            restUrl: options.restUrl || 'http://localhost:6397/rest/watch/standings',
            udpPort: options.udpPort || 6973,
            pollInterval: options.pollInterval || 100, // 10Hz metadata polling
            ...options
        };

        this.playerInputs = null;
        this.lastRestData = null;
        this.pollTimer = null;
        this.udpSocket = null;
        this.running = false;
    }

    start() {
        if (this.running) return;
        this.running = true;

        console.log(`[LmuAdapter] Starting hybrid ingestion (REST: ${this.options.restUrl}, UDP: ${this.options.udpPort})`);

        // 1. Start Metadata Polling (REST)
        this.pollTimer = setInterval(() => this.pollRest(), this.options.pollInterval);

        // 2. Start Input Ingestion (UDP)
        this.startUdp();
    }

    stop() {
        this.running = false;
        if (this.pollTimer) clearInterval(this.pollTimer);
        if (this.udpSocket) {
            try { this.udpSocket.close(); } catch (e) { }
            this.udpSocket = null;
        }
    }

    async pollRest() {
        try {
            const response = await axios.get(this.options.restUrl, { timeout: 1000 });
            const data = response.data;

            // LMU REST info is often an array or has a standings property
            const standings = Array.isArray(data) ? data : (data.standings || []);

            // Identify player
            const playerIndex = standings.findIndex(s => s.player || s.isPlayer || s.focus);
            if (playerIndex !== -1) {
                standings[playerIndex].isPlayer = true;
            }

            // Emit full standings for the Track Map
            this.emit('telemetry:standings', standings);

            const player = playerIndex !== -1 ? standings[playerIndex] : null;

            if (player) {
                this.lastRestData = player;

                // Emit session info if it changed
                this.emit('telemetry:sessionInfo', {
                    track: player.trackName || 'Unknown',
                    car: player.vehicleName || 'Unknown',
                    driver: player.driverName || 'Player',
                    session: player.sessionType || 'Practice'
                });

                // If we don't have UDP data, use REST for the frame (fallback)
                if (!this.playerInputs) {
                    this.emitFrame(this.mapFromRest(player));
                }
            }
        } catch (err) {
            // console.warn('[LmuAdapter] REST poll failed:', err.message);
        }
    }

    startUdp() {
        this.udpSocket = dgram.createSocket('udp4');

        this.udpSocket.on('message', (msg) => {
            try {
                const pkt = JSON.parse(msg.toString());
                if (pkt.type === 'shm_telemetry' || pkt.physics || pkt.data?.physics) {
                    // LMU SHM Reader / Plugin format
                    const physics = pkt.physics || pkt.data?.physics || pkt.data;
                    if (physics && (physics.rpm !== undefined || physics.speedKmh !== undefined)) {
                        this.playerInputs = physics;
                        this.processHybridFrame();
                    }
                }
            } catch (e) { }
        });

        this.udpSocket.on('error', (err) => {
            console.error('[LmuAdapter] UDP Error:', err);
        });

        this.udpSocket.bind(this.options.udpPort, '127.0.0.1', () => {
            console.log(`[LmuAdapter] UDP bound to port ${this.options.udpPort}`);
        });
    }

    processHybridFrame() {
        if (!this.playerInputs) return;

        // Merge REST context with UDP inputs
        const frame = this.mapFromUdp(this.playerInputs);

        // Enrich with REST context if available
        if (this.lastRestData) {
            frame.sessionId = this.lastRestData.sessionId || frame.sessionId;
            frame.lap = this.lastRestData.lapsCompleted || frame.lap;
            frame.lapTimeMs = this.lastRestData.currentLapTime * 1000 || frame.lapTimeMs;

            // ERS/Hybrid metrics from REST (standings)
            frame.ersBatteryLevel = this.lastRestData.ersBatteryLevel;
            frame.ersRecoveryRate = this.lastRestData.ersRecoveryRate;
            frame.ersDeployLimit = this.lastRestData.ersDeployLimit;
            frame.ersDeployRate = this.lastRestData.ersDeployRate;
        }

        this.emitFrame(frame);
    }

    emitFrame(frame) {
        this.emit('telemetry:frame', frame);
    }

    mapFromRest(p) {
        return {
            ts: Date.now(),
            gameId: 'lmu',
            speed: p.speed || 0,
            rpm: p.rpm || 0,
            gear: p.gear || 0,
            throttle: p.throttle || 0,
            brake: p.brake || 0,
            clutch: p.clutch || 0,
            lap: p.lapsCompleted || 0,
            lapTimeMs: (p.currentLapTime || 0) * 1000,
            trackName: p.trackName,
            carName: p.vehicleName,

            // ERS fallback if no UDP
            ersBatteryLevel: p.ersBatteryLevel,
            ersRecoveryRate: p.ersRecoveryRate,
            ersDeployLimit: p.ersDeployLimit
        };
    }

    mapFromUdp(ph) {
        return {
            ts: Date.now(),
            gameId: 'lmu',
            speed: ph.speedKmh || 0,
            rpm: ph.rpm || 0,
            gear: ph.gear || 0,
            throttle: ph.throttle / 100 || 0,
            brake: ph.brake / 100 || 0,
            clutch: ph.clutch / 100 || 0,
            steering: ph.steering || 0,
            // Placeholder metadata
            lap: 0,
            lapTimeMs: 0
        };
    }
}

module.exports = LmuAdapter;

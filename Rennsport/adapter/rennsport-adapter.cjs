const EventEmitter = require('events');
const { WebSocket } = require('ws');

class RennsportAdapter extends EventEmitter {
    constructor(options = {}) {
        super();
        this.id = 'rennsport';
        this.wsUrl = options.wsUrl || 'ws://localhost:3030';
        this.ws = null;
        this.isRunning = false;
        this.isConnected = false;
        this.reconnectTimer = null;
    }

    async start() {
        if (this.isRunning) return true;
        this.isRunning = true;
        console.log(`[Rennsport] 🏛️ Starting Sovereign WebSocket intake at ${this.wsUrl}...`);
        this._connect();
        return true;
    }

    _connect() {
        if (!this.isRunning) return;

        try {
            this.ws = new WebSocket(this.wsUrl);

            this.ws.on('open', () => {
                console.log(`[Rennsport] ✅ WebSocket Link Established.`);
                this.isConnected = true;
                this.emit('telemetry:state', { state: 'running', game: 'rennsport' });
            });

            this.ws.on('message', (data) => {
                try {
                    const raw = JSON.parse(data.toString());
                    this._handleFrame(raw);
                } catch (e) {
                    // Ignore malformed JSON
                }
            });

            this.ws.on('error', (err) => {
                // Silently handle errors, reconnect logic will trigger on close
            });

            this.ws.on('close', () => {
                if (this.isConnected) {
                    console.warn(`[Rennsport] ⚠️ WebSocket Link Severed. Retrying...`);
                    this.isConnected = false;
                    this.emit('telemetry:state', { state: 'stopped', game: 'rennsport' });
                }
                this._scheduleReconnect();
            });

        } catch (e) {
            this._scheduleReconnect();
        }
    }

    _scheduleReconnect() {
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this._connect(), 5000);
    }

    _handleFrame(data) {
        // Map raw Rennsport JSON to Cathedral Frame Schema
        // This is a generic mapper based on common Rennsport telemetry outputs
        const frame = {
            type: 'telemetry:frame',
            source: 'rennsport',
            sequence: data.packetId || data.sequence || 0,
            timestampSim: data.sessionTime || 0,
            timestampHost: Date.now(),
            carState: {
                speedKph: Math.round(data.speedKmh || (data.speed * 3.6) || 0),
                gear: data.gear || 0,
                rpm: Math.round(data.rpm || 0),
                throttle: data.throttle || 0,
                brake: data.brake || 0,
                clutch: data.clutch || 0
            },
            position: {
                lap: data.completedLaps || 0,
                lapDistPct: data.lapDistancePercentage || 0
            },
            signals: {
                throttle: { pedal: (data.throttle || 0) * 100 },
                brake: { pedal: (data.brake || 0) * 100 }
            }
        };

        this.emit('telemetry:frame', frame);

        // Handle Session Info if present
        if (data.trackName || data.carName) {
            this.emit('telemetry:sessionInfo', {
                trackName: data.trackName || 'Unknown Track',
                carName: data.carName || 'Unknown Car',
                driverName: data.driverName || 'Player',
                session: data.sessionType || 'Practice'
            });
        }
    }

    stop() {
        this.isRunning = false;
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.isConnected = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'rennsport' });
        console.log('[Rennsport] 🛑 Stopped.');
    }
}

module.exports = RennsportAdapter;

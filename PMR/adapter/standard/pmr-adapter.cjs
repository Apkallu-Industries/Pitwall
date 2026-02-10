// PMR/adapter/standard/pmr-adapter.cjs
// Cathedral Standard Adapter for Project Motor Racing (UDP)

const dgram = require('dgram');
const EventEmitter = require('events');
const structs = require('./pmr-structs.cjs');
const normalizeFrame = require('./pmr-normalizer.cjs');
const extractIdentity = require('./pmr-identity.cjs');

class PmrTemplateAdapter extends EventEmitter {
    constructor(config = {}) {
        super();
        this.config = {
            port: config.port || structs.PORTS.GAME,
            usePitHouseMode: config.usePitHouseMode ?? true,
            multicastGroup: structs.MULTICAST,
            simhubPort: config.simhubPort || structs.PORTS.SIMHUB,
            ...config
        };

        this.sockets = [];
        this.isRunning = false;

        // Session State
        this.sessionState = {
            raceInfo: {},
            participants: new Map(), // vehicleId -> data
            lastTelemetry: null,
            identity: { platformId: null, displayName: 'Unknown', gameDriverName: 'Unknown' }
        };
    }

    start() {
        if (this.isRunning) return;

        console.log(`[PmrTemplateAdapter] 🏛️ Starting Standard Adapter...`);
        console.log(`[PmrTemplateAdapter] Mode: ${this.config.usePitHouseMode ? 'Pit House Forwarding' : 'Native Multicast'}`);

        try {
            // 1. Primary Game Port (7576)
            this._startListener(this.config.port, 'game');

            // 2. SimHub Port (7573) - Optional helper
            this._startListener(this.config.simhubPort, 'simhub');

            this.isRunning = true;
            this.emit('telemetry:state', { state: 'running', game: 'pmr' });

        } catch (err) {
            console.error('[PmrTemplateAdapter] ❌ Failed to start:', err.message);
            this.stop();
        }
    }

    stop() {
        this.sockets.forEach(s => {
            try { s.close(); } catch (e) { }
        });
        this.sockets = [];
        this.isRunning = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'pmr' });
        console.log('[PmrTemplateAdapter] 🏛️ Standard Adapter Stopped.');
    }

    _startListener(port, sourceLabel) {
        const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

        socket.on('error', (err) => {
            console.error(`[PmrTemplateAdapter] Socket Error (${sourceLabel}):`, err.message);
        });

        socket.on('message', (msg, rinfo) => {
            this._processPacket(msg, sourceLabel);
        });

        socket.bind(port, () => {
            console.log(`[PmrTemplateAdapter] 📥 Listening on ${port} (${sourceLabel})`);

            // Join multicast if not in Pit House mode
            if (!this.config.usePitHouseMode) {
                try {
                    socket.addMembership(this.config.multicastGroup);
                    console.log(`[PmrTemplateAdapter] ✅ Joined Multicast ${this.config.multicastGroup}`);
                } catch (e) {
                    console.warn(`[PmrTemplateAdapter] ⚠️ Failed to join multicast:`, e.message);
                }
            }
        });

        this.sockets.push(socket);
    }

    _processPacket(buffer, source) {
        try {
            const packetType = buffer.readUInt8(0);
            const now = Date.now();

            // --- TRIPLE-INTAKE DEDUPLICATION FIREWALL ---
            // PMR sends high-frequency telemetry. If receiving from both Game and SimHub,
            // we drop redundant packets within a 3ms window to prevent data-stutter.
            if (!this._dedupeCache) this._dedupeCache = new Map();
            const dedupeKey = `${packetType}-${source === 'simhub' ? 'alt' : 'main'}`;
            const lastSeen = this._dedupeCache.get(packetType) || 0;

            // If we've seen this packet type from ANY source in the last 3ms, 
            // and this is the "secondary" source, drop it.
            if (source === 'simhub' && (now - lastSeen < 3)) {
                return;
            }
            this._dedupeCache.set(packetType, now);

            // Diagnostic: Log every 500th packet (reduced frequency to save perf)
            this._packetCount = (this._packetCount || 0) + 1;
            if (this._packetCount % 500 === 1) {
                console.log(`[PmrTemplateAdapter] 📥 Intake: type=${packetType} source=${source} (Deduped)`);
            }

            switch (packetType) {
                case structs.PacketType.RaceInfo:
                    const newRaceInfo = structs.decodeRaceInfo(buffer);
                    if (this._hasRaceInfoChanged(newRaceInfo)) {
                        this.sessionState.raceInfo = newRaceInfo;
                        this._emitSessionInfo(true);
                    }
                    // console.log(`[PmrTemplateAdapter] 🏁 RaceInfo packet received (source=${source})`);
                    break;

                case structs.PacketType.ParticipantRaceState:
                    const participant = structs.decodeParticipant(buffer);
                    const oldParticipant = this.sessionState.participants.get(participant.vehicleId);
                    this.sessionState.participants.set(participant.vehicleId, participant);

                    if (participant.isPlayer) {
                        // Refresh identity on player packet
                        const newIdentity = extractIdentity(participant);
                        if (this._hasIdentityChanged(newIdentity) || (oldParticipant && oldParticipant.vehicleName !== participant.vehicleName)) {
                            this.sessionState.identity = newIdentity;
                            this._emitSessionInfo();
                        }
                    }
                    break;

                case structs.PacketType.ParticipantVehicleTelemetry:
                    const telemetry = structs.decodeTelemetry(buffer);
                    const player = Array.from(this.sessionState.participants.values()).find(p => p.vehicleId === telemetry.vehicleId && p.isPlayer);

                    if (player) {
                        const frame = normalizeFrame(
                            telemetry,
                            player,
                            this.sessionState.raceInfo,
                            this.sessionState.identity,
                            this.sessionState.participants // Pass full map for racecraft
                        );

                        // Tag source for Triple-Intake
                        frame.meta = { source: source };

                        this.emit('telemetry:frame', frame);
                    }
                    break;
            }
        } catch (err) {
            if (Date.now() % 5000 < 100) { // Throttle error logs
                console.error('[PmrTemplateAdapter] ⚠️ Packet processing error:', err.message);
            }
        }
    }

    _hasRaceInfoChanged(newInfo) {
        return !this.sessionState.raceInfo ||
            this.sessionState.raceInfo.track !== newInfo.track ||
            this.sessionState.raceInfo.layout !== newInfo.layout ||
            this.sessionState.raceInfo.session !== newInfo.session;
    }

    _hasIdentityChanged(newIdentity) {
        return !this.sessionState.identity ||
            this.sessionState.identity.platformId !== newIdentity.platformId;
    }

    _emitSessionInfo(regenId = false) {
        const player = Array.from(this.sessionState.participants.values()).find(p => p.isPlayer);

        // 🏛️ Sovereign Session ID Generation
        // Generate new ID only if explicitly requested (track change) or missing
        if (regenId || !this.sessionState.sessionId) {
            const cleanTrack = (this.sessionState.raceInfo.track || 'unknown').replace(/[^a-z0-9]/gi, '_').toLowerCase();
            this.sessionState.sessionId = `pmr_${Date.now()}_${cleanTrack}`;
            console.log(`[PmrTemplateAdapter] 🆔 New Session Identity: ${this.sessionState.sessionId}`);
        }

        const info = {
            game: 'pmr',
            sessionId: this.sessionState.sessionId,
            trackName: this.sessionState.raceInfo.track || 'Unknown Track',
            carName: player?.vehicleName || 'Unknown Car',
            sessionType: this.sessionState.raceInfo.session || 'Practice',
            driverName: this.sessionState.identity.gameDriverName || 'Unknown',
            timestamp: Date.now()
        };

        this.emit('telemetry:sessionInfo', info);
    }

    /**
     * Phase 4: Memory Anchoring Context
     */
    getMemoryContext() {
        return {
            processName: 'PMR.exe', // Standard for Madness Engine PMR
            lineage: 'udp_injection',
            domain: 'pmr'
        };
    }
}

module.exports = PmrTemplateAdapter;

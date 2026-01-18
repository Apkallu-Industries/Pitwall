// PMR/adapter/pmr-adapter.cjs
// Cathedral Standard Adapter for Project Motor Racing (UDP)

const dgram = require('dgram');
const { 
  decodeRaceInfo, 
  decodeParticipant, 
  decodeTelemetryPacket, 
  UDPPacketType 
} = require('./pmr-parser.cjs');
const normalizeFrame = require('./pmr-normalizer.cjs');
const extractIdentity = require('./pmr-identity.cjs');
const PmrTechniqueAnalyzer = require('./PmrTechniqueAnalyzer.cjs');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

class PmrAdapter {
    constructor(emitter, options = {}) {
        this.emitter = emitter;
        this.udpSocket = null;
        this.simHubSocket = null;
        this.isRunning = false;
        
        // Configuration — supports both direct PMR and Moza Pit House forwarding
        this.udpPort = options.port || 7576;
        this.simHubPort = options.simHubPort || 7573;
        this.bindAddress = options.bindAddress || '0.0.0.0';
        this.usePitHouseMode = options.usePitHouseMode ?? false;
        this.includeRaw = options.includeRaw ?? false; // optional raw passthrough for power users
        
        // State
        this.sessionState = {
            raceInfo: {},
            participants: new Map() // vehicleId -> participantData
        };

        this.lastSessionInfo = null;
        
        this.techniqueAnalyzer = new PmrTechniqueAnalyzer();
        this.sidecarProcess = null;
        this.sidecarPath = path.join(process.cwd(), 'electron', 'sidecars', 'PmrSidecar', 'PmrSidecar', 'bin', 'Release', 'net10.0', 'win-x64', 'publish', 'PmrSidecar.exe');
    }

    start() {
        process.stdout.write('[PmrAdapter] debug: entering start()\n');
        if (this.isRunning) {
            process.stdout.write('[PmrAdapter] debug: already running\n');
            return;
        }

        const mode = this.usePitHouseMode ? 'Pit House forwarding' : 'direct multicast';
        console.log(`[PmrAdapter] 🏁 STARTING UDP LISTENERS: Game=${this.udpPort} (${mode}), SimHub=${this.simHubPort}`);

        if (fs.existsSync(this.sidecarPath)) {
            console.log('[PmrAdapter] 🚀 Launching High-Performance Native Sidecar...');
            try {
                this.sidecarProcess = spawn(this.sidecarPath, [this.simHubPort.toString()]);
                
                let buffer = '';
                this.sidecarProcess.stdout.on('data', (data) => {
                    buffer += data.toString();
                    const lines = buffer.split('\n');
                    buffer = lines.pop(); // Keep partial line
                    
                    for (const line of lines) {
                        if (line.trim().startsWith('{')) {
                            try {
                                const packet = JSON.parse(line);
                                this.handleSidecarPacket(packet);
                            } catch (e) {}
                        }
                    }
                });

                this.sidecarProcess.stderr.on('data', (data) => {
                    console.error('[PmrAdapter-Sidecar] Error:', data.toString());
                });

                this.sidecarProcess.on('close', (code) => {
                    console.warn(`[PmrAdapter] Sidecar exited with code ${code}. Falling back to JS listener.`);
                    this.sidecarProcess = null;
                    if (!this.udpSocket) this.startJSListeners();
                });

                this.isRunning = true;
                this.emitter.emit('telemetry:state', { state: 'running', game: 'pmr', live: true, replay: false, source: 'sidecar' });
                return;
            } catch (e) {
                console.error('[PmrAdapter] Failed to launch sidecar:', e.message);
            }
        }

        this.startJSListeners();
    }

    startJSListeners() {
        if (this.isRunning) return;
        console.warn('[PmrAdapter] ⚠️ Sidecar not found or failed. Starting JS fallback listeners.');
        try {
            // 1. Primary Game Socket (7576)
            this.udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
            this.udpSocket.on('message', (msg) => this.processPacket(msg, 'game'));
            this.udpSocket.on('error', (err) => console.error('[PmrAdapter] Game Socket error:', err));
            this.udpSocket.bind(this.udpPort, this.bindAddress, () => {
                console.log(`[PmrAdapter] ✅ Game Socket bound to ${this.bindAddress}:${this.udpPort}`);
                ['224.0.0.150', '226.0.0.150'].forEach(g => {
                    try { 
                        this.udpSocket.addMembership(g); 
                        console.log(`[PmrAdapter] 🛡️ Joined multicast group: ${g}`);
                    } catch (e) {
                        console.warn(`[PmrAdapter] ⚠️ Failed to join multicast ${g}: ${e.message}`);
                    }
                });
            });

            // 2. SimHub Forwarding Socket (7573)
            this.simHubSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
            this.simHubSocket.on('message', (msg) => this.processPacket(msg, 'simhub'));
            this.simHubSocket.on('error', (err) => console.error('[PmrAdapter] SimHub Socket error:', err));
            this.simHubSocket.bind(this.simHubPort, this.bindAddress);

            this.isRunning = true;
            this.emitter.emit('telemetry:state', { state: 'running', game: 'pmr', live: true, replay: false, source: 'game' });

        } catch (err) {
            console.error('[PmrAdapter] Failed to start:', err.message);
            this.stop();
        }
    }

    stop() {
        if (this.sidecarProcess) {
            this.sidecarProcess.kill();
            this.sidecarProcess = null;
        }
        if (this.udpSocket) { try { this.udpSocket.close(); } catch (e) {} this.udpSocket = null; }
        if (this.simHubSocket) { try { this.simHubSocket.close(); } catch (e) {} this.simHubSocket = null; }
        this.isRunning = false;
        this.sessionState.raceInfo = {};
        this.sessionState.participants.clear();
        this.techniqueAnalyzer.reset();
        this.emitter.emit('telemetry:state', { state: 'stopped', game: 'pmr', live: false, replay: false, source: 'game' });
        console.log('[PmrAdapter] Stopped.');
    }

    processPacket(buffer, source = 'game') {
        const type = buffer.readUInt8(0);
        
        // Diagnostic: Log every 100th packet to see if data is flowing
        this._packetCount = (this._packetCount || 0) + 1;
        if (this._packetCount % 100 === 1) {
            console.log(`[PmrAdapter] 📥 Packet received: type=${type} source=${source} (total: ${this._packetCount})`);
        }

        switch (type) {
            case UDPPacketType.RaceInfo:
                console.log('[PmrAdapter] 🏁 RaceInfo packet received');
                this.sessionState.raceInfo = decodeRaceInfo(buffer);
                break;
            
            case UDPPacketType.ParticipantRaceState:
                const participant = decodeParticipant(buffer);
                this.sessionState.participants.set(participant.vehicleId, participant);
                break;

            case UDPPacketType.ParticipantVehicleTelemetry:
                const telemetry = decodeTelemetryPacket(buffer);
                this.handleTelemetry(telemetry, source);
                break;
        }
    }

    handleSidecarPacket(envelope) {
        const { type, data } = envelope;
        
        switch (type) {
            case UDPPacketType.RaceInfo:
                this.sessionState.raceInfo = data;
                break;
            case UDPPacketType.ParticipantRaceState:
                this.sessionState.participants.set(data.vehicleId, data);
                break;
            case UDPPacketType.ParticipantVehicleTelemetry:
                this.handleTelemetry(data, 'pmr-sidecar');
                break;
        }
    }

    handleTelemetry(telemetry, source = 'game') {
        const participant = this.sessionState.participants.get(telemetry.vehicleId);
        if (participant && participant.isPlayer) {
            const identity = extractIdentity(participant);
            const frame = normalizeFrame(telemetry, participant, this.sessionState.raceInfo, identity, this.sessionState.participants, { includeRaw: this.includeRaw, source });
            
            // Tag source for the merge engine
            frame.meta = { ...frame.meta, source };
            
            // Emit telemetry frame
            this.emitter.emit('telemetry:frame', frame);

            // Emit live/replay state for UI awareness
            this.emitter.emit('telemetry:state', { state: 'running', game: 'pmr', live: !frame.flags?.isReplay, replay: !!frame.flags?.isReplay, source });

            // Emit sessionInfo when context changes (track/car/sessionType/weather)
            const sessionInfoPayload = buildSessionInfoPayload(this.sessionState.raceInfo, participant, frame);
            if (sessionInfoPayload && hasSessionChanged(sessionInfoPayload, this.lastSessionInfo)) {
                this.lastSessionInfo = sessionInfoPayload;
                this.emitter.emit('sessionInfo', sessionInfoPayload);
            }
        }
    }
}

// --- Helpers -------------------------------------------------
function buildSessionInfoPayload(raceInfo = {}, participant = {}, frame = {}) {
    const weather = {
        airTemp: raceInfo.ambientTempC ?? null,
        trackTemp: raceInfo.trackTempC ?? null,
        skies: raceInfo.skies ?? null,
        rain: raceInfo.rainIntensity ?? 0,
        wind: (raceInfo.windSpeed || raceInfo.windDir)
            ? { speed: raceInfo.windSpeed ?? null, direction: raceInfo.windDir ?? null }
            : null
    };

    const sessionType = raceInfo.sessionType || raceInfo.state || null;
    const carName = frame?.session?.carName || participant.vehicleName || null;

    return {
        trackName: raceInfo.track || null,
        layoutLength: raceInfo.layoutLength || null,
        sessionType,
        weather,
        carName,
        carClass: frame?.carMeta?.carClass || null
    };
}

function hasSessionChanged(next, prev) {
    if (!prev) return true;
    return JSON.stringify(next) !== JSON.stringify(prev);
}

module.exports = PmrAdapter;

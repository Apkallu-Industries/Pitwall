// electron/adapters/pmr/PmrAdapter.js
// PMR (Project Motor Racing) Telemetry Adapter
// Ported to CommonJS

const dgram = require('dgram');
const BaseTelemetryAdapter = require('../BaseTelemetryAdapter.cjs');
const { decodeRaceInfo, decodeParticipant, decodeTelemetryPacket, UDPPacketType } = require('../../../PMR/adapter/pmr-parser.cjs');
const normalizeFrame = require('../../../PMR/adapter/pmr-normalizer.cjs');
const PmrTechniqueAnalyzer = require('../../../PMR/adapter/PmrTechniqueAnalyzer.cjs');
const extractIdentity = require('../../../PMR/adapter/pmr-identity.cjs');
const { mapTelemetry } = require('../../utils/telemetryMapper.cjs');
const pmrProfile = require('../../../PMR/telemetry-profile.cjs');

/**
 * PMR (Project Motor Racing) Telemetry Adapter
 * Formally integrates PMR into the DDRE lifecycle with persistence and track mapping.
 */
class PmrAdapter extends BaseTelemetryAdapter {
  constructor(config = {}) {
    super({
      game: 'PMR',
      udpPort: config.udpPort || 7576,
      simhubPort: config.simhubPort || 7573,
      wsPort: config.wsPort || 3021, 
      bufferSize: config.bufferSize || 1000,
      batchSize: config.batchSize || 100,
      batchWaitMs: config.batchWaitMs || 50,
      ...config,
    });

    this.sockets = [];
    this.sessionState = {
      raceInfo: null,
      participants: new Map(), // vehicleId -> participantData
    };

    this.currentLapNumber = 0;
    this.currentSector = 1;
    this.lastSample = null;
    this.currentLapCoordinates = []; // Array of [x, y, z] triples
    this.coordSamplingInterval = 5; // Collect every 5th sample (~12Hz at 60Hz)
    this.sampleCounter = 0;
    this.fuelAtLapStart = 0;
    this.currentFuel = 0;
    this.techniqueAnalyzer = new PmrTechniqueAnalyzer();
  }

  /**
   * Override startUdpListener to handle multicast
   */
  async startUdpListener() {
    const MULTICAST_GROUP = '224.0.0.150';
    const PRIMARY_PORT = 7576;
    const portsToListen = [7576, 7573, 7574, 7575, 7577, 7578];
    
    this.sockets = [];
    this._portStats = new Map();

    const setupSocket = (port, label) => {
      return new Promise((resolve) => {
        const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
        
        socket.on('message', (msg) => {
          this.perfMonitor.increment('packetsReceived');
          this._portStats.set(port, (this._portStats.get(port) || 0) + 1);
          this._lastPacketTimes = this._lastPacketTimes || new Map();
          this._lastPacketTimes.set(port, Date.now());

          // INTAKE DEDUPLICATION: 
          // If this is NOT the primary port, check if the primary port has sent data recently
          if (port !== PRIMARY_PORT) {
             const lastPrimary = this._lastPacketTimes.get(PRIMARY_PORT) || 0;
             if (Date.now() - lastPrimary < 100) {
               return; // Drop redundant data from secondary forwarders (SimHub/Moza)
             }
          }
          
          try {
            const parsed = this.perfMonitor.measure('udpParse', () => this.parseUdpPacket(msg, port));
            if (parsed && parsed.data) {
              this.ringBuffer.write(parsed);
            }
          } catch (error) {
            this.perfMonitor.increment('errors');
            console.error(`[PMR] ${label} UDP parse error:`, error.message);
          }
        });

        socket.on('error', (err) => {
          console.error(`[PMR] ${label} (${port}) UDP error:`, err.message);
          resolve(null);
        });

        socket.bind(port, '0.0.0.0', () => {
          if (port === PRIMARY_PORT) {
            try {
              socket.addMembership(MULTICAST_GROUP);
              console.log(`[PMR] ✅ Primary Multicast joined on port ${port}`);
            } catch (err) {
              console.warn(`[PMR] ⚠️ Failed to join multicast on ${port}: ${err.message}`);
            }
          } else {
            console.log(`[PMR] ✅ Socket bound to 0.0.0.0:${port} (Unicast/Forwarding Mode)`);
          }
          resolve(socket);
        });
      });
    };

    const results = await Promise.all(
      portsToListen.map(p => setupSocket(p, `Port-${p}`))
    );

    this.sockets = results.filter(s => s !== null);

    if (this.sockets.length === 0) {
      throw new Error(`Failed to bind to any PMR telemetry ports: ${portsToListen.join(', ')}`);
    }

    this.udpSocket = this.sockets[0];
    return true;
  }

  /**
   * Get the most recent normalized sample
   */
  getLastSample() {
    return this.lastSample;
  }

  /**
   * Parse PMR UDP packet
   */
  parseUdpPacket(buffer, port) {
    const type = buffer.readUInt8(0);
    const meta = { port };
    
    switch (type) {
      case UDPPacketType.RaceInfo:
        return { type: 'raceInfo', data: decodeRaceInfo(buffer), ...meta };
      case UDPPacketType.ParticipantRaceState:
        return { type: 'participant', data: decodeParticipant(buffer), ...meta };
      case UDPPacketType.ParticipantVehicleTelemetry:
        return { type: 'telemetry', data: decodeTelemetryPacket(buffer), ...meta };
      default:
        return { type: 'unknown', data: null, ...meta };
    }
  }

  /**
   * Normalize PMR data to unified format
   */
  normalizeToUnified(packet) {
    const { type, data } = packet;

    if (type === 'raceInfo') {
      this.handleRaceInfo(data);
      return null;
    }

    if (type === 'participant') {
      this.handleParticipant(data);
      return null;
    }

    if (type === 'telemetry') {
      let participant = this.sessionState.participants.get(data.vehicleId);
      
      // Fallback: If ID 0 comes in and we have no ID 0, but we have a player elsewhere
      // (Some games use local index 0 for telemetry but global ID for packet routing)
      if (!participant && data.vehicleId === 0) {
        participant = Array.from(this.sessionState.participants.values()).find(p => p.isPlayer);
      }

      // Final Fallback: If only one participant exists, it's likely the player we care about
      if (!participant && this.sessionState.participants.size === 1) {
        participant = Array.from(this.sessionState.participants.values())[0];
      }

      // Heartbeat Log: Periodic pulse to confirm ID resolution (every ~20s at 60Hz)
      if (!this._telLog) this._telLog = 0;
      if (this._telLog % 1200 === 0) {
        console.log(`[PMR] 📡 Telemetry pulse (Port ${packet.port || '?'}) ID ${data.vehicleId} resolved to "${participant ? participant.vehicleName : 'UNKNOWN'}"`);
      }
      this._telLog++;

      if (participant && data.chassis?.posWS) {
        this.collectCoordinate(data.chassis.posWS);
        
        // Track fuel
        this.currentFuel = data.drivetrain?.fuelRemaining || 0;
        if (this.fuelAtLapStart === 0 && this.currentFuel > 0) {
          this.fuelAtLapStart = this.currentFuel;
        }
        
        // Feed technique analyzer with current sector awareness (Throttled to ~5Hz)
        this._analysisCounter = (this._analysisCounter || 0) + 1;
        if (this._analysisCounter % 6 === 0) {
          this.techniqueAnalyzer.addSample(data, this.currentSector);
        }
      }

      // Extract identity for deeper data linking
      const identity = extractIdentity(participant);

      // Build a enriched data object that combines telemetry with participant/session state
      const contextData = {
        ...data,
        session: this.sessionState.raceInfo,
        participant: participant
      };

      // Use the generic mapper to produce unified telemetry based on profile
      const unified = mapTelemetry(contextData, pmrProfile);
      
      // Inject Identity & Metadata
      unified.id = identity.platformId;
      unified.driverName = identity.gameDriverName;
      
      // Nesting for dashboard compatibility
      unified.driver = {
        carModel: participant?.vehicleName,
        name: identity.gameDriverName
      };
      unified.session = {
        track: this.sessionState.raceInfo?.track,
        sessionType: this.sessionState.raceInfo?.session
      };
      
      unified.profile = {
        id: pmrProfile.id,
        ui: pmrProfile.ui
      };

      // Add provenance and timestamp
      return {
        game: 'PMR',
        timestamp: Date.now(),
        ...unified,
        provenance: {
          source: 'PMR',
          adapter: 'PmrAdapter',
          version: '1.0.0'
        }
      };
    }

    return null;
  }

  /**
   * Sample coordinates to build track layout efficiently
   */
  collectCoordinate(pos) {
    this.sampleCounter++;
    if (this.sampleCounter % this.coordSamplingInterval === 0) {
      this.currentLapCoordinates.push([pos.x, pos.y, pos.z]);
    }
  }

  /**
   * Handle Session/Track Info
   */
  async handleRaceInfo(info) {
    const isNewTrack = !this.sessionState.raceInfo || 
                       this.sessionState.raceInfo.track !== info.track ||
                       this.sessionState.raceInfo.session !== info.session;

    this.sessionState.raceInfo = info;

    if (isNewTrack && info.track && info.track !== 'None') {
      console.log(`[PMR] New session detected: ${info.track} - ${info.session}`);
      
      await this.createSession({
        trackName: info.track,
        trackConfig: info.layout,
        sessionType: info.session,
        weather: {
          conditions: info.weather,
          airTemp: info.ambientTempC,
          trackTemp: info.trackTempC,
        },
      });
    }
  }

  /**
   * Handle Participant/Lap State
   */
  async handleParticipant(participant) {
    // ALWAYS Log every new participant for debugging metadata misidentification
    if (!this._knownParticipants) this._knownParticipants = new Set();
    if (!this._knownParticipants.has(participant.vehicleId)) {
      this._knownParticipants.add(participant.vehicleId);
      console.log(`[PMR-TRACE] 👤 New Participant: ID=${participant.vehicleId} Name="${participant.vehicleName}" Driver="${participant.driverName}" Class="${participant.vehicleClass}" Player=${participant.isPlayer}`);
    }

    if (participant.isPlayer) {
      if (!this._lastPlayerLog || Date.now() - this._lastPlayerLog > 30000) {
        this._lastPlayerLog = Date.now();
        console.log(`[PMR-TRACE] 👤 ACTIVE PLAYER: ID=${participant.vehicleId} Lap=${participant.currentLap} BestLap=${participant.bestLapTime}`);
      }
    }
    this.sessionState.participants.set(participant.vehicleId, participant);

    // Only track player's lap completion
    if (participant.isPlayer) {
      if (participant.currentLap > this.currentLapNumber && this.currentLapNumber > 0) {
        await this.handleLapCompleted(participant);
      }
      this.currentLapNumber = participant.currentLap;
      this.currentSector = participant.currentSector || 1;
    }
  }

  /**
   * Handle Lap Completion
   */
  async handleLapCompleted(participant) {
    if (!this.lapRepository || !this.currentSession) return;

    try {
      const lapMarkers = this.techniqueAnalyzer.analyzeLap();
      
      // Create lap entry with coordinate stream (track layout)
      await this.lapRepository.insert({
        sessionId: this.currentSession.sessionId,
        steamId: this.currentSession.steamId || null,
        lapNumber: this.currentLapNumber,
        lapTimeMs: participant.lastLapTime * 1000,
        sector1Ms: participant.currentSectorTimes[0] * 1000,
        sector2Ms: participant.currentSectorTimes[1] * 1000,
        sector3Ms: participant.currentSectorTimes[2] * 1000,
        isValid: !participant.dq,
        trackName: this.currentSession.trackName,
        carModel: participant.vehicleName,
        driverName: participant.driverName,
        timestamp: new Date(),
        // Save the coordinates for track map generation
        layout: this.currentLapCoordinates.length > 0 ? this.currentLapCoordinates : null,
        // Fuel analysis
        fuelUsed: this.fuelAtLapStart > 0 ? (this.fuelAtLapStart - this.currentFuel) : 0,
        // Pro technique analysis
        markers: lapMarkers.markers,
        scores: lapMarkers.scores,
        sectorDNA: lapMarkers.sectorDNA,
      });

      // Update session markers (aggregate)
      if (this.sessionRepository) {
        const currentMarkers = this.currentSession.markers || { scores: { smoothness: 0, slipMastery: 0, sympathy: 0, hybridEfficiency: 0 }, markers: [] };
        const lapScores = lapMarkers.scores;
        
        // Simple moving average for scores
        const alpha = 0.3; // Weight of new lap
        const newScores = {
          smoothness: Math.round((currentMarkers.scores?.smoothness || lapScores.smoothness) * (1-alpha) + lapScores.smoothness * alpha),
          slipMastery: Math.round((currentMarkers.scores?.slipMastery || lapScores.slipMastery) * (1-alpha) + lapScores.slipMastery * alpha),
          sympathy: Math.round((currentMarkers.scores?.sympathy || lapScores.sympathy) * (1-alpha) + lapScores.sympathy * alpha),
          hybridEfficiency: Math.round((currentMarkers.scores?.hybridEfficiency || lapScores.hybridEfficiency) * (1-alpha) + lapScores.hybridEfficiency * alpha),
        };

        const newMarkersList = [...new Set([...(currentMarkers.markers || []), ...(lapMarkers.markers || [])])];
        
        await this.sessionRepository.update(this.currentSession.sessionId, {
          markers: { scores: newScores, markers: newMarkersList }
        });

        // Update local session state
        this.currentSession.markers = { scores: newScores, markers: newMarkersList };
      }

      console.log(`[PMR] 🏁 Lap ${this.currentLapNumber} completed: ${participant.lastLapTime.toFixed(3)}s (${this.currentLapCoordinates.length} coords)`);
      
      // Reset for next lap
      this.currentLapCoordinates = [];
      this.sampleCounter = 0;
      this.fuelAtLapStart = this.currentFuel;
      this.techniqueAnalyzer.reset();
    } catch (error) {
      console.error(`[PMR] Lap insert error:`, error);
    }
  }

  /**
   * Stop override to clear state
   */
  async stop() {
    await super.stop();
    if (this.sockets && this.sockets.length > 0) {
      this.sockets.forEach(s => {
        try { s.close(); } catch (e) {}
      });
      this.sockets = [];
    }
    this.simhubSocket = null;
    this.udpSocket = null;
    this.sessionState.raceInfo = null;
    this.sessionState.participants.clear();
    this.currentLapNumber = 0;
    this.lastSample = null;
    this.currentLapCoordinates = [];
  }
}

module.exports = PmrAdapter;

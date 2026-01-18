// electron/adapters/acc/AccAdapter.js
// ACC (Assetto Corsa Competizione) Telemetry Adapter
// Ported to CommonJS

const BaseTelemetryAdapter = require('../BaseTelemetryAdapter.cjs');
const { ACC_CAR_SPECS } = require('./accCarSpecs.cjs');

class AccAdapter extends BaseTelemetryAdapter {
  constructor(config = {}) {
    super({
      game: config.game || 'ACC',
      udpPort: config.udpPort || 3025,
      wsPort: config.wsPort || 3021,
      httpPort: config.httpPort || 3022,
      bufferSize: config.bufferSize || 500,
      batchSize: config.batchSize || 100,
      batchWaitMs: config.batchWaitMs || 50,
      ...config,
    });

    this.currentLapNumber = 0;
    this.lastLapTime = null;
  }

  /**
   * Parse ACC UDP packet (JSON format)
   */
  parseUdpPacket(buffer) {
    try {
      const json = buffer.toString('utf8');
      const packet = JSON.parse(json);
      return packet;
    } catch (error) {
      throw new Error(`ACC packet parse error: ${error.message}`);
    }
  }

  /**
   * Normalize ACC data to unified format
   */
  normalizeToUnified(accData) {
    const type = accData.type;

    // Handle session info packets
    if (type === 'sessionInfo') {
      this.handleSessionInfo(accData.data);
      return null;
    }

    // Handle lap completed packets
    if (type === 'lapCompleted') {
      this.handleLapCompleted(accData.data);
      return null;
    }

    // Handle telemetry packets
    if (type === 'telemetry') {
      return this.normalizeTelemetry(accData.data);
    }

    return null;
  }

  /**
   * Normalize ACC telemetry to unified format
   */
  normalizeTelemetry(data) {
    const physics = data.physics || data.Physics || {};
    const graphics = data.graphics || data.Graphics || {};
    const static_ = data.static || data.Static || {};

    return {
      game: this.game,
      timestamp: Date.now(),
      sessionId: this.currentSession?.sessionId,
      lapNumber: this.currentLapNumber,
      lapDistPct: graphics.normalizedCarPosition || graphics.NormalizedCarPosition || 0,

      speed: physics.speedKmh || physics.SpeedKmh || 0,
      rpm: physics.rpms || physics.Rpms || physics.RPM || 0,
      gear: physics.gear || physics.Gear || 0,

      throttle: physics.gas || physics.Gas || 0,
      brake: physics.brake || physics.Brake || 0,
      steering: physics.steerAngle || physics.SteerAngle || 0,
      clutch: physics.clutch || physics.Clutch || 0,

      g: {
        lat: physics.accG?.[0] || physics.AccG?.[0] || 0,
        long: physics.accG?.[2] || physics.AccG?.[2] || 0,
        vert: physics.accG?.[1] || physics.AccG?.[1] || 0,
      },

      positionX: physics.carCoordinates?.[0] || physics.CarCoordinates?.[0],
      positionY: physics.carCoordinates?.[1] || physics.CarCoordinates?.[1],
      positionZ: physics.carCoordinates?.[2] || physics.CarCoordinates?.[2],

      fuelLevel: physics.fuel || physics.Fuel || 0,
      waterTemp: physics.waterTemp || physics.WaterTemp || 0,
      oilTemp: physics.oilTemp || physics.OilTemp || 0,

      tirePressureFL: physics.wheelsPressure?.[0] || physics.WheelsPressure?.[0] || 0,
      tirePressureFR: physics.wheelsPressure?.[1] || physics.WheelsPressure?.[1] || 0,
      tirePressureRL: physics.wheelsPressure?.[2] || physics.WheelsPressure?.[2] || 0,
      tirePressureRR: physics.wheelsPressure?.[3] || physics.WheelsPressure?.[3] || 0,
      tireTempFL: physics.tyreCoreTemperature?.[0] || physics.TyreCoreTemperature?.[0] || 0,
      tireTempFR: physics.tyreCoreTemperature?.[1] || physics.TyreCoreTemperature?.[1] || 0,
      tireTempRL: physics.tyreCoreTemperature?.[2] || physics.TyreCoreTemperature?.[2] || 0,
      tireTempRR: physics.tyreCoreTemperature?.[3] || physics.TyreCoreTemperature?.[3] || 0,

      gameData: {
        carModelId: static_.carModel || static_.CarModel,
        trackName: static_.track || static_.Track,
        brakeBias: graphics.brakeBias || graphics.BrakeBias,
        tc: graphics.TC,
        abs: graphics.ABS,
        engineMap: graphics.EngineMap,
        fuelEstimatedLaps: graphics.fuelEstimatedLaps || graphics.FuelEstimatedLaps,
        isInPit: graphics.isInPit || graphics.IsInPit,
        currentLapTime: graphics.iCurrentTime || graphics.ICurrentTime,
        lastLapTime: graphics.iLastTime || graphics.ILastTime,
        bestLapTime: graphics.iBestTime || graphics.IBestTime,
      },

      provenance: {
        source: this.game,
        adapter: 'KunosAdapter',
        version: '1.2.0',
        timestamp: Date.now()
      },

      _raw: data,
    };
  }

  /**
   * Enrich telemetry with ACC-specific calibration
   */
  enrichTelemetry(data) {
    if (!data) return data;

    const carId = data.gameData?.carModelId;
    const specs = ACC_CAR_SPECS[carId];

    if (specs) {
      data.calibrated = {
        carName: specs.name,
        carClass: specs.class,
        rpmPercent: specs.maxRpm > 0 ? Math.min(data.rpm / specs.maxRpm, 1.0) : 0,
        steeringPercent: specs.maxSteer > 0 ? Math.min(Math.abs(data.steering) / specs.maxSteer, 1.0) : 0,
        brakeBiasDisplay: (data.gameData.brakeBias || 0) + specs.biasOffset,
      };
    }

    return data;
  }

  /**
   * Handle session info packet
   */
  async handleSessionInfo(info) {
    console.log(`[ACC] Session info received:`, info.track || info.trackName);

    if (!this.currentSession) {
      await this.createSession({
        trackName: info.track || info.trackName || 'Unknown Track',
        sessionType: info.sessionType || 'Practice',
        carModel: info.playerCar || info.carModel || 'Unknown Car',
        driverName: info.playerName || info.driverName || 'Driver',
        weather: {
          airTemp: info.airTemp,
          trackTemp: info.trackTemp,
          conditions: info.weather,
        },
      });
    }
  }

  /**
   * Handle lap completed packet
   */
  async handleLapCompleted(lapData) {
    this.currentLapNumber = lapData.lapNumber || lapData.completedLaps || 0;
    this.lastLapTime = lapData.lapTimeMs || lapData.lastLapTimeMs;

    if (!this.lapRepository || !this.currentSession) return;

    try {
      await this.lapRepository.insert({
        sessionId: this.currentSession.sessionId,
        steamId: this.currentSession.steamId || null,
        lapNumber: this.currentLapNumber,
        lapTimeMs: lapData.lapTimeMs || lapData.lastLapTimeMs,
        sector1Ms: lapData.sector1Ms || lapData.splits?.[0],
        sector2Ms: lapData.sector2Ms || lapData.splits?.[1],
        sector3Ms: lapData.sector3Ms || lapData.splits?.[2],
        isValid: lapData.isValidLap !== false,
        isOutlap: lapData.isOutlap || false,
        isInlap: lapData.isInlap || false,
        trackName: this.currentSession.trackName,
        carModel: this.currentSession.carModel,
        driverName: this.currentSession.driverName,
        fuelUsed: lapData.fuelUsed,
        timestamp: new Date(),
      });

      console.log(`[ACC] 🏁 Lap ${this.currentLapNumber} completed: ${((this.lastLapTime || 0) / 1000).toFixed(3)}s`);
    } catch (error) {
      console.error(`[ACC] Lap insert error:`, error);
    }
  }

  /**
   * Process packet override to handle non-telemetry packets
   */
  async processPacket(packet) {
    const normalized = await this.perfMonitor.measure('normalize', () =>
      this.normalizeToUnified(packet)
    );

    if (!normalized) return;

    const enriched = this.enrichTelemetry(normalized);

    this.applyDNALearning(enriched);

    this.broadcastToClients(enriched);

    this.dbQueue.push(enriched);
  }

  /**
   * Phase 4: Memory Anchoring Context
   */
  getMemoryContext() {
    return {
      processName: this.game === 'ACC' ? 'AC2-Win64-Shipping.exe' : 'ace-win64-shipping.exe', // Placeholder for ACE name
      lineage: 'heritage',
      domain: this.game.toLowerCase(),
      sharedMemoryNames: ['acpmf_physics', 'acpmf_graphics', 'acpmf_static']
    };
  }
}

module.exports = AccAdapter;

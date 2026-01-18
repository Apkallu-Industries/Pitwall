// Telemetry Repository
// Ported to CommonJS

const mongoService = require('../mongoService.cjs');
const { COLLECTIONS } = require('../schema.cjs');

class TelemetryRepository {
  constructor() {
    this.buffer = [];
    this.batchSize = 100;
  }

  async insert(telemetryData) {
    const sample = {
      sessionId: telemetryData.sessionId,
      lapNumber: telemetryData.lapNumber || 0,
      timestamp: telemetryData.timestamp || Date.now(),
      lapDistPct: telemetryData.lapDistPct || 0,
      speed: telemetryData.speed || 0,
      rpm: telemetryData.rpm || 0,
      gear: telemetryData.gear || 0,
      throttle: telemetryData.throttle || 0,
      brake: telemetryData.brake || 0,
      steering: telemetryData.steering || 0,
      clutch: telemetryData.clutch || 0,
      gForceLat: telemetryData.gForceLat || 0,
      gForceLong: telemetryData.gForceLong || 0,
      positionX: telemetryData.positionX || 0,
      positionY: telemetryData.positionY || 0,
      positionZ: telemetryData.positionZ || 0,
      fuelLevel: telemetryData.fuelLevel || 0,
      waterTemp: telemetryData.waterTemp || 0,
      oilTemp: telemetryData.oilTemp || 0,
      tirePressureFL: telemetryData.tirePressureFL || 0,
      tirePressureFR: telemetryData.tirePressureFR || 0,
      tirePressureRL: telemetryData.tirePressureRL || 0,
      tirePressureRR: telemetryData.tirePressureRR || 0,
      tireTempFL: telemetryData.tireTempFL || 0,
      tireTempFR: telemetryData.tireTempFR || 0,
      tireTempRL: telemetryData.tireTempRL || 0,
      tireTempRR: telemetryData.tireTempRR || 0,
      createdAt: new Date(),
    };

    this.buffer.push(sample);

    if (this.buffer.length >= this.batchSize) {
      await this.flush();
    }

    return sample;
  }

  async flush() {
    if (this.buffer.length === 0) {
      return 0;
    }

    const db = mongoService.getDb();
    const telemetry = db.collection(COLLECTIONS.TELEMETRY);

    const batch = [...this.buffer];
    this.buffer = [];

    try {
      const result = await telemetry.insertMany(batch, { ordered: false });
      return result.insertedCount;
    } catch (error) {
      console.error('[TelemetryRepository] Batch insert error:', error.message);
      return 0;
    }
  }

  async get(filters = {}, options = {}) {
    const db = mongoService.getDb();
    const telemetry = db.collection(COLLECTIONS.TELEMETRY);

    const query = {};
    if (filters.sessionId) query.sessionId = filters.sessionId;
    if (filters.lapNumber !== undefined) query.lapNumber = filters.lapNumber;
    if (filters.timestampFrom) query.timestamp = { $gte: filters.timestampFrom };
    if (filters.timestampTo) {
      query.timestamp = { ...query.timestamp, $lte: filters.timestampTo };
    }

    const limit = options.limit || 1000;
    const skip = options.skip || 0;
    const sort = options.sort || { timestamp: 1 };

    return await telemetry
      .find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .toArray();
  }

  async getForLap(sessionId, lapNumber) {
    return await this.get(
      { sessionId, lapNumber },
      { limit: 10000, sort: { timestamp: 1 } }
    );
  }

  async deleteOlderThan(days = 30) {
    const db = mongoService.getDb();
    const telemetry = db.collection(COLLECTIONS.TELEMETRY);

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const result = await telemetry.deleteMany({
      createdAt: { $lt: cutoffDate },
    });

    return result.deletedCount;
  }

  async getStats(sessionId, lapNumber) {
    const db = mongoService.getDb();
    const telemetry = db.collection(COLLECTIONS.TELEMETRY);

    const stats = await telemetry.aggregate([
      { $match: { sessionId, lapNumber } },
      {
        $group: {
          _id: null,
          sampleCount: { $sum: 1 },
          avgSpeed: { $avg: '$speed' },
          maxSpeed: { $max: '$speed' },
          maxGForceLat: { $max: '$gForceLat' },
          maxGForceLong: { $max: '$gForceLong' },
          avgThrottle: { $avg: '$throttle' },
          avgBrake: { $avg: '$brake' },
        },
      },
    ]).toArray();

    return stats[0] || {
      sampleCount: 0,
      avgSpeed: 0,
      maxSpeed: 0,
      maxGForceLat: 0,
      maxGForceLong: 0,
      avgThrottle: 0,
      avgBrake: 0,
    };
  }
}

module.exports = new TelemetryRepository();

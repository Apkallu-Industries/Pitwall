// Lap Repository
// Ported to CommonJS

const mongoService = require('../mongoService.cjs');
const { COLLECTIONS } = require('../schema.cjs');

class LapRepository {
  async insert(lapData) {
    const db = mongoService.getDb();
    const laps = db.collection(COLLECTIONS.LAPS);

    const lap = {
      lapId: lapData.lapId || this.generateLapId(lapData.sessionId, lapData.lapNumber),
      sessionId: lapData.sessionId,
      steamId: lapData.steamId || null,
      lapNumber: lapData.lapNumber,
      lapTimeMs: lapData.lapTimeMs,
      sector1Ms: lapData.sector1Ms || null,
      sector2Ms: lapData.sector2Ms || null,
      sector3Ms: lapData.sector3Ms || null,
      isValid: lapData.isValid !== false,
      isOutlap: lapData.isOutlap || false,
      isInlap: lapData.isInlap || false,
      trackName: lapData.trackName || '',
      carModel: lapData.carModel || '',
      driverName: lapData.driverName || '',
      fuelUsed: lapData.fuelUsed || 0,
      tireCompound: lapData.tireCompound || 'unknown',
      tireWear: lapData.tireWear || {},
      avgSpeed: lapData.avgSpeed || 0,
      maxSpeed: lapData.maxSpeed || 0,
      markers: lapData.markers || {},
      timestamp: lapData.timestamp || new Date(),
      layout: lapData.layout || null,
      createdAt: new Date(),
    };

    try {
      const result = await laps.insertOne(lap);
      return { ...lap, _id: result.insertedId };
    } catch (error) {
      if (error.code === 11000) {
        console.warn(`[LapRepository] Duplicate lap: ${lap.lapId}`);
        return null;
      }
      throw error;
    }
  }

  async getById(lapId) {
    const db = mongoService.getDb();
    const laps = db.collection(COLLECTIONS.LAPS);
    return await laps.findOne({ lapId });
  }

  async list(filters = {}, options = {}) {
    const db = mongoService.getDb();
    const laps = db.collection(COLLECTIONS.LAPS);

    const query = {};
    if (filters.sessionId) query.sessionId = filters.sessionId;
    if (filters.trackName) query.trackName = filters.trackName;
    if (filters.carModel) query.carModel = filters.carModel;
    if (filters.driverName) query.driverName = filters.driverName;
    if (filters.isValid !== undefined) query.isValid = filters.isValid;

    const limit = options.limit || 100;
    const skip = options.skip || 0;
    const sort = options.sort || { lapNumber: 1 };

    return await laps
      .find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .toArray();
  }

  async getBest(trackName, filters = {}, limit = 10) {
    const db = mongoService.getDb();

    const query = {
      trackName,
      isValid: true,
      isOutlap: false,
      isInlap: false,
      lapTimeMs: { $gt: 0 }
    };

    if (filters.carModel) query.carModel = filters.carModel;
    if (filters.driverName) query.driverName = filters.driverName;

    // Search BOTH collections - standard 'laps' AND 'cathedral_laps' (iRacing)
    // iRacing laps are stored in cathedral_laps with source: 'iracing'
    const lapsCollection = db.collection(COLLECTIONS.LAPS);
    const cathedralLapsCollection = db.collection('cathedral_laps');

    // Build cathedral_laps query (slightly different schema)
    const cathedralQuery = {
      trackId: trackName.toLowerCase().replace(/\s+/g, '_'), // cathedral uses trackId format
      lapTimeMs: { $gt: 0 }
    };
    if (filters.carModel) cathedralQuery.carId = filters.carModel;

    // Also try exact trackName match for cathedral_laps
    const cathedralQueryAlt = {
      trackName: trackName,
      lapTimeMs: { $gt: 0 }
    };
    if (filters.carModel) cathedralQueryAlt.carModel = filters.carModel;

    const [standardLaps, cathedralLaps, cathedralLapsAlt] = await Promise.all([
      lapsCollection
        .find(query)
        .sort({ lapTimeMs: 1 })
        .limit(limit)
        .toArray(),
      cathedralLapsCollection
        .find(cathedralQuery)
        .sort({ lapTimeMs: 1 })
        .limit(limit)
        .toArray(),
      cathedralLapsCollection
        .find(cathedralQueryAlt)
        .sort({ lapTimeMs: 1 })
        .limit(limit)
        .toArray()
    ]);

    // Merge and de-duplicate results, sort by lapTimeMs
    const allLaps = [...standardLaps, ...cathedralLaps, ...cathedralLapsAlt];

    // Remove duplicates by lapId (if exists) or by unique compound key
    const seen = new Set();
    const uniqueLaps = allLaps.filter(lap => {
      const key = lap.lapId || `${lap.sessionId}_${lap.lapNumber}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Sort by lap time and limit
    uniqueLaps.sort((a, b) => (a.lapTimeMs || Infinity) - (b.lapTimeMs || Infinity));
    return uniqueLaps.slice(0, limit);
  }

  async compare(lapId1, lapId2) {
    const lap1 = await this.getById(lapId1);
    const lap2 = await this.getById(lapId2);

    if (!lap1 || !lap2) {
      throw new Error('One or both laps not found');
    }

    return {
      lap1,
      lap2,
      delta: {
        total: lap1.lapTimeMs - lap2.lapTimeMs,
        sector1: (lap1.sector1Ms || 0) - (lap2.sector1Ms || 0),
        sector2: (lap1.sector2Ms || 0) - (lap2.sector2Ms || 0),
        sector3: (lap1.sector3Ms || 0) - (lap2.sector3Ms || 0),
      },
    };
  }

  async getSessionStats(sessionId) {
    const db = mongoService.getDb();
    const laps = db.collection(COLLECTIONS.LAPS);

    const stats = await laps.aggregate([
      { $match: { sessionId, isValid: true } },
      {
        $group: {
          _id: null,
          totalLaps: { $sum: 1 },
          bestLapTime: { $min: '$lapTimeMs' },
          avgLapTime: { $avg: '$lapTimeMs' },
          worstLapTime: { $max: '$lapTimeMs' },
        },
      },
    ]).toArray();

    return stats[0] || {
      totalLaps: 0,
      bestLapTime: null,
      avgLapTime: null,
      worstLapTime: null,
    };
  }

  generateLapId(sessionId, lapNumber) {
    return `${sessionId}_lap_${lapNumber}`;
  }
}

module.exports = new LapRepository();

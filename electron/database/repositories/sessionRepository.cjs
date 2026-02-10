// Session Repository
// Data access layer for session operations
// Ported to CommonJS

const mongoService = require('../mongoService.cjs');
const { COLLECTIONS } = require('../schema.cjs');
const { v4: uuidv4 } = require('uuid');

class SessionRepository {
  async create(sessionData) {
    const db = mongoService.getDb();
    const sessions = db.collection(COLLECTIONS.SESSIONS);

    // Generate game-appropriate sessionId if not provided
    const sessionId = sessionData.sessionId || this.generateSessionId(
      sessionData.source || sessionData.game?.toLowerCase(),
      {
        trackName: sessionData.trackName,
        carName: sessionData.carModel || sessionData.carName,
        sessionType: sessionData.sessionType
      }
    );

    const session = {
      sessionId: sessionId,
      trackName: sessionData.trackName || 'Unknown Track',
      game: sessionData.game || 'Unknown',
      source: sessionData.source || sessionData.game?.toLowerCase() || 'unknown',
      steamId: sessionData.steamId || null,
      sessionType: sessionData.sessionType || 'Practice',
      driverName: sessionData.driverName || 'Driver',
      carModel: sessionData.carModel || 'Unknown Car',
      carClass: sessionData.carClass || 'Unknown Class',
      iRacingSessionId: sessionData.iRacingSessionId || null, // iRacing's actual SessionID/SubSessionID
      startTime: sessionData.startTime || new Date(),
      endTime: null,
      totalLaps: 0,
      bestLapTime: null,
      weather: sessionData.weather || {},
      notes: sessionData.notes || '',
      dnaSnapshot: sessionData.dnaSnapshot || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await sessions.insertOne(session);
    return { ...session, _id: result.insertedId };
  }

  async getById(sessionId) {
    const db = mongoService.getDb();
    const sessions = db.collection(COLLECTIONS.SESSIONS);
    return await sessions.findOne({ sessionId });
  }

  async list(filters = {}, options = {}) {
    const db = mongoService.getDb();
    const sessions = db.collection(COLLECTIONS.SESSIONS);

    const query = {};
    if (filters.trackName) query.trackName = filters.trackName;
    if (filters.game) query.game = filters.game;
    if (filters.driverName) query.driverName = filters.driverName;
    if (filters.sessionType) query.sessionType = filters.sessionType;

    const limit = options.limit || 50;
    const skip = options.skip || 0;
    const sort = options.sort || { startTime: -1 };

    return await sessions
      .find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .toArray();
  }

  async update(sessionId, updates) {
    const db = mongoService.getDb();
    const sessions = db.collection(COLLECTIONS.SESSIONS);

    const result = await sessions.updateOne(
      { sessionId },
      { $set: { ...updates, updatedAt: new Date() } }
    );

    return result.modifiedCount > 0;
  }

  async delete(sessionId) {
    const db = mongoService.getDb();
    const sessions = db.collection(COLLECTIONS.SESSIONS);
    const result = await sessions.deleteOne({ sessionId });
    return result.deletedCount > 0;
  }

  async getRecent(limit = 10) {
    return await this.list({}, { limit, sort: { startTime: -1 } });
  }

  async getStats(sessionId) {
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
          totalDistance: { $sum: '$distance' },
        },
      },
    ]).toArray();

    return stats[0] || {
      totalLaps: 0,
      bestLapTime: null,
      avgLapTime: null,
      totalDistance: 0,
    };
  }

  /**
   * Generate a game-appropriate sessionId
   * @param {string} source - The game source (iracing, lmu, acc, etc.)
   * @param {Object} context - Optional context with trackName, carName, sessionType
   */
  generateSessionId(source = 'unknown', context = {}) {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    
    // Map source to prefix for easy monitoring/filtering
    const prefixMap = {
      'iracing': 'ir',
      'lmu': 'lmu',
      'acc': 'acc',
      'pmr': 'pmr',
      'r3e': 'r3e',
      'rennsport': 'rs'
    };
    
    const prefix = prefixMap[source?.toLowerCase()] || 'session';
    
    // For iRacing, include track/car for rich session IDs (matching SessionEngine)
    if (source?.toLowerCase() === 'iracing' && context.trackName && context.carName) {
      const track = context.trackName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const car = context.carName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      const type = (context.sessionType || 'practice').toLowerCase();
      return `ir_${track}_${car}_${type}_${random}`;
    }
    
    return `${prefix}_${timestamp}_${random}`;
  }

  async getDriverDNASnapshots(steamId, limit = 50) {
    const db = mongoService.getDb();
    const sessions = db.collection(COLLECTIONS.SESSIONS);

    const results = await sessions
      .find({ 
        steamId,
        dnaSnapshot: { $exists: true, $ne: null }
      })
      .sort({ startTime: -1 })
      .limit(limit)
      .toArray();

    return results.map(s => s.dnaSnapshot);
  }

  async updateDNASnapshot(sessionId, dnaSnapshot) {
    const db = mongoService.getDb();
    const sessions = db.collection(COLLECTIONS.SESSIONS);

    const result = await sessions.updateOne(
      { sessionId },
      { $set: { dnaSnapshot, updatedAt: new Date() } }
    );

    return result.modifiedCount > 0;
  }
}

module.exports = new SessionRepository();

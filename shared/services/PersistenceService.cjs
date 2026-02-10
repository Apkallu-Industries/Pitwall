// backend/services/PersistenceService.cjs (moved to shared/services)
class PersistenceService {
  constructor() {
    this.connected = false;
    this.db = null;
  }

  async connect(uri) {
    if (this.connected) return { success: true };
    try {
      const { MongoClient } = await import('mongodb');
      const client = new MongoClient(uri);
      await client.connect();
      this.db = client.db('ddre');
      this.connected = true;
      console.log('[PersistenceService] MongoDB Connected.');
      return { success: true };
    } catch (e) {
      console.error('[PersistenceService] Failed to connect to MongoDB:', e.message);
      return { success: false, error: e.message };
    }
  }

  async getCollection(name) {
    if (!this.connected) throw new Error('Not connected');
    return this.db.collection(name);
  }

  /**
   * Generic KV Get
   */
  async get(key) {
    try {
      const col = await this.getCollection('settings');
      const doc = await col.findOne({ key });
      return doc ? doc.value : null;
    } catch (e) {
      console.error(`[PersistenceService] Error getting ${key}:`, e.message);
      return null;
    }
  }

  /**
   * Generic KV Set
   */
  async set(key, value) {
    try {
      const col = await this.getCollection('settings');
      await col.updateOne(
        { key },
        { $set: { key, value, updatedAt: new Date() } },
        { upsert: true }
      );
      return true;
    } catch (e) {
      console.error(`[PersistenceService] Error setting ${key}:`, e.message);
      return false;
    }
  }

  /**
   * Session-to-Score Pipeline: Save session score
   * @param {Object} sessionData - { sessionId, driverId, game, score, laps, track, car, timestamp }
   */
  async saveSessionScore(sessionData) {
    try {
      const col = await this.getCollection('sessions');
      
      // Normalize to Cathedral Schema
      const updateData = {
        ...sessionData,
        source: sessionData.game || sessionData.source, 
        trackName: sessionData.track || sessionData.trackName,
        carName: sessionData.car || sessionData.carName,
        updatedAt: new Date()
      };

      await col.updateOne(
        { sessionId: sessionData.sessionId },
        { $set: updateData },
        { upsert: true }
      );
      console.log(`[PersistenceService] Session score saved to Sovereign: ${updateData.source} - ${updateData.score}`);
      return true;
    } catch (e) {
      console.error('[PersistenceService] Error saving session score:', e.message);
      return false;
    }
  }

  /**
   * Session-to-Score Pipeline: Get highest score per game for a driver
   * @param {string} driverId - Driver ID (Steam ID or iRacing custId)
   * @returns {Object} - { iracing: 420, pmr: 380, acc: 0, ... }
   */
  async getDriverScores(driverId) {
    try {
      const col = await this.getCollection('sessions');
      const pipeline = [
        {
          $match: {
            $or: [
              { driverId: driverId },
              { driverId: { $regex: /^ir_/ } }, // Aggregate all iRacing protocol data
              { driverId: { $regex: /^lmu_/ } }  // Aggregate all LMU protocol data
            ]
          }
        },
        { $sort: { score: -1 } },
        {
          $group: {
            _id: '$game',
            score: { $first: '$score' },
            laps: { $sum: '$laps' },
            sessionCount: { $sum: 1 }
          }
        }
      ];
      const results = await col.aggregate(pipeline).toArray();

      // Convert to object keyed by game
      const scores = {};
      results.forEach(r => {
        scores[r._id] = r.score;
      });

      console.log(`[PersistenceService] Driver scores loaded for ${driverId}:`, scores);
      return scores;
    } catch (e) {
      console.error('[PersistenceService] Error getting driver scores:', e.message);
      return {};
    }
  }

  /**
   * Get driver profile with historical stats
   */
  async getProfile(driverId) {
    try {
      const col = await this.getCollection('driver_profiles');
      return await col.findOne({ driverId });
    } catch (e) {
      console.error('[PersistenceService] Error getting profile:', e.message);
      return null;
    }
  }

  /**
   * Save lap summary
   */
  async asyncBatchUpsert(col, items) {
    if (!items || items.length === 0) return;
    const ops = items.map(item => ({
      insertOne: { document: item }
    }));
    await col.bulkWrite(ops);
  }

  async saveLapSummary(driverId, lapSummary) {
    try {
      const cathedralCol = await this.getCollection('laps');

      // Basic validity check: must have a positive time
      const lapTimeMs = lapSummary.lapTime || lapSummary.lapTimeMs || 0;
      const isValid = (lapSummary.isValid !== false) && (lapTimeMs > 5000); // Minimum 5s for sanity

      // Map SessionEngine lap summary to database schema
      // CATHEDRAL PROTOCOL v1
      const lapDocument = {
        sessionId: lapSummary.sessionId || null,
        driverId: driverId.toString(),
        driverName: lapSummary.driverName || null,
        source: lapSummary.source || 'iracing',
        trackName: lapSummary.trackName || null,
        trackConfig: lapSummary.trackConfig || null,
        trackConfigId: lapSummary.trackConfigId || null,
        carName: lapSummary.carName || null,
        carModel: lapSummary.carName || null, // UI compatibility
        lapNumber: lapSummary.lapNumber || 0,
        lapTimeMs: lapTimeMs,
        sector1Ms: lapSummary.sectors?.[0] || null,
        sector2Ms: lapSummary.sectors?.[1] || null,
        sector3Ms: lapSummary.sectors?.[2] || null,
        isValid: isValid,
        isOutlap: lapSummary.isOutlap || false,
        isInlap: lapSummary.isInlap || false,
        scoreOverall: lapSummary.drivingScore?.overall || 0,
        scoreBraking: lapSummary.drivingScore?.braking || 0,
        scoreRotation: lapSummary.drivingScore?.rotation || 0,
        scoreExit: lapSummary.drivingScore?.exit || 0,
        scoreConsistency: lapSummary.drivingScore?.consistency || 0,
        avgStress: lapSummary.drivingScore?.avgStress || 0,
        avgFocus: lapSummary.drivingScore?.avgFocus || 0,
        peakFlow: lapSummary.drivingScore?.peakFlow || 0,
        incidents: lapSummary.incidents || 0,
        fuelUsed: lapSummary.fuelUsed || 0,
        tyreSet: lapSummary.tyreSet || null,
        ffbHealth: lapSummary.ffbHealth || null,
        corners: Array.isArray(lapSummary.corners) ? lapSummary.corners : [],
        completedAt: lapSummary.timestamp || new Date(),
        createdAt: new Date()
      };

      // Batch save - Sovereign Data Only
      const result = await cathedralCol.insertOne(lapDocument);

      console.log(`[PersistenceService] ✅ Lap ${lapDocument.lapNumber} saved to Sovereign cathedral. Time: ${lapTimeMs}ms`);
      return result.insertedId;

    } catch (e) {
      console.error('[PersistenceService] Error saving lap:', e.message, e.stack);
      return false;
    }
  }

  /**
   * Save full lap telemetry frames (high-resolution)
   */
  async saveLapTelemetry({ driverId, sessionId, lapNumber, source, trackName, carName, frames }) {
    try {
      const col = await this.getCollection('cathedral_lap_frames');
      const doc = {
        sessionId: sessionId || null,
        driverId,
        source: source || 'iracing',
        trackName: trackName || null,
        carName: carName || null,
        lapNumber: lapNumber || 0,
        frames: Array.isArray(frames) ? frames : [],
        createdAt: new Date()
      };
      await col.insertOne(doc);
      return true;
    } catch (e) {
      console.error('[PersistenceService] Error saving lap frames:', e.message, e.stack);
      return false;
    }
  }

  /**
   * Update lap analysis (AI output)
   */
  async updateLapAnalysis({ driverId, sessionId, lapNumber, analysis }) {
    try {
      const col = await this.getCollection('cathedral_laps');
      await col.updateOne(
        { driverId, sessionId, lapNumber },
        { $set: { aiLapAnalysis: analysis, aiLapAnalysisUpdatedAt: new Date() } }
      );
      return true;
    } catch (e) {
      console.error('[PersistenceService] Error updating lap analysis:', e.message, e.stack);
      return false;
    }
  }

  /**
   * Update driver style
   */
  async updateStyle(driverId, styleResult) {
    try {
      const col = await this.getCollection('driver_profiles');
      await col.updateOne(
        { driverId },
        { $set: { style: styleResult, updatedAt: new Date() } },
        { upsert: true }
      );
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Update driver profile stats (cumulative totals)
   * Called after each lap completion to keep running totals updated
   */
  async updateProfileStats(driverId, lapScore) {
    try {
      const col = await this.getCollection('driver_profiles');
      
      // Atomic increment of totalLaps, and rolling average update
      const profile = await col.findOne({ driverId });
      
      const currentTotalLaps = profile?.stats?.totalLaps || 0;
      const currentAvgScore = profile?.stats?.avgOverallScore || 0;
      const currentBestScore = profile?.stats?.bestOverallScore || 0;
      
      const newTotalLaps = currentTotalLaps + 1;
      // Calculate new running average: ((oldAvg * oldCount) + newValue) / newCount
      const newAvgScore = ((currentAvgScore * currentTotalLaps) + lapScore) / newTotalLaps;
      const newBestScore = Math.max(currentBestScore, lapScore);
      
      await col.updateOne(
        { driverId },
        {
          $set: {
            'stats.totalLaps': newTotalLaps,
            'stats.avgOverallScore': Math.round(newAvgScore),
            'stats.bestOverallScore': Math.round(newBestScore),
            updatedAt: new Date()
          }
        },
        { upsert: true }
      );
      
      console.log(`[PersistenceService] 📊 Profile stats updated: ${driverId} - Laps: ${newTotalLaps}, Avg: ${Math.round(newAvgScore)}`);
      return { totalLaps: newTotalLaps, avgOverallScore: Math.round(newAvgScore), bestOverallScore: Math.round(newBestScore) };
    } catch (e) {
      console.error('[PersistenceService] Error updating profile stats:', e.message);
      return null;
    }
  }

  /**
   * Save skill snapshot
   */
  async saveSkillSnapshot(driverId, snapshot) {
    try {
      const col = await this.getCollection('driver_profiles');
      await col.updateOne(
        { driverId },
        { $set: { skillProfile: snapshot, updatedAt: new Date() } },
        { upsert: true }
      );
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * Get best lap for a driver on a specific track/car combo
   */
  async getBestLap(driverId, trackName, carName, trackConfigId = null) {
    try {
      const col = await this.getCollection('cathedral_laps');
      // Prefer config-aware lookup to distinguish e.g. Monza GP from Monza Combined
      const query = { driverId, carName };
      if (trackConfigId) {
        query.trackConfigId = trackConfigId;
      } else {
        query.trackName = trackName;
      }
      const best = await col.findOne(
        query,
        { sort: { lapTimeMs: 1 } }
      );
      return best;
    } catch (e) {
      console.error('[PersistenceService] Error getting best lap:', e.message);
      return null;
    }
  }
}

module.exports = new PersistenceService();

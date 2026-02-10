// electron/ipc/databaseHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const IPC_CHANNELS = require('../ipcChannels.cjs');
const sessionRepository = require('../database/repositories/sessionRepository.cjs');
const lapRepository = require('../database/repositories/lapRepository.cjs');
const telemetryRepository = require('../database/repositories/telemetryRepository.cjs');
const mongoService = require('../database/mongoService.cjs');

/**
 * Register all database-related IPC handlers
 */
function registerDatabaseHandlers() {
  // ============================================================================
  // Session Handlers
  // ============================================================================

  ipcMain.handle(IPC_CHANNELS.SESSION_CREATE, async (_event, sessionData) => {
    try {
      const session = await sessionRepository.create(sessionData);
      return { success: true, data: session };
    } catch (error) {
      console.error('[IPC] Session create error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SESSION_GET, async (_event, sessionId) => {
    try {
      const session = await sessionRepository.getById(sessionId);
      if (!session) {
        return { success: false, error: 'Session not found' };
      }
      return { success: true, data: session };
    } catch (error) {
      console.error('[IPC] Session get error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SESSION_LIST, async (_event, filters) => {
    try {
      const sessions = await sessionRepository.list(filters);
      return { success: true, data: sessions };
    } catch (error) {
      console.error('[IPC] Session list error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SESSION_UPDATE, async (_event, sessionId, updates) => {
    try {
      const success = await sessionRepository.update(sessionId, updates);
      return { success, data: { sessionId, updated: success } };
    } catch (error) {
      console.error('[IPC] Session update error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SESSION_DELETE, async (_event, sessionId) => {
    try {
      const success = await sessionRepository.delete(sessionId);
      return { success, data: { sessionId, deleted: success } };
    } catch (error) {
      console.error('[IPC] Session delete error:', error);
      return { success: false, error: error.message };
    }
  });

  // ============================================================================
  // Lap Handlers
  // ============================================================================

  ipcMain.handle(IPC_CHANNELS.LAP_INSERT, async (_event, lapData) => {
    try {
      const lap = await lapRepository.insert(lapData);
      return { success: true, data: lap };
    } catch (error) {
      console.error('[IPC] Lap insert error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.LAP_GET, async (_event, lapId) => {
    try {
      const lap = await lapRepository.getById(lapId);
      if (!lap) {
        return { success: false, error: 'Lap not found' };
      }
      return { success: true, data: lap };
    } catch (error) {
      console.error('[IPC] Lap get error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.LAP_LIST, async (_event, filters) => {
    try {
      const laps = await lapRepository.list(filters);
      return { success: true, data: laps };
    } catch (error) {
      console.error('[IPC] Lap list error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.LAP_GET_BEST, async (_event, trackName, filters, limit) => {
    try {
      const laps = await lapRepository.getBest(trackName, filters, limit);
      return { success: true, data: laps };
    } catch (error) {
      console.error('[IPC] Lap getBest error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.LAP_COMPARE, async (_event, lapId1, lapId2) => {
    try {
      const comparison = await lapRepository.compare(lapId1, lapId2);
      return { success: true, data: comparison };
    } catch (error) {
      console.error('[IPC] Lap compare error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle('lap:getLastSectors', async (_event, gameId) => {
    try {
      let sectors = [];

      if (gameId === 'iracing') {
        // iRacing laps are stored in cathedral_laps collection
        const db = mongoService.getDb();
        const cathedralLaps = db.collection('cathedral_laps');
        const laps = await cathedralLaps
          .find({ source: 'iracing' })
          .sort({ completedAt: -1 })
          .limit(1)
          .toArray();

        if (laps.length > 0) {
          const lap = laps[0];
          sectors = [
            lap.sector1Ms,
            lap.sector2Ms,
            lap.sector3Ms
          ].filter(s => s !== null && s !== undefined);
        }
      } else {
        // Other games use the laps collection
        const laps = await lapRepository.list({ game: gameId }, { limit: 1, sort: { createdAt: -1 } });
        if (laps.length > 0) {
          sectors = laps[0].sectors || [];
        }
      }

      return { success: true, data: sectors };
    } catch (error) {
      console.error('[IPC] Lap getLastSectors error:', error);
      return { success: false, error: error.message };
    }
  });

  // ============================================================================
  // Telemetry Handlers
  // ============================================================================

  ipcMain.handle(IPC_CHANNELS.TELEMETRY_INSERT, async (_event, telemetryData) => {
    try {
      const sample = await telemetryRepository.insert(telemetryData);
      return { success: true, data: sample };
    } catch (error) {
      console.error('[IPC] Telemetry insert error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.TELEMETRY_GET, async (_event, filters) => {
    try {
      const samples = await telemetryRepository.get(filters);
      return { success: true, data: samples };
    } catch (error) {
      console.error('[IPC] Telemetry get error:', error);
      return { success: false, error: error.message };
    }
  });

  // ============================================================================
  // Generic Database Handlers
  // ============================================================================

  ipcMain.handle(IPC_CHANNELS.DB_QUERY, async (_event, collection, query) => {
    try {
      const db = mongoService.getDb();
      const results = await db.collection(collection).find(query).toArray();
      return { success: true, data: results };
    } catch (error) {
      console.error('[IPC] DB query error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DB_INSERT, async (_event, collection, data) => {
    try {
      const db = mongoService.getDb();
      const result = await db.collection(collection).insertOne(data);
      return { success: true, data: { insertedId: result.insertedId } };
    } catch (error) {
      console.error('[IPC] DB insert error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DB_UPDATE, async (_event, collection, query, update) => {
    try {
      const db = mongoService.getDb();
      const result = await db.collection(collection).updateMany(query, { $set: update });
      return { success: true, data: { modifiedCount: result.modifiedCount } };
    } catch (error) {
      console.error('[IPC] DB update error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DB_DELETE, async (_event, collection, query) => {
    try {
      const db = mongoService.getDb();
      const result = await db.collection(collection).deleteMany(query);
      return { success: true, data: { deletedCount: result.deletedCount } };
    } catch (error) {
      console.error('[IPC] DB delete error:', error);
      return { success: false, error: error.message };
    }
  });

  // ============================================================================
  // Global Switchboard Stats - Aggregated Cross-Sim Metrics
  // ============================================================================

  ipcMain.handle('stats:getSwitchboardStats', async (_event, steamId) => {
    try {
      const db = mongoService.getDb();
      const lapsCollection = db.collection('laps');
      const sessionsCollection = db.collection('sessions');
      
      // Build match query - optional steam filter
      const matchQuery = steamId ? { steamId: steamId.toString() } : {};
      
      // 1. TOTAL LAPS - All valid laps across all sims
      const totalLapsResult = await lapsCollection.aggregate([
        { $match: { ...matchQuery, isValid: true } },
        { $group: { _id: null, totalLaps: { $sum: 1 } } }
      ]).toArray();
      const totalLaps = totalLapsResult[0]?.totalLaps || 0;
      
      // 2. DRIVE TIME - Sum of lap times (only valid laps count as clean driving)
      const driveTimeResult = await lapsCollection.aggregate([
        { $match: { ...matchQuery, isValid: true, lapTimeMs: { $gt: 5000 } } },
        { $group: { _id: null, totalDriveTimeMs: { $sum: '$lapTimeMs' } } }
      ]).toArray();
      const totalDriveTimeMs = driveTimeResult[0]?.totalDriveTimeMs || 0;
      
      // Format drive time as "XH YM"
      const hours = Math.floor(totalDriveTimeMs / (1000 * 60 * 60));
      const minutes = Math.floor((totalDriveTimeMs % (1000 * 60 * 60)) / (1000 * 60));
      const driveTime = `${hours}H ${minutes}M`;
      
      // 3. STREAK - Consecutive days with sessions
      // Get distinct dates from sessions, sorted descending
      const distinctDatesResult = await sessionsCollection.aggregate([
        { $match: matchQuery },
        { 
          $group: { 
            _id: { 
              $dateToString: { format: '%Y-%m-%d', date: '$startTime' } 
            } 
          } 
        },
        { $sort: { _id: -1 } }
      ]).toArray();
      
      let streak = 0;
      if (distinctDatesResult.length > 0) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        // Check if the most recent session was today or yesterday (allow 1 day grace)
        const lastSessionDate = new Date(distinctDatesResult[0]._id);
        const daysSinceLastSession = Math.floor((today - lastSessionDate) / (1000 * 60 * 60 * 24));
        
        if (daysSinceLastSession <= 1) {
          streak = 1;
          let expectedDate = new Date(lastSessionDate);
          
          // Walk backwards through dates counting consecutive days
          for (let i = 1; i < distinctDatesResult.length; i++) {
            expectedDate.setDate(expectedDate.getDate() - 1);
            const expectedDateStr = expectedDate.toISOString().split('T')[0];
            
            if (distinctDatesResult[i]._id === expectedDateStr) {
              streak++;
            } else {
              break; // Streak broken
            }
          }
        }
      }
      
      // 4. ACTIVE SIMS - Count of distinct games with sessions
      const activeSimsResult = await sessionsCollection.aggregate([
        { $match: matchQuery },
        { $group: { _id: '$game' } }
      ]).toArray();
      const activeSims = activeSimsResult.length;
      
      // 5. PER-GAME BREAKDOWN - Laps and time per game (join laps with their session's game)
      const perGameResult = await lapsCollection.aggregate([
        { $match: { ...matchQuery, isValid: true } },
        {
          $lookup: {
            from: 'sessions',
            localField: 'sessionId',
            foreignField: 'sessionId',
            as: 'session'
          }
        },
        { $unwind: { path: '$session', preserveNullAndEmptyArrays: true } },
        { 
          $group: { 
            _id: '$session.game', 
            laps: { $sum: 1 },
            driveTimeMs: { $sum: '$lapTimeMs' }
          } 
        }
      ]).toArray();
      
      const perSimStats = {};
      perGameResult.forEach(r => {
        if (r._id) {
          perSimStats[r._id] = {
            laps: r.laps,
            driveTimeMs: r.driveTimeMs
          };
        }
      });
      
      console.log(`[IPC] Switchboard stats for steamId ${steamId}: ${totalLaps} laps, ${driveTime} drive time, ${streak} day streak, ${activeSims} sims`);
      
      return { 
        success: true, 
        data: {
          streak,
          driveTime,
          driveTimeMs: totalDriveTimeMs,
          totalLaps,
          activeSims,
          perSimStats
        } 
      };
    } catch (error) {
      console.error('[IPC] Get switchboard stats error:', error);
      return { 
        success: false, 
        error: error.message, 
        data: { streak: 0, driveTime: '0H 0M', totalLaps: 0, activeSims: 0 } 
      };
    }
  });

  // ============================================================================
  // Score Handlers (Session-to-Score Pipeline)
  // ============================================================================

  ipcMain.handle('scores:getPerGame', async (_event, steamId) => {
    try {
      const db = mongoService.getDb();
      
      // Aggregate from laps collection by source (game)
      // This gives us actual DNA scores from completed laps
      const pipeline = [
        // Group by source to get stats per game
        {
          $group: {
            _id: '$source',
            avgScore: { $avg: '$scoreOverall' },
            bestScore: { $max: '$scoreOverall' },
            totalLaps: { $sum: 1 },
            totalDriveTime: { $sum: '$lapTimeMs' },
            sessionCount: { $addToSet: '$sessionId' }
          }
        },
        {
          $project: {
            _id: 1,
            avgScore: 1,
            bestScore: 1,
            totalLaps: 1,
            totalDriveTime: 1,
            sessionCount: { $size: '$sessionCount' }
          }
        }
      ];
      const results = await db.collection('laps').aggregate(pipeline).toArray();

      // Map source to game ID for UI compatibility
      const sourceToGameId = {
        'iracing': 'iracing',
        'lmu': 'lmu',
        'acc': 'acc',
        'acevo': 'acevo',
        'pmr': 'pmr',
        'rennsport': 'rennsport',
        'beamng': 'beamng',
        'rfactor2': 'rfactor2'
      };

      // Convert to object keyed by gameId with all stats
      const scores = {};
      results.forEach(r => {
        if (r._id) {
          const gameId = sourceToGameId[r._id?.toLowerCase()] || r._id?.toLowerCase();
          scores[gameId] = {
            score: Math.round(r.avgScore || 0), // Average DNA score
            bestScore: Math.round(r.bestScore || 0),
            totalLaps: r.totalLaps || 0,
            sessionCount: r.sessionCount || 0,
            totalDriveTime: r.totalDriveTime || 0
          };
        }
      });

      console.log(`[IPC] Per-game scores from laps:`, scores);
      return { success: true, data: scores };
    } catch (error) {
      console.error('[IPC] Get driver scores error:', error);
      return { success: false, error: error.message, data: {} };
    }
  });

  console.log('[IPC] Database handlers registered');
}

module.exports = { registerDatabaseHandlers };

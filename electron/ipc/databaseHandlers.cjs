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

  console.log('[IPC] Database handlers registered');
}

module.exports = { registerDatabaseHandlers };

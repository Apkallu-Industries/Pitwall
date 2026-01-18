// electron/ipc/dnaHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const sessionRepository = require('../database/repositories/sessionRepository.cjs');

const IPC_CHANNELS = {
  DNA_GET_SNAPSHOTS: 'dna:getSnapshots',
  DNA_UPDATE_SNAPSHOT: 'dna:updateSnapshot',
  DNA_GET_AGGREGATED: 'dna:getAggregated'
};

function registerDNAHandlers() {
  ipcMain.handle(IPC_CHANNELS.DNA_GET_SNAPSHOTS, async (_event, steamId, limit) => {
    try {
      const snapshots = await sessionRepository.getDriverDNASnapshots(steamId, limit);
      return { success: true, data: snapshots };
    } catch (error) {
      console.error('[IPC] Get DNA snapshots error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DNA_UPDATE_SNAPSHOT, async (_event, sessionId, dnaSnapshot) => {
    try {
      const result = await sessionRepository.updateDNASnapshot(sessionId, dnaSnapshot);
      return { success: result };
    } catch (error) {
      console.error('[IPC] Update DNA snapshot error:', error);
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] DNA handlers registered');
}

module.exports = { registerDNAHandlers };

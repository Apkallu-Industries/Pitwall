// electron/ipc/replaySyncHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const IPC_CHANNELS = require('../ipcChannels.cjs');
const replaySyncRepository = require('../database/repositories/replaySyncRepository.cjs');

function registerReplaySyncHandlers() {
  ipcMain.handle(IPC_CHANNELS.REPLAY_SYNC_CREATE, async (_event, payload) => {
    try {
      const created = await replaySyncRepository.create(payload);
      return { success: true, data: created };
    } catch (error) {
      console.error('[IPC] ReplaySync create error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.REPLAY_SYNC_LIST, async (_event, options = {}) => {
    try {
      const items = await replaySyncRepository.list(options);
      return { success: true, data: items };
    } catch (error) {
      console.error('[IPC] ReplaySync list error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.REPLAY_SYNC_GET, async (_event, id) => {
    try {
      const item = await replaySyncRepository.get(id);
      if (!item) return { success: false, error: 'Not found' };
      return { success: true, data: item };
    } catch (error) {
      console.error('[IPC] ReplaySync get error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.REPLAY_SYNC_UPDATE, async (_event, id, updates) => {
    try {
      const updated = await replaySyncRepository.update(id, updates);
      if (!updated) return { success: false, error: 'Not found' };
      return { success: true, data: updated };
    } catch (error) {
      console.error('[IPC] ReplaySync update error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.REPLAY_SYNC_DELETE, async (_event, id) => {
    try {
      const deleted = await replaySyncRepository.delete(id);
      return { success: deleted, data: { deleted } };
    } catch (error) {
      console.error('[IPC] ReplaySync delete error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.REPLAY_SYNC_DUPLICATE, async (_event, id, options = {}) => {
    try {
      const dup = await replaySyncRepository.duplicate(id, options);
      if (!dup) return { success: false, error: 'Not found' };
      return { success: true, data: dup };
    } catch (error) {
      console.error('[IPC] ReplaySync duplicate error:', error);
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] Replay sync handlers registered');
}

module.exports = { registerReplaySyncHandlers };

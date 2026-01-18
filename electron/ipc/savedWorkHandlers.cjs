// electron/ipc/savedWorkHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const IPC_CHANNELS = require('../ipcChannels.cjs');
const savedWorkRepository = require('../database/repositories/savedWorkRepository.cjs');

function registerSavedWorkHandlers() {
  ipcMain.handle(IPC_CHANNELS.SAVED_WORK_CREATE, async (_event, payload) => {
    try {
      const stamped = {
        ...payload,
        provenance: {
          version: payload?.provenance?.version ?? 1,
          source: payload?.provenance?.source ?? 'ddre-app',
          schema: payload?.provenance?.schema ?? 'saved-work.v1',
          lastEditor: payload?.provenance?.lastEditor ?? 'local-user',
        },
      };
      const result = await savedWorkRepository.create(stamped);
      return { success: true, data: result };
    } catch (error) {
      console.error('[IPC] SavedWork create error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SAVED_WORK_LIST, async (_event, options = {}) => {
    try {
      const items = await savedWorkRepository.list(options);
      return { success: true, data: items };
    } catch (error) {
      console.error('[IPC] SavedWork list error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SAVED_WORK_GET, async (_event, id) => {
    try {
      const item = await savedWorkRepository.get(id);
      if (!item) return { success: false, error: 'Not found' };
      return { success: true, data: item };
    } catch (error) {
      console.error('[IPC] SavedWork get error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SAVED_WORK_UPDATE, async (_event, id, updates) => {
    try {
      const merged = await savedWorkRepository.update(id, updates);
      if (!merged) return { success: false, error: 'Not found' };
      return { success: true, data: merged };
    } catch (error) {
      console.error('[IPC] SavedWork update error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SAVED_WORK_DELETE, async (_event, id) => {
    try {
      const deleted = await savedWorkRepository.delete(id);
      return { success: deleted, data: { deleted } };
    } catch (error) {
      console.error('[IPC] SavedWork delete error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.SAVED_WORK_DUPLICATE, async (_event, id, options = {}) => {
    try {
      const dup = await savedWorkRepository.duplicate(id, options);
      if (!dup) return { success: false, error: 'Not found' };
      return { success: true, data: dup };
    } catch (error) {
      console.error('[IPC] SavedWork duplicate error:', error);
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] Saved work handlers registered');
}

module.exports = { registerSavedWorkHandlers };

// electron/ipc/legacyAdapterHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const { getLegacyAdapterProxyManager } = require('../legacy/LegacyAdapterProxyManager.cjs');

function registerLegacyAdapterHandlers() {
  const manager = getLegacyAdapterProxyManager();

  ipcMain.handle('legacyAdapter:list', async () => manager.list());

  ipcMain.handle('legacyAdapter:start', async (_event, id) => {
    try {
      return await manager.start(id);
    } catch (err) {
      return { error: err?.message || String(err) };
    }
  });

  ipcMain.handle('legacyAdapter:stop', async (_event, id) => {
    try {
      return await manager.stop(id);
    } catch (err) {
      return { error: err?.message || String(err) };
    }
  });

  ipcMain.handle('legacyAdapter:status', async (_event, id) => {
    try {
      return await manager.status(id);
    } catch (err) {
      return { error: err?.message || String(err) };
    }
  });

  ipcMain.handle('legacyAdapter:statsAll', async () => {
    try {
      return await manager.statsAll();
    } catch (err) {
      return { error: err?.message || String(err) };
    }
  });

  ipcMain.handle('legacyAdapter:stopAll', async () => manager.stopAll());

  console.log('[IPC] Legacy adapter handlers registered');
}

module.exports = { registerLegacyAdapterHandlers };

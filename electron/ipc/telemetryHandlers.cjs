// electron/ipc/telemetryHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const { getAdapterManager } = require('../adapters/AdapterManager.cjs');
const IPC_CHANNELS = require('../ipcChannels.cjs');

/**
 * Register all telemetry adapter IPC handlers
 */
function registerTelemetryHandlers() {
  const manager = getAdapterManager();

  // Start adapter
  ipcMain.handle('adapter:start', async (_event, game) => {
    try {
      await manager.startAdapter(game);
      return { success: true, game };
    } catch (error) {
      console.error(`[IPC] adapter:start error:`, error);
      return { success: false, error: error.message };
    }
  });

  // Stop adapter
  ipcMain.handle('adapter:stop', async (_event, game) => {
    try {
      await manager.stopAdapter(game);
      return { success: true, game };
    } catch (error) {
      console.error(`[IPC] adapter:stop error:`, error);
      return { success: false, error: error.message };
    }
  });

  // Get adapter status
  ipcMain.handle('adapter:status', async (_event, game) => {
    try {
      const adapter = manager.getAdapter(game);
      if (!adapter) {
        return { success: false, error: `Adapter ${game} not found` };
      }
      const stats = adapter.getStats();
      return { success: true, data: stats };
    } catch (error) {
      console.error(`[IPC] adapter:status error:`, error);
      return { success: false, error: error.message };
    }
  });

  // Get all adapter stats
  ipcMain.handle('adapter:stats:all', async () => {
    try {
      const stats = manager.getAllStats();
      return { success: true, data: stats };
    } catch (error) {
      console.error(`[IPC] adapter:stats:all error:`, error);
      return { success: false, error: error.message };
    }
  });

  // List registered adapters
  ipcMain.handle('adapter:list', async () => {
    try {
      const adapters = manager.getRegisteredAdapters();
      return { success: true, data: adapters };
    } catch (error) {
      console.error(`[IPC] adapter:list error:`, error);
      return { success: false, error: error.message };
    }
  });

  // Start all adapters
  ipcMain.handle('adapter:start:all', async () => {
    try {
      await manager.startAll();
      return { success: true };
    } catch (error) {
      console.error(`[IPC] adapter:start:all error:`, error);
      return { success: false, error: error.message };
    }
  });

  // Stop all adapters
  ipcMain.handle('adapter:stop:all', async () => {
    try {
      await manager.stopAll();
      return { success: true };
    } catch (error) {
      console.error(`[IPC] adapter:stop:all error:`, error);
      return { success: false, error: error.message };
    }
  });

  // --- DASHBOARD CONFIG HANDLERS ---
  
  ipcMain.handle(IPC_CHANNELS.DASHBOARD_LIST, async () => {
    try {
      const dashboards = await manager.dashboardRepository?.list() || [];
      return { success: true, data: dashboards };
    } catch (error) {
      console.error(`[IPC] ${IPC_CHANNELS.DASHBOARD_LIST} error:`, error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DASHBOARD_GET, async (_event, id) => {
    try {
      const dashboard = await manager.dashboardRepository?.getById(id);
      return { success: true, data: dashboard };
    } catch (error) {
      console.error(`[IPC] ${IPC_CHANNELS.DASHBOARD_GET} error:`, error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DASHBOARD_UPSERT, async (_event, data) => {
    try {
      const dashboard = await manager.dashboardRepository?.upsert(data);
      return { success: true, data: dashboard };
    } catch (error) {
      console.error(`[IPC] ${IPC_CHANNELS.DASHBOARD_UPSERT} error:`, error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.DASHBOARD_DELETE, async (_event, id) => {
    try {
      const ok = await manager.dashboardRepository?.delete(id);
      return { success: true, data: ok };
    } catch (error) {
      console.error(`[IPC] ${IPC_CHANNELS.DASHBOARD_DELETE} error:`, error);
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] Telemetry adapter handlers registered');
}

module.exports = { registerTelemetryHandlers };

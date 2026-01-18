// electron/ipc/hardwareHandlers.cjs
const { ipcMain } = require('electron');

function registerHardwareHandlers() {
  // --- Pit Crew System: Hardware Detection ---
  let lastSnapshotTime = 0;
  const SNAPSHOT_COOLDOWN = 10000; // 10 seconds

  ipcMain.handle('system:getHardwareProfile', async () => {
    try {
      const HardwareTier = require('../../shared/services/HardwareTier.cjs');
      const profile = await HardwareTier.getHardwareProfile();

      const now = Date.now();
      if (now - lastSnapshotTime > SNAPSHOT_COOLDOWN) {
        lastSnapshotTime = now;
        const SnapshotStore = require('../../backend/services/DeviceSnapshotStore.cjs');
        SnapshotStore.captureSnapshot('local_driver', profile).catch(e => 
          console.error('[HardwareHandlers] Snapshot background error:', e)
        );
      }

      return profile;
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Hardware detection failed:', err);
      return { tier: 'Unknown', info: { ram: { total: 0 } } };
    }
  });

  ipcMain.handle('system:getRigHistory', async () => {
    try {
      const SnapshotStore = require('../../backend/services/DeviceSnapshotStore.cjs');
      return await SnapshotStore.getHistory('local_driver');
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to get rig history:', err);
      return [];
    }
  });

  ipcMain.handle('system:getRigAchievements', async () => {
    try {
      const SnapshotStore = require('../../backend/services/DeviceSnapshotStore.cjs');
      return await SnapshotStore.getAchievements('local_driver');
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to get rig achievements:', err);
      return [];
    }
  });

  ipcMain.handle('system:getLiveMetrics', async () => {
    try {
      const { getLiveMetrics } = require('../../backend/services/SystemInfo.cjs');
      return await getLiveMetrics();
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to get live metrics:', err);
      return null;
    }
  });

  ipcMain.handle('pitcrew:getAvailableLocalModels', async () => {
    try {
      const { getAvailableLocalModels } = require('../../backend/services/ai-local-advisor.cjs');
      return await getAvailableLocalModels();
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to get local models:', err);
      return [];
    }
  });

  ipcMain.handle('pitcrew:getActiveModelId', async () => {
    try {
      const { getActiveModelId } = require('../../backend/services/ai-local-advisor.cjs');
      return await getActiveModelId();
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to get active model ID:', err);
      return null;
    }
  });

  ipcMain.handle('pitcrew:getRoster', async () => {
    try {
      const Orchestrator = require('../../backend/services/PitCrewOrchestrator.cjs');
      return Orchestrator.getRoster();
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to get pitcrew roster:', err);
      return null;
    }
  });

  ipcMain.handle('pitcrew:setRoster', async (_, roster) => {
    try {
      const Orchestrator = require('../../backend/services/PitCrewOrchestrator.cjs');
      return await Orchestrator.setRoster(roster);
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to set pitcrew roster:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('pitcrew:getRecommendedConfig', async () => {
    try {
      const { getRecommendedConfig } = require('../../backend/services/PitCrewRouter.cjs');
      return await getRecommendedConfig();
    } catch (err) {
      console.error('[HardwareHandlers] ❌ Failed to get recommended config:', err);
      return null;
    }
  });

  // --- Dual-Intake Moza Controls ---
  ipcMain.handle('hardware:start', async () => {
    try {
      const router = require('../../backend/router.cjs');
      return await router.startHardwareTelemetry();
    } catch (err) {
      console.error('[HardwareHandlers] ❌ hardware:start failed:', err);
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('hardware:stop', async () => {
    try {
      const router = require('../../backend/router.cjs');
      return await router.stopHardwareTelemetry();
    } catch (err) {
      console.error('[HardwareHandlers] ❌ hardware:stop failed:', err);
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('hardware:getOverlay', async () => {
    try {
      const router = require('../../backend/router.cjs');
      return router.getHardwareOverlay();
    } catch (err) {
      return null;
    }
  });

  console.log('[IPC] Hardware & Pit Crew handlers registered');
}

module.exports = { registerHardwareHandlers };

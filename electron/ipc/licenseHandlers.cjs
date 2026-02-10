// electron/ipc/licenseHandlers.js
// Ported to CommonJS

const { ipcMain } = require('electron');
const IPC_CHANNELS = require('../ipcChannels.cjs');
const licenseService = require('../services/licenseService.cjs');

function registerLicenseHandlers() {
  ipcMain.handle(IPC_CHANNELS.LICENSE_VERIFY, async () => {
    try {
      const result = licenseService.verifyLicense();
      return { success: true, ...result };
    } catch (error) {
      console.error('[IPC] License verify error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.LICENSE_SAVE, async (_event, licenseKey) => {
    try {
      const result = licenseService.activate(licenseKey);
      return result;
    } catch (error) {
      console.error('[IPC] License save error:', error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle(IPC_CHANNELS.LICENSE_STEAM_AUTH, async (_event, steamId) => {
    try {
      const result = licenseService.activateWithSteam(steamId);
      return result;
    } catch (error) {
      console.error('[IPC] License Steam auth error:', error);
      return { success: false, error: error.message };
    }
  });

  console.log('[IPC] License handlers registered');
}

module.exports = { registerLicenseHandlers };

// electron/ipc/diagnosticHandlers.js
const { ipcMain } = require('electron');
const diagnosticService = require('../services/DiagnosticService.cjs');

function registerDiagnosticHandlers() {
  ipcMain.handle('diagnostics:runAudit', async () => {
    try {
      return await diagnosticService.performAudit();
    } catch (error) {
      console.error('[IPC] diagnostics:runAudit failed:', error);
      return { 
        success: false, 
        error: error.message,
        complianceStatus: 'Insecure' 
      };
    }
  });

  console.log('[IPC] ✅ Diagnostic handlers registered');
}

module.exports = { registerDiagnosticHandlers };

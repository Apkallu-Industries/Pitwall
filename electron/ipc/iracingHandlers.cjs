// electron/ipc/iracingHandlers.js
// IPC handlers for iRacing authentication and session context

const { ipcMain, BrowserWindow, webContents } = require('electron');
const IPC_CHANNELS = require('../ipcChannels.cjs');
const iracingManager = require('../iracing/IRacingManager.cjs');
const { notifyBackendOfDriverContext } = require('../main.cjs');

// Late-load to avoid circular dependencies
let sessionEngine = null;
function getSessionEngine() {
  if (!sessionEngine) {
    try {
      sessionEngine = require('../../shared/services/SessionEngine.cjs');
    } catch (e) {
      console.warn('[IRacingHandlers] SessionEngine not available:', e.message);
    }
  }
  return sessionEngine;
}

// Broadcast to all renderer windows
function broadcastToRenderers(channel, data) {
  webContents.getAllWebContents().forEach((wc) => {
    if (!wc.isDestroyed()) {
      wc.send(channel, data);
    }
  });
}

function registerIRacingHandlers() {
  // Legacy login with email/password
  ipcMain.handle(IPC_CHANNELS.IRACING_LOGIN_LEGACY, async (_event, { email, password }) => {
    try {
      const result = await iracingManager.loginLegacy(email, password);
      if (result.success) {
        notifyBackendOfDriverContext();
      }
      return result;
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  // Authentication Handler (Hybrid: OAuth or Magic Cookie)
  ipcMain.handle(IPC_CHANNELS.IRACING_LOGIN_OAUTH, async () => {
    // 1. Attempt Initialize OAuth (checks for valid Client ID)
    const authResult = iracingManager.startOAuthLogin();

    if (authResult.success) {
      console.log('[IRacing] Client ID configured. Starting Official OAuth Flow...');
      return new Promise((resolve) => {
        const loginWindow = new BrowserWindow({
          width: 600,
          height: 800,
          show: true,
          title: 'iRacing Authentication',
          autoHideMenuBar: true,
          backgroundColor: '#1f1f1f',
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
          }
        });

        loginWindow.loadURL(authResult.authUrl);

        const checkInterval = setInterval(() => {
          if (iracingManager.isLoggedIn()) {
            clearInterval(checkInterval);
            if (!loginWindow.isDestroyed()) loginWindow.close();
            resolve({ success: true, user: iracingManager.getProfile() });
            notifyBackendOfDriverContext();
          }
        }, 1000);

        loginWindow.on('closed', () => {
          clearInterval(checkInterval);
          if (!iracingManager.isLoggedIn()) {
            resolve({ success: false, error: 'Authentication window closed without success.' });
          }
        });
      });
    } else {
      // 2. Fallback to Magic Browser Login (No Client ID required)
      console.log('[IRacing] No Client ID configured. Using Magic Browser Login.');
      return await iracingManager.startBrowserLogin();
    }
  });

  // Get current profile
  ipcMain.handle(IPC_CHANNELS.IRACING_GET_PROFILE, async () => {
    const profile = iracingManager.getProfile();
    return {
      success: !!profile,
      user: profile,
      isLoggedIn: iracingManager.isLoggedIn()
    };
  });

  // Logout
  ipcMain.handle(IPC_CHANNELS.IRACING_LOGOUT, async () => {
    iracingManager.logout();
    return { success: true };
  });

  // Get current configuration (Client ID)
  ipcMain.handle(IPC_CHANNELS.IRACING_GET_CONFIG, async () => {
    return {
      success: true,
      config: {
        clientId: iracingManager.config.clientId,
        lapFilesPath: iracingManager.config.lapFilesPath || ''
      }
    };
  });

  // Configure OAuth client
  ipcMain.handle(IPC_CHANNELS.IRACING_CONFIGURE, async (_event, config) => {
    iracingManager.configure(config);

    // Persist to global.json for sovereignty
    try {
      const fs = require('fs');
      const path = require('path');
      const configPath = path.join(process.cwd(), 'configs', 'global.json');

      let globalConfig = {};
      if (fs.existsSync(configPath)) {
        globalConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      }

      if (!globalConfig.auth) globalConfig.auth = {};
      if (!globalConfig.iracing) globalConfig.iracing = {};
      
      globalConfig.auth.iracingClientId = config.clientId;
      if (config.lapFilesPath !== undefined) {
        globalConfig.iracing.lapFilesPath = config.lapFilesPath;
      }

      fs.writeFileSync(configPath, JSON.stringify(globalConfig, null, 2));
      console.log('[IRacingHandlers] ⚙️ iRacing configuration persisted to global.json');
    } catch (err) {
      console.warn('[IRacingHandlers] Failed to persist config:', err.message);
    }

    return { success: true };
  });

  ipcMain.handle('iracing:getCareerStats', async () => {
    return await iracingManager.fetchCareerStats();
  });

  ipcMain.handle('iracing:getMemberSummary', async () => {
    return await iracingManager.fetchMemberSummary();
  });

  // ==========================================
  // SESSION ENGINE IPC HANDLERS
  // ==========================================

  // NOTE: iracing:getContext is now handled by the universal SUPPORTED_SIMS loop in main.cjs
  // This prevents duplicate handler registration errors
  /*
  // Get full session context (synchronous snapshot)
  ipcMain.handle('iracing:getContext', async () => {
    // Phase 13: Attempt to get context from backend if available (Unified Cathedral Context)
    const { getBackendProcess } = require('../main.cjs');
    const backend = getBackendProcess ? getBackendProcess() : null;
    
    if (backend) {
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          backend.off('message', handler);
          // Fallback to local engine if backend times out
          const engine = getSessionEngine();
          resolve({ success: !!engine, context: engine?.getContext() });
        }, 2000);

        const handler = (msg) => {
          if (msg.type === 'session:getContext:response') {
            clearTimeout(timeout);
            backend.off('message', handler);
            resolve({ success: true, context: msg.data });
          }
        };

        backend.on('message', handler);
        backend.postMessage({ type: 'session:getContext' });
      });
    }

    const engine = getSessionEngine();
    if (!engine) {
      return { success: false, error: 'SessionEngine not available' };
    }
    return { success: true, context: engine.getContext() };
  });
  */

  // Set coaching mode (disabled - duplicate handler)
  // ipcMain.handle('iracing:setCoachingMode', async (_event, mode) => {
  //   const engine = getSessionEngine();
  //   if (!engine) {
  //     return { success: false, error: 'SessionEngine not available' };
  //   }
  //   engine.setCoachingMode(mode);
  //   return { success: true, mode };
  // });

  // Forward SessionEngine events to renderers
  setTimeout(() => {
    const engine = getSessionEngine();
    if (engine) {
      // Forward throttled telemetry frames to UI (30Hz)
      engine.on('telemetry:frame', (frame) => {
        broadcastToRenderers('iracing:telemetryFrame', frame);
      });

      // Forward session context snapshots (5Hz)
      engine.on('session:context', (context) => {
        broadcastToRenderers('iracing:sessionContext', context);
      });

      // Forward lap completion events
      engine.on('lap:complete', (lapSummary) => {
        broadcastToRenderers('iracing:lapComplete', lapSummary);
      });

      // Forward analysis updates
      engine.on('analysis:updated', (update) => {
        broadcastToRenderers('iracing:analysisUpdated', update);
      });

      console.log('[IPC] SessionEngine event forwarding initialized');
    }
  }, 1000); // Delay to ensure SessionEngine is loaded

  console.log('[IPC] iRacing handlers registered');
}

module.exports = { registerIRacingHandlers };

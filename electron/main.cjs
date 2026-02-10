const fs = require('fs');
// 🛡️ Global map for per‑sim status (used by Launcher UI)
const SIM_STATUS = {};

const path = require('path');

// 🏁 ABSOLUTE EARLIEST STARTUP TRACE
// We try to find the actual directory of the .exe (especially for Portable apps)
const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
const currentExeDir = portableDir || path.dirname(process.execPath);

try {
  // Creating a "heartbeat" file to prove the main process actually executed
  fs.writeFileSync(path.join(currentExeDir, 'trace-startup.txt'), `[${new Date().toISOString()}] DDRE Main Process Started. PID: ${process.pid}\n`);
} catch (err) {
  // Silently ignore if we can't write here (e.g. permission issues), but we try.
}

const { app, BrowserWindow, ipcMain, Menu, shell, dialog, globalShortcut } = require('electron');

// 🏁 LOGGING & ERROR TRAPPING
let log = null;
let exeDir = currentExeDir;

// In dev, we use the project root
if (!app.isPackaged) {
  exeDir = __dirname;
}

try {
  log = require('electron-log');
  // Configure electron-log to use the exe directory
  log.transports.file.resolvePathFn = () => path.join(exeDir, 'main-debug.log');
  log.transports.file.level = 'info';
  log.transports.console.level = 'debug';
  // Re-route console methods
  Object.assign(console, log.functions);
  console.log(`[Main] Startup: Logging initialized at ${path.join(exeDir, 'main-debug.log')}`);

  // 🏁 LOAD ENVIRONMENT VARIABLES (Now that console is redirected)
  try {
    const dotenv = require('dotenv');

    // Search multiple locations for .env file
    const envSearchPaths = [
      portableDir ? path.join(portableDir, '.env') : null,
      path.join(currentExeDir, '.env'),
      app.isPackaged ? path.join(process.resourcesPath, '.env') : null,
      path.join(__dirname, '..', '.env'),
      path.join(process.cwd(), '.env')
    ].filter(Boolean);

    let envLoaded = false;
    for (const envPath of envSearchPaths) {
      if (fs.existsSync(envPath)) {
        dotenv.config({ path: envPath });
        console.log(`[Main] ✅ Environment loaded from: ${envPath}`);
        envLoaded = true;
        break;
      }
    }

    if (!envLoaded) {
      console.warn('[Main] ⚠️ No .env file found. Searched:', envSearchPaths.join(', '));
      dotenv.config();
    }

    // Fallback: Load Steam API Key from bundled config if not in env
    if (!process.env.STEAM_API_KEY) {
      const steamConfigPaths = [
        app.isPackaged ? path.join(process.resourcesPath, 'config', 'steam-config.json') : null,
        path.join(__dirname, '..', 'config', 'steam-config.json'),
        path.join(currentExeDir, 'config', 'steam-config.json')
      ].filter(Boolean);

      for (const cfgPath of steamConfigPaths) {
        try {
          if (fs.existsSync(cfgPath)) {
            const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
            if (cfg.STEAM_API_KEY) {
              process.env.STEAM_API_KEY = cfg.STEAM_API_KEY;
              console.log(`[Main] ✅ STEAM_API_KEY loaded from: ${cfgPath}`);
              break;
            }
          }
        } catch (e) {
          console.warn(`[Main] Failed to read steam config from ${cfgPath}:`, e.message);
        }
      }
    }

    // Log critical environment variables status
    console.log('[Main] Environment check:', {
      STEAM_API_KEY: process.env.STEAM_API_KEY ? '✅ Set' : '❌ Missing',
      MONGODB_URI: process.env.MONGODB_URI ? '✅ Set' : '⚠️ Missing (optional)',
      TELEMETRY_PORT: process.env.TELEMETRY_PORT || '3001 (default)'
    });
  } catch (e) {
    console.error('[Main] Failed to load dotenv:', e);
  }
} catch (e) {
  console.error('Failed to initialize electron-log:', e);
}

// Global error handler for the very start
process.on('uncaughtException', async (error) => {
  const errorMsg = error?.stack || error?.message || String(error);
  console.error('[Main] Uncaught exception:', error);
  // Always log to file for critical startup errors
  try {
    const errorFile = path.join(exeDir, 'startup-error.txt');
    fs.appendFileSync(errorFile, `[${new Date().toISOString()}] UNCAUGHT EXCEPTION:\n${errorMsg}\n\n`);
  } catch (e) {
    console.error('Failed to write to startup-error.txt:', e);
  }

  if (app.isReady()) {
    dialog.showErrorBox('Critical Startup Error', `The application encountered a fatal error during startup:\n\n${errorMsg}`);
  }

  await sendErrorWebhook(`Uncaught exception:\n\`\`\`\n${errorMsg.slice(0, 1500)}\n\`\`\``, 'CRITICAL');
});

const axios = require('axios'); // for admin webhook
const ADMIN_ERROR_WEBHOOK_URL = "https://discord.com/api/webhooks/1456029799960150201/aeYf_-9nvA5XAtzKQcUDx2CAZHQGd0KFi6xDB-TBw-3VkM9K4njJPZL1kqqDLjIztvyG";

// IPC channels can be ESM default-exported; normalize for CJS require
const IPC_CHANNELS = require('./ipcChannels.cjs');

// HTTP API server for Desktop-Orchestrated UI pattern
const { startApiServer } = require('./apiServer.cjs');
const iracingManager = require('./iracing/IRacingManager.cjs');
const licenseService = require('./services/licenseService.cjs');

/**
 * Sends an error notification to the admin webhook.
 * @param {string} content Human‑readable message.
 * @param {string} [severity='ERROR'] Severity level.
 */
async function sendErrorWebhook(content, severity = 'ERROR') {
  const emojiMap = { INFO: 'ℹ️', WARN: '⚠️', ERROR: '❌', CRITICAL: '🚨' };
  const prefix = emojiMap[severity] || '❌';
  try {
    await axios.post(ADMIN_ERROR_WEBHOOK_URL, {
      content: `${prefix} **[${severity}]** ${content}`,
      thread_name: 'Main Process Logs'
    });
  } catch (err) {
    console.error('[Admin Webhook] Failed to send error notification:', err);
  }
}

// Simplify: don't load DB/adapters/IPC until runtime, avoiding ESM conflicts
let mongoService = null;
let adapterManager = null;
let apiServerController = null;
let backendProcess = null;
let backendReady = false;
let currentActiveGame = null;

// --- 🏛️ ADAPTER MISSION CONTROL (Path A) ---
const ADAPTER_STATE = {
  AWAKE: 'awake',
  STALE: 'stale',
  OFFLINE: 'offline',
  HIBERNATING: 'hibernating'
};

const AdapterHealthRegistry = {
  sims: {}, // Map of gameId -> HealthRecord

  update(gameId, handshake) {
    this.sims[gameId] = {
      ...this.sims[gameId],
      handshake,
      lastSeen: Date.now(),
      status: ADAPTER_STATE.AWAKE,
      missedHeartbeats: 0,
      telemetryCounter: 0,
      telemetryHz: 0
    };
    broadcastToRenderers('handshake:health-update', {
      gameId,
      status: ADAPTER_STATE.AWAKE,
      handshake
    });
  },

  recordHeartbeat(gameId) {
    if (this.sims[gameId]) {
      this.sims[gameId].lastSeen = Date.now();
      this.sims[gameId].missedHeartbeats = 0;
      if (this.sims[gameId].status !== ADAPTER_STATE.AWAKE) {
        this.sims[gameId].status = ADAPTER_STATE.AWAKE;
        broadcastToRenderers('handshake:health-update', { gameId, status: ADAPTER_STATE.AWAKE });
      }
    }
  },

  incrementTelemetry(gameId) {
    if (this.sims[gameId]) {
      this.sims[gameId].telemetryCounter++;
    }
  },

  getStatus(gameId) {
    return this.sims[gameId]?.status || ADAPTER_STATE.OFFLINE;
  }
};

const WatchdogService = {
  intervalId: null,

  start() {
    if (this.intervalId) return;
    console.log('[Mission Control] 🛡️ Watchdog Service Activated.');
    this.intervalId = setInterval(() => this.checkHealth(), 2000);
  },

  checkHealth() {
    const now = Date.now();
    Object.keys(AdapterHealthRegistry.sims).forEach(gameId => {
      const record = AdapterHealthRegistry.sims[gameId];
      if (!record.handshake || record.status === ADAPTER_STATE.OFFLINE) return;

      // Calculate Hz
      record.telemetryHz = record.telemetryCounter / 2; // Check every 2s
      record.telemetryCounter = 0;

      const delta = now - record.lastSeen;
      const interval = record.handshake.heartbeatIntervalMs || 2000;

      if (delta > interval * 3) {
        if (record.status !== ADAPTER_STATE.OFFLINE) {
          record.status = ADAPTER_STATE.OFFLINE;
          console.error(`[Mission Control] 🚨 OFFLINE: ${gameId} has stopped responding.`);
          broadcastToRenderers('handshake:health-update', {
            gameId,
            status: ADAPTER_STATE.OFFLINE,
            telemetryHz: 0
          });
        }
      } else if (delta > interval * 1.5) {
        if (record.status !== ADAPTER_STATE.STALE) {
          record.status = ADAPTER_STATE.STALE;
          console.warn(`[Mission Control] ⚠️ STALE: ${gameId} heartbeat delayed.`);
          broadcastToRenderers('handshake:health-update', {
            gameId,
            status: ADAPTER_STATE.STALE,
            telemetryHz: record.telemetryHz
          });
        }
      } else {
        // AWAKE - Still broadcast Hz updates
        broadcastToRenderers('handshake:health-update', {
          gameId,
          status: ADAPTER_STATE.AWAKE,
          telemetryHz: record.telemetryHz
        });
      }
    });
  }
};

WatchdogService.start();
// ------------------------------------------

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

// --- 🚀 PORTABLE DATA OVERRIDE ---
// If running as a Portable EXE, ensure all data (License, Configs, Logs)
// is stored NEXT to the executable for true portability.
if (portableDir && !isDev) {
  const dataPath = path.join(portableDir, 'ddre-data');
  if (!fs.existsSync(dataPath)) {
    try {
      fs.mkdirSync(dataPath, { recursive: true });
    } catch (e) {
      console.error('[Portable] Failed to create data directory:', e);
    }
  }

  if (fs.existsSync(dataPath)) {
    app.setPath('userData', dataPath);
    console.log('[Portable] Data path overridden:', dataPath);
  }
}
// ---------------------------------

let mainWindow = null;
let telemetryWindow = null;

/**
 * 🛡️ Cathedral Firewall: Validates Telemetry Frames
 * Blocks malformed, empty, or dangerous frames while allowing all valid simulator data.
 */
function isSuspectFrame(frame) {
  // Must be an object
  if (!frame || typeof frame !== 'object') return true;

  // Must have a source identifier (game, source, or sim field)
  const hasSource = frame.source || frame.game || frame.sim;
  if (!hasSource || typeof hasSource !== 'string') return true;

  // Must not be empty
  if (Object.keys(frame).length < 3) return true;

  // Must not contain recursive broadcast attempts
  if (frame.__internal || frame.__broadcast) return true;

  // Everything else is valid telemetry (removed strict timestamp/sequence requirements)
  return false;
}

function slimTelemetryFrame(frame) {
  if (!frame || typeof frame !== 'object') return frame;

  const slim = { ...frame };

  // Remove large arrays that cause UI lag (not needed for core UI)
  if (slim.CarIdxLapDistPct) delete slim.CarIdxLapDistPct;
  if (slim.CarIdxPosition) delete slim.CarIdxPosition;
  if (slim.CarIdxClassPosition) delete slim.CarIdxClassPosition;

  return slim;
}

/**
 * Broadcasts a message to all active renderer windows.
 */
function broadcastToRenderers(channel, data) {
  const windows = BrowserWindow.getAllWindows();
  windows.forEach(win => {
    // 🛡️ IPC HARDENING: Ensure both window and webContents are alive before sending
    if (win && !win.isDestroyed() && win.webContents && !win.webContents.isDestroyed() && !win.webContents.isCrashed()) {
      try {
        win.webContents.send(channel, data);
      } catch (e) {
        // Silent catch for race conditions where window closes mid-send
        // console.warn('[Main] Failed to send IPC:', e.message);
      }
    }
  });
}

/**
 * Helper to push real-time status updates to all renderer windows.
 * Placed in global scope for visibility to backend message handlers.
 */
function broadcastSimStatusUpdate(simId, payload) {
  // Update the global map for quick reference
  SIM_STATUS[simId] = payload;
  broadcastToRenderers('sim:status', { simId, ...payload });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 768,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      // sandbox + preload + CJS/ESM combos can be finicky; keep off unless needed.
      sandbox: false,
    },
    show: false,
    backgroundColor: '#ffffff',
  });

  // Handle telemetry overlay window creation
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.includes('/telemetry-overlay-window')) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 420,
          height: 650,
          transparent: true,
          frame: false,
          alwaysOnTop: true,
          hasShadow: false,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.cjs'),
          }
        }
      };
    }
    return { action: 'allow' };
  });

  if (isDev || process.argv.includes('--debug')) {
    console.log('[Main] Debug mode active: opening DevTools');
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    // In packaged app, dist is at the app root (not relative to electron folder)
    const distPath = path.join(app.getAppPath(), 'dist', 'index.html');
    console.log('[Main] Loading production UI from:', distPath);
    mainWindow.loadFile(distPath);
  }

  mainWindow.once('ready-to-show', () => {
    console.log('[Main] Window ready to show');
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Intercept navigation to 127.0.0.1:3001/auth/steam/success
  mainWindow.webContents.on('will-navigate', (event, url) => {
    console.log('[Main] Window navigating to:', url);
    if (url.includes('127.0.0.1:3001/auth/steam/success') || url.includes('localhost:3001/auth/steam/success')) {
      event.preventDefault();
      console.log('[Main] Intercepted Steam success redirect (Main Window):', url);
      const parsedUrl = new URL(url);
      const steamId = parsedUrl.searchParams.get('steam_id');
      const error = parsedUrl.searchParams.get('error');

      // Reload the local app with the auth info
      const isPackaged = app.isPackaged;
      if (isPackaged) {
        const distPath = path.join(app.getAppPath(), 'dist', 'index.html');
        let hash = '';

        if (steamId) {
          hash = `#/Activate?steam_id=${steamId}`;
        } else if (error) {
          hash = `#/Activate?error=${error}`;
        }

        mainWindow.loadFile(distPath, { hash });
      } else {
        const baseUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
        let targetUrl = `${baseUrl}/#`;
        if (steamId) targetUrl += `/Activate?steam_id=${steamId}`;
        else if (error) targetUrl += `/Activate?error=${error}`;
        mainWindow.loadURL(targetUrl);
      }
    }
  });
}

/**
 * Creates the dedicated Telemetry Cockpit pop-out window.
 */
function createTelemetryWindow(options = {}) {
  if (telemetryWindow && !telemetryWindow.isDestroyed()) {
    telemetryWindow.focus();
    return;
  }

  telemetryWindow = new BrowserWindow({
    width: 1000,
    height: 800,
    backgroundColor: '#09090b', // zinc-950
    title: 'DDRE Telemetry Cockpit',
    autoHideMenuBar: true,
    alwaysOnTop: !!options.alwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const baseUrl = isDev ? (process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173') : '';

  if (isDev) {
    telemetryWindow.loadURL(`${baseUrl}/#/telemetry-popout`);
  } else {
    const distPath = path.join(app.getAppPath(), 'dist', 'index.html');
    telemetryWindow.loadFile(distPath, { hash: '#/telemetry-popout' });
  }

  telemetryWindow.on('closed', () => {
    telemetryWindow = null;
  });
}

function createApplicationMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    {
      label: 'Academy',
      submenu: [
        {
          label: 'Consult AI Coach',
          click: () => {
            if (mainWindow) mainWindow.webContents.send(IPC_CHANNELS.MENU_NAVIGATE, 'coach');
          }
        },
        {
          label: 'Setup Reference Guide',
          click: () => {
            if (mainWindow) mainWindow.webContents.send(IPC_CHANNELS.MENU_NAVIGATE, 'reference');
          }
        },
        { type: 'separator' },
        {
          label: 'Academy Vision & Doctrine',
          click: () => {
            if (mainWindow) mainWindow.webContents.send(IPC_CHANNELS.MENU_NAVIGATE, 'library');
          }
        }
      ]
    },
    {
      label: 'Help',
      role: 'help',
      submenu: [
        {
          label: 'DDRE Support',
          click: async () => {
            await shell.openExternal('mailto:devs@blacknet.systems');
          }
        },
        {
          label: 'Visit blacknet.systems',
          click: async () => {
            await shell.openExternal('http://blacknet.systems');
          }
        },
        { type: 'separator' },
        {
          label: 'Academy Chatbot (In-App)',
          click: () => {
            if (mainWindow) mainWindow.webContents.send(IPC_CHANNELS.MENU_NAVIGATE, 'coach');
          }
        },
        { role: 'about' }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

async function initializeDatabase() {
  try {
    // Dynamic import to avoid ESM/CJS conflict at top-level require
    const mongoMod = await import('./database/mongoService.cjs');
    mongoService = mongoMod.default || mongoMod;

    await mongoService.connect();
    console.log('[Main] Database connected successfully');

    if (mainWindow) {
      mainWindow.webContents.send(IPC_CHANNELS.DB_STATUS_CHANGE, {
        connected: true,
        timestamp: Date.now(),
      });
    }
  } catch (error) {
    console.error('[Main] Database connection failed:', error);

    if (mainWindow) {
      mainWindow.webContents.send(IPC_CHANNELS.DB_STATUS_CHANGE, {
        connected: false,
        error: error?.message || String(error),
        timestamp: Date.now(),
      });
    }
  }
}

function startHttpApi() {
  const port = Number(process.env.API_PORT || 4000);
  const extraOrigins = (process.env.API_ALLOW_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  apiServerController = startApiServer({
    port,
    allowOrigins: extraOrigins,
    mongoService,
  });
}

// --- 🔧 BACKEND HEALTH CHECK & RESTART ---
const http = require('http');

/**
 * Check if the backend server on port 3001 is responding.
 */
async function checkBackendHealth() {
  return new Promise((resolve) => {
    const req = http.get('http://127.0.0.1:3001/api/health', (res) => {
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
  });
}

/**
 * Wait for backend to become ready, polling every delayMs.
 */
async function waitForBackendReady(maxAttempts = 20, delayMs = 500) {
  for (let i = 0; i < maxAttempts; i++) {
    const healthy = await checkBackendHealth();
    if (healthy) {
      console.log('[Main] ✅ Backend server is ready!');
      backendReady = true;
      return true;
    }
    await new Promise(r => setTimeout(r, delayMs));
  }
  console.error('[Main] ❌ Backend server failed to become ready after', maxAttempts, 'attempts');
  backendReady = false;
  return false;
}

async function initializeTelemetryAdapters() {
  try {
    const [adapterMod, sessMod, lapMod, telemMod, dashMod] = await Promise.all([
      import('./adapters/AdapterManager.cjs'),
      import('./database/repositories/sessionRepository.cjs'),
      import('./database/repositories/lapRepository.cjs'),
      import('./database/repositories/telemetryRepository.cjs'),
      import('./database/repositories/dashboardConfigRepository.cjs'),
    ]);

    const initializeAdapters = adapterMod.initializeAdapters;
    const sessionRepository = sessMod.default || sessMod;
    const lapRepository = lapMod.default || lapMod;
    const telemetryRepository = telemMod.default || telemMod;
    const dashboardRepository = (dashMod.default || dashMod)(mongoService);

    adapterManager = initializeAdapters({
      sessionRepository,
      lapRepository,
      telemetryRepository,
      dashboardRepository,
      accUdpPort: process.env.ACC_UDP_PORT || 3025,
      accWsPort: process.env.ACC_WS_PORT || 3021,
    });

    console.log('[Main] ✅ Telemetry adapters initialized');
  } catch (error) {
    console.error('[Main] ❌ Telemetry adapter initialization failed:', error);
  }
}

async function registerIpcHandlers() {
  // Wrap handle to check license
  const originalHandle = ipcMain.handle.bind(ipcMain);
  ipcMain.handle = (channel, handler) => {
    // Whitelisted channels that are allowed even without activation
    const whitelist = [
      IPC_CHANNELS.LICENSE_VERIFY,
      IPC_CHANNELS.LICENSE_SAVE,
      IPC_CHANNELS.LICENSE_STEAM_AUTH,
      IPC_CHANNELS.APP_GET_PATH,
      IPC_CHANNELS.APP_GET_VERSION,
      IPC_CHANNELS.APP_QUIT,
      'shell:openExternal',
      'steam:auth-popup',
      'steam:getProfile',
      'backend:health',
      'backend:restart',
      'app:getGlobalConfig',
      'app:saveGlobalConfig',
      'onboarding:getStatus',
      'onboarding:launchLMStudio',
      'onboarding:testAI',
      'tts:piper:synthesize',
      'tts:piper:status',
      'tts:piper:install',
      IPC_CHANNELS.VOICE_TEST
    ];

    return originalHandle(channel, async (event, ...args) => {
      if (!whitelist.includes(channel)) {
        try {
          const licenseMod = await import('./services/licenseService.cjs');
          const licenseService = licenseMod.default || licenseMod;
          const status = licenseService.verifyLicense();
          if (!status.valid) {
            console.warn(`[IPC Lock] Access denied for channel ${channel} (Unactivated)`);
            return { success: false, error: 'ACTIVATION_REQUIRED', reason: status.reason };
          }
        } catch (err) {
          return { success: false, error: 'LICENSE_SERVICE_ERROR' };
        }
      }
      return handler(event, ...args);
    });
  };

  // Load IPC handler modules (CommonJS)
  const { registerDatabaseHandlers } = require('./ipc/databaseHandlers.cjs');
  const { registerTelemetryHandlers } = require('./ipc/telemetryHandlers.cjs');
  const { registerLLMHandlers } = require('./ipc/llmHandlers.cjs');
  const { registerSavedWorkHandlers } = require('./ipc/savedWorkHandlers.cjs');
  const { registerReplaySyncHandlers } = require('./ipc/replaySyncHandlers.cjs');
  const { registerLegacyAdapterHandlers } = require('./ipc/legacyAdapterHandlers.cjs');
  const { registerSteamHandlers } = require('./ipc/steamHandlers.cjs');
  const { registerIRacingHandlers } = require('./ipc/iracingHandlers.cjs');
  const { registerSetupTimelineHandlers } = require('./ipc/setupTimelineHandlers.cjs');
  const { registerDNAHandlers } = require('./ipc/dnaHandlers.cjs');
  const { registerLicenseHandlers } = require('./ipc/licenseHandlers.cjs');
  const { registerDiagnosticHandlers } = require('./ipc/diagnosticHandlers.cjs');
  const { registerHardwareHandlers } = require('./ipc/hardwareHandlers.cjs');
  const { registerOnboardingHandlers } = require('./ipc/onboardingHandlers.cjs');
  const { registerAutomationHandlers } = require('./ipc/automationHandlers.cjs');
  const { registerCoachingHandlers } = require('./ipc/coachingHandlers.cjs');
  const { registerTTSHandlers } = require('./ipc/ttsHandlers.cjs');

  registerDatabaseHandlers();
  registerTelemetryHandlers();
  registerTTSHandlers();

  // ---------------------------------------------------------------------------
  // 📡 Launcher‑side IPC contracts
  // ---------------------------------------------------------------------------

  /**
   * Compute a snapshot of each mandatory simulator's status.
   * Returns an array of objects: { sim, installed, running, adapterConnected, telemetryActive }
   */
  function computeSimStatus() {
    // Prefer dynamic registry for completeness; fallback to legacy static list
    let registry = [];
    try {
      const gamesPath = path.join(process.cwd(), 'config', 'games.json');
      if (fs.existsSync(gamesPath)) {
        registry = JSON.parse(fs.readFileSync(gamesPath, 'utf8'));
      }
    } catch (e) {
      console.warn('[Main] Failed to read game registry for sim status:', e.message);
    }

    const sims = registry.length > 0 ? registry.map(g => g.id || g.name || '') : ['ACC', 'iRacing', 'PMR', 'ACE', 'LMU'];

    return sims.filter(Boolean).map(simIdRaw => {
      const simId = simIdRaw.toLowerCase();
      const simPath = path.join(process.cwd(), simIdRaw);
      const installedFlag = registry.find(g => (g.id || '').toLowerCase() === simId)?.installed;
      const installed = typeof installedFlag === 'boolean' ? installedFlag : fs.existsSync(simPath);

      const statusSnapshot = SIM_STATUS[simId] || {};
      const running = statusSnapshot.running || (backendReady && currentActiveGame && currentActiveGame.toLowerCase() === simId);
      const adapterConnected = typeof statusSnapshot.adapterConnected === 'boolean'
        ? statusSnapshot.adapterConnected
        : (adapterManager && typeof adapterManager.isAdapterActive === 'function'
          ? adapterManager.isAdapterActive(simId)
          : false);
      const telemetryActive = typeof statusSnapshot.telemetryActive === 'boolean' ? statusSnapshot.telemetryActive : false;
      const connected = typeof statusSnapshot.connected === 'boolean' ? statusSnapshot.connected : false;

      return { sim: simIdRaw, installed, running, adapterConnected, telemetryActive, connected };
    });
  }

  // Expose a handler for the Launcher to request the current snapshot
  ipcMain.handle('launcher:getSimStatus', async () => {
    return computeSimStatus();
  });

  // Health check used by the Launcher "Cathedral Status" panel
  ipcMain.handle('launcher:getHealth', async () => {
    const mongo = mongoService ? await mongoService.getStatus() : { connected: false };
    // Steam presence is inferred from the STEAM_API_KEY env var (or a logged‑in session)
    const steamConnected = !!process.env.STEAM_API_KEY;
    // LM Studio connectivity placeholder – could be expanded later
    const lmStudio = { connected: false };
    return { mongo, steam: { connected: steamConnected }, lmStudio };
  });

  // Example usage: adapters can call broadcastSimStatusUpdate('acc', { running: true, telemetryActive: true });

  registerLLMHandlers();
  registerOnboardingHandlers();
  registerSavedWorkHandlers();
  registerReplaySyncHandlers();
  registerLegacyAdapterHandlers();
  registerSteamHandlers();
  registerIRacingHandlers();
  registerSetupTimelineHandlers();
  registerDNAHandlers();
  registerLicenseHandlers();
  registerDiagnosticHandlers();
  registerHardwareHandlers();
  registerAutomationHandlers(getBackendProcess);
  registerCoachingHandlers(getBackendProcess);

  ipcMain.handle(IPC_CHANNELS.DB_STATUS, async () => {
    if (!mongoService) {
      return { connected: false, error: 'Database service not initialized' };
    }
    return mongoService.getStatus();
  });




  ipcMain.handle(IPC_CHANNELS.APP_GET_PATH, async (_event, name) => app.getPath(name));
  ipcMain.handle(IPC_CHANNELS.APP_GET_VERSION, async () => app.getVersion());
  ipcMain.handle(IPC_CHANNELS.APP_QUIT, async () => app.quit());

  ipcMain.handle(IPC_CHANNELS.VOICE_TEST, async (_event, text) => {
    if (backendProcess) {
      backendProcess.postMessage({ type: 'voice:test', data: text });
      return { success: true };
    }
    return { success: false, error: 'No active simulator backend' };
  });

  ipcMain.handle('shell:openExternal', async (_event, url) => {
    const { shell } = require('electron');
    return shell.openExternal(url);
  });

  // --- Backend Health & Restart IPC Handlers ---
  ipcMain.handle('backend:health', async () => {
    const healthy = await checkBackendHealth();
    return { ready: healthy };
  });

  ipcMain.handle('backend:restart', async () => {
    console.log('[Main] 🔄 Backend restart requested');
    try {
      if (backendProcess) {
        backendProcess.kill();
        backendProcess = null;
        backendReady = false;
        await new Promise(r => setTimeout(r, 1000)); // Give time for process to terminate
      }
      // Start fresh
      startBackend();
      // Wait for it to become ready
      const ready = await waitForBackendReady(20, 500);
      return { success: ready, ready };
    } catch (err) {
      console.error('[Main] Backend restart failed:', err);
      return { success: false, error: err.message };
    }
  });

  // --- Universal Sim Context Handlers ---
  const SUPPORTED_SIMS = ['iracing', 'pmr', 'acc', 'acevo', 'lmu', 'rennsport'];
  SUPPORTED_SIMS.forEach(simId => {
    // Context Handler
    ipcMain.handle(`${simId}:getContext`, async () => {
      if (backendProcess && currentActiveGame === simId) {
        return new Promise((resolve) => {
          const handler = (msg) => {
            if (msg.type === 'session:getContext:response') {
              clearTimeout(timeout);
              if (backendProcess) backendProcess.off('message', handler);
              resolve({ success: true, context: msg.data });
            }
          };

          const timeout = setTimeout(() => {
            if (backendProcess) backendProcess.off('message', handler);
            resolve({ success: false, error: 'Context timeout' });
          }, 2000);

          backendProcess.on('message', handler);
          backendProcess.postMessage({ type: 'session:getContext' });
        });
      }
      return { success: false, error: 'Sim not active' };
    });

    // Coaching Mode Handler
    ipcMain.handle(`${simId}:setCoachingMode`, async (_event, mode) => {
      if (backendProcess && currentActiveGame === simId) {
        backendProcess.postMessage({ type: 'session:setCoachingMode', data: mode });
        return { success: true };
      }
      return { success: false, error: 'Sim not active' };
    });
  });

  // --- Launcher & Multi-Sim Orchestration ---
  ipcMain.handle('app:getGameRegistry', async () => {
    try {
      const gamesPath = path.join(process.cwd(), 'config', 'games.json');
      if (fs.existsSync(gamesPath)) {
        const games = JSON.parse(fs.readFileSync(gamesPath, 'utf8'));

        // Enrich with dynamic status
        return games.map(game => ({
          ...game,
          status: (backendProcess && currentActiveGame === game.id) ? 'ACTIVE' : (game.status || 'IDLE')
        }));
      }
      return [];
    } catch (err) {
      console.error('[Main] Failed to get game registry:', err);
      return [];
    }
  });

  ipcMain.handle('app:getGameConfig', async (_event, gameId) => {
    try {
      const configPath = path.join(process.cwd(), 'configs', `${gameId}.json`);
      if (fs.existsSync(configPath)) {
        return JSON.parse(fs.readFileSync(configPath, 'utf8'));
      }
      return { error: 'Config not found' };
    } catch (err) {
      return { error: err.message };
    }
  });

  ipcMain.handle('app:saveGameConfig', async (_event, { gameId, config }) => {
    try {
      const configPath = path.join(process.cwd(), 'configs', `${gameId}.json`);
      // Ensure configs dir exists
      if (!fs.existsSync(path.dirname(configPath))) {
        fs.mkdirSync(path.dirname(configPath), { recursive: true });
      }
      fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
      return { success: true };
    } catch (err) {
      return { error: err.message };
    }
  });

  // --- Global Cathedral Settings (MongoDB-backed, tied to Steam ID) ---
  // Cathedral Law: "User identity governs persistence. No identity, no persistence."

  const getDefaultConfig = () => ({
    voice: { enabled: true, apiKey: '', voiceId: '' },
    intelligence: { apiUrl: 'http://localhost:1234/api/', defaultModel: 'liquid/lfm2.5-1.2b', persona: 'Adrian Newey' },
    auth: { iracingClientId: '' },
    driver: { preferredName: '', gender: 'neutral', coachingMode: 'targeted' },
    lms: { exePath: '', modelsPath: '' },
    games: {}
  });

  ipcMain.handle('app:getGlobalConfig', async () => {
    try {
      // Get current authenticated Steam ID
      const steamManager = require('./steam/SteamManager.cjs');
      const steamId = steamManager.currentUser?.steamid;

      // Guest mode: return defaults, no persistence
      if (!steamId || !mongoService) {
        console.log('[Main] ⚙️ Guest mode: returning default config (no persistence)');
        return {
          success: true,
          config: getDefaultConfig(),
          isGuest: true,
          steamId: null
        };
      }

      // Fetch from MongoDB
      const userSettingsRepository = require('./database/repositories/userSettingsRepository.cjs');
      const repo = userSettingsRepository(mongoService);
      const saved = await repo.get(steamId);

      // Deep merge with defaults
      const defaults = getDefaultConfig();
      const config = saved ? {
        ...defaults,
        ...saved,
        voice: { ...defaults.voice, ...(saved.voice || {}) },
        intelligence: { ...defaults.intelligence, ...(saved.intelligence || {}) },
        auth: { ...defaults.auth, ...(saved.auth || {}) },
        driver: { ...defaults.driver, ...(saved.driver || {}) },
        lms: { ...defaults.lms, ...(saved.lms || {}) },
        games: { ...defaults.games, ...(saved.games || {}) }
      } : defaults;

      // Remove internal fields from response
      delete config._id;
      delete config.steamId;
      delete config.createdAt;
      delete config.updatedAt;

      console.log(`[Main] ⚙️ Loaded config for Steam ID: ${steamId}`);
      return {
        success: true,
        config,
        isGuest: false,
        steamId
      };
    } catch (err) {
      console.error('[Main] ❌ Failed to get config:', err.message);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('app:saveGlobalConfig', async (_event, config) => {
    try {
      // Get current authenticated Steam ID
      const steamManager = require('./steam/SteamManager.cjs');
      const steamId = steamManager.currentUser?.steamid;

      // Guest mode: reject save
      if (!steamId) {
        console.warn('[Main] ⚠️ Cannot save config: not authenticated');
        return {
          success: false,
          error: 'Not authenticated. Sign in with Steam to save your settings.',
          isGuest: true
        };
      }

      if (!mongoService) {
        return { success: false, error: 'Database not connected' };
      }

      // Save to MongoDB
      const userSettingsRepository = require('./database/repositories/userSettingsRepository.cjs');
      const repo = userSettingsRepository(mongoService);
      await repo.save(steamId, config);

      console.log(`[Main] ⚙️ Config saved for Steam ID: ${steamId}`);

      // Propagate to active backend
      if (backendProcess) {
        backendProcess.postMessage({ type: 'app:configureGlobal', data: config });
      }

      // Also notify of driver identity update specifically
      notifyBackendOfDriverContext();

      return { success: true, steamId };
    } catch (err) {
      console.error('[Main] ❌ Failed to save config:', err.message);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('dialog:openFile', async (_event, options) => {
    return dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      ...options
    });
  });

  ipcMain.handle('dialog:openDirectory', async (_event, options) => {
    return dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory'],
      ...options
    });
  });

  ipcMain.handle('app:getAvailableModels', async () => {
    try {
      // We require it here lazily
      const aiAdvisor = require('../backend/services/ai-local-advisor.cjs');
      const models = await aiAdvisor.getAvailableLocalModels();
      return { success: true, models };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });


  ipcMain.handle('app:launchGame', async (_event, { gameId, entry }) => {
    console.log(`[Main] 🚀 Launching game backend: ${gameId} (${entry})`);

    // 1. Terminate current backend if different
    if (backendProcess && currentActiveGame !== gameId) {
      console.log(`[Main] Terminating existing backend for ${currentActiveGame}...`);
      backendProcess.kill();
      backendProcess = null;
      backendReady = false;
      // Allow legacy ports/processes to clear before sparking the new sovereign
      await new Promise(r => setTimeout(r, 500));
    }

    // 2. Start the specific backend if not already running the right one
    if (!backendProcess) {
      currentActiveGame = gameId.toLowerCase();
      startBackend(entry);
    }

    // 3. Load and send config to the newly started (or already running) backend
    try {
      const configPath = path.join(process.cwd(), 'configs', `${gameId}.json`);
      if (fs.existsSync(configPath) && backendProcess) {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        backendProcess.postMessage({ type: 'app:initializeConfig', data: config });
        console.log(`[Main] Sent configuration for ${gameId} to backend.`);
      }

      // Also send the driver context immediately (now async - loads from MongoDB)
      await notifyBackendOfDriverContext();
    } catch (e) {
      console.warn(`[Main] Failed to pass context for ${gameId}:`, e.message);
    }

    // 4. Notify renderers of registry update (active sim changed)
    broadcastToRenderers('registry:update', {});

    return { success: true };
  });

  ipcMain.handle('session:history:last', async (_event, { gameId }) => {
    try {
      if (!mongoService) return { success: false, error: 'DB not connected' };
      const db = mongoService.getDb();
      if (!db) return { success: false, error: 'DB not connected' };

      // Map game IDs to source names used in laps collection
      const sourceMap = { 
        iracing: 'iracing', 
        lmu: 'lmu', 
        acc: 'acc', 
        pmr: 'pmr',
        r3e: 'r3e',
        rennsport: 'rennsport'
      };
      const source = sourceMap[gameId.toLowerCase()] || gameId.toLowerCase();
      
      // Aggregate directly from laps to get the most recent session
      const lastSessionAgg = await db.collection('laps').aggregate([
        { $match: { source: source } },
        { 
          $group: {
            _id: '$sessionId',
            trackName: { $first: '$trackName' },
            carName: { $first: '$carName' },
            totalLaps: { $sum: 1 },
            avgScore: { $avg: '$scoreOverall' },
            bestLapMs: { $min: { $cond: [{ $gt: ['$lapTimeMs', 0] }, '$lapTimeMs', null] } },
            latestLap: { $max: '$completedAt' }
          }
        },
        { $sort: { latestLap: -1 } },
        { $limit: 1 }
      ]).toArray();

      if (lastSessionAgg.length > 0) {
        const s = lastSessionAgg[0];
        const timestamp = s.latestLap || new Date();
        return {
          success: true,
          lastSession: {
            date: new Date(timestamp).toLocaleDateString(),
            track: s.trackName || 'Unknown Track',
            car: s.carName || 'Unknown Car',
            bestLap: s.bestLapMs && s.bestLapMs > 0 ? formatLapTime(s.bestLapMs) : '--:--.---',
            bestLapMs: s.bestLapMs || 0,
            laps: s.totalLaps || 0,
            accuracy: s.avgScore ? `${Math.round(s.avgScore)}` : '0'
          }
        };
      }

      return { success: true, lastSession: null };
    } catch (err) {
      console.error(`[Main] Failed to fetch last session for ${gameId}:`, err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('session:history:all', async (_event, { gameId, limit = 20 }) => {
    try {
      if (!mongoService) return { success: false, error: 'DB not connected' };
      const db = mongoService.getDb();
      if (!db) return { success: false, error: 'DB not connected' };

      // Map game IDs to source names used in laps collection
      const sourceMap = { 
        iracing: 'iracing', 
        lmu: 'lmu', 
        acc: 'acc', 
        pmr: 'pmr',
        r3e: 'r3e',
        rennsport: 'rennsport'
      };
      const source = sourceMap[gameId.toLowerCase()] || gameId.toLowerCase();
      
      // Aggregate directly from laps collection to avoid sessionId mismatch
      const sessionAggregation = await db.collection('laps').aggregate([
        { $match: { source: source } },
        { 
          $group: {
            _id: '$sessionId',
            trackName: { $first: '$trackName' },
            carName: { $first: '$carName' },
            totalLaps: { $sum: 1 },
            avgScore: { $avg: '$scoreOverall' },
            bestLapMs: { $min: { $cond: [{ $gt: ['$lapTimeMs', 0] }, '$lapTimeMs', null] } },
            latestLap: { $max: '$completedAt' },
            firstLap: { $min: '$completedAt' }
          }
        },
        { $sort: { latestLap: -1 } },
        { $limit: limit }
      ]).toArray();

      if (sessionAggregation.length > 0) {
        const detailedSessions = sessionAggregation.map(s => {
          const timestamp = s.latestLap || s.firstLap || new Date();
          const dateObj = new Date(timestamp);
          return {
            id: s._id,
            date: dateObj.toLocaleDateString(),
            time: dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            track: s.trackName || 'Unknown Track',
            car: s.carName || 'Unknown Car',
            bestLap: s.bestLapMs && s.bestLapMs > 0 ? formatLapTime(s.bestLapMs) : '--:--.---',
            laps: s.totalLaps || 0,
            score: s.avgScore ? Math.round(s.avgScore) : 0
          };
        });
        return { success: true, sessions: detailedSessions };
      }

      return { success: true, sessions: [] };

    } catch (err) {
      console.error(`[Main] Failed to fetch full session history for ${gameId}:`, err);
      return { success: false, error: err.message };
    }
  });

  // Helper inside main to format lap times
  function formatLapTime(ms) {
    if (!ms || ms === 'N/A') return "--:--.---";
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = Math.floor(ms % 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
  }

  // --- Registry Watcher ---
  const gamesPath = path.join(process.cwd(), 'config', 'games.json');
  if (fs.existsSync(gamesPath)) {
    let watchTimeout;
    fs.watch(gamesPath, (event) => {
      if (event === 'change') {
        clearTimeout(watchTimeout);
        watchTimeout = setTimeout(() => {
          console.log('[Main] 📂 Registry file changed, broadcasting update...');
          broadcastToRenderers('registry:update', {});
        }, 100);
      }
    });
  }




  // Steam auth popup handler
  ipcMain.handle('steam:auth-popup', async () => {
    console.log('[Main] 🔓 Steam auth popup requested');
    if (!mainWindow) {
      console.error('[Main] ❌ Cannot open Steam popup: mainWindow is null');
      return { success: false, error: 'NO_MAIN_WINDOW' };
    }

    // Check backend health before trying to open popup
    if (!backendReady) {
      console.warn('[Main] Backend not ready, checking health...');
      const healthy = await checkBackendHealth();
      if (!healthy) {
        console.error('[Main] ❌ Backend server not available for Steam auth');
        mainWindow.webContents.send('steam:auth-error', {
          error: 'BACKEND_NOT_READY',
          message: 'Steam login server is not running. Please restart the Steam service and try again.'
        });
        return { success: false, error: 'BACKEND_NOT_READY' };
      }
      backendReady = true;
    }

    const authWindow = new BrowserWindow({
      width: 800,
      height: 600,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      },
      parent: mainWindow,
      modal: true,
      show: false,
      title: 'Steam Login'
    });

    authWindow.once('ready-to-show', () => {
      console.log('[Main] Steam auth popup ready to show');
      authWindow.show();
    });

    authWindow.webContents.on('did-start-navigation', (event, url) => {
      console.log('[Main] Steam popup started navigation to:', url);
    });

    // Show error page instead of white screen when connection fails
    authWindow.webContents.on('did-fail-load', (e, code, desc, validatedURL) => {
      console.error('[Main] ❌ Steam popup failed to load:', desc, `(${code}) URL:`, validatedURL);
      const errorHtml = `
        <html>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
                     background: #1a1a2e; color: #eee; padding: 40px; text-align: center;">
          <h2 style="color: #ff6b6b;">⚠️ Connection Failed</h2>
          <p>Could not connect to the Steam login server.</p>
          <p style="color: #888; font-size: 14px;">Error: ${desc} (${code})</p>
          <p style="color: #888; font-size: 12px; margin-top: 20px;">
            Please close this window, click "Restart Steam Service" on the activation page, then try again.
          </p>
          <button onclick="window.close()" 
                  style="margin-top: 20px; padding: 12px 24px; background: #4a4a6a; 
                         color: white; border: none; border-radius: 6px; cursor: pointer;">
            Close Window
          </button>
        </body>
        </html>
      `;
      authWindow.loadURL('data:text/html,' + encodeURIComponent(errorHtml));
    });

    // Load Steam auth URL (using 127.0.0.1 for better reliability on Windows)
    const authUrl = 'http://127.0.0.1:3001/auth/steam';
    console.log('[Main] Loading Steam auth URL:', authUrl);
    authWindow.loadURL(authUrl);

    // Listen for page load completion to extract profile data
    // Note: Using did-finish-load instead of navigation events because we need
    // to execute JavaScript to extract the profile data from the success page
    authWindow.webContents.on('did-finish-load', async () => {
      const currentUrl = authWindow.webContents.getURL();
      console.log('[Main] Steam popup did-finish-load URL:', currentUrl);

      if (currentUrl.includes('/auth/steam/success')) {
        try {
          // Execute JavaScript in the popup to get the profile data
          const result = await authWindow.webContents.executeJavaScript(`
            ({
              profile: window.steamProfile || null,
              steamId: window.steamId || null,
              error: window.authError || null
            })
          `);

          console.log('[Main] Steam auth result captured from did-finish-load:', JSON.stringify(result, null, 2));

          // Close popup after IPC message is sent (longer delay to ensure delivery)
          setTimeout(() => {
            if (!authWindow.isDestroyed()) {
              console.log('[Main] Closing Steam auth popup');
              authWindow.close();
            }
          }, 1000);

          if (!mainWindow || mainWindow.isDestroyed()) {
            console.error('[Main] Cannot send auth result - mainWindow not available');
            return;
          }

          if (result.profile && result.steamId) {
            // Send full profile data
            console.log('[Main] Sending full profile data via IPC');
            mainWindow.webContents.send('steam:auth-success', {
              steamId: result.steamId,
              profile: result.profile
            });
          } else if (result.steamId) {
            // Fallback: just send Steam ID
            console.log('[Main] Sending Steam ID only via IPC');
            mainWindow.webContents.send('steam:auth-success', { steamId: result.steamId });
          } else {
            console.log('[Main] Sending auth error via IPC');
            mainWindow.webContents.send('steam:auth-error', { error: result.error || 'Unknown error' });
          }
        } catch (err) {
          console.error('[Main] Failed to extract profile data:', err);
          // Fallback to URL params
          const urlObj = new URL(currentUrl);
          const steamId = urlObj.searchParams.get('steam_id');
          const error = urlObj.searchParams.get('error');

          if (steamId) {
            console.log('[Main] Fallback: sending Steam ID from URL');
            mainWindow.webContents.send('steam:auth-success', { steamId });
          } else {
            mainWindow.webContents.send('steam:auth-error', { error: error || 'Unknown error' });
          }
        }
      }
    });

    return { success: true };
  });


  // --- Popout Window Manager ---
  // This map stores data for popout windows, keyed by a unique popout ID.
  // Data is stored here so child windows can fetch it on load, independent of the main window.
  const popoutWindowData = new Map();
  const popoutWindows = new Map();

  ipcMain.handle('window:open-popout', async (_event, { type, data, options }) => {
    console.log(`[Main] Opening popout window: ${type}`);

    // Handle telemetry cockpit pop-out
    if (type === 'telemetry') {
      createTelemetryWindow(options);
      return { success: true };
    }

    // Handle other popout types (setup-advice, telemetry-overlay)
    const popoutId = `popout-${type}-${Date.now()}`;

    // Store data for the new window to retrieve
    popoutWindowData.set(popoutId, { type, data });

    let route = '';
    let windowOptions = { width: 900, height: 800 };

    if (type === 'setup-advice') {
      route = '/SetupAdviceWindow';
      windowOptions = { width: 950, height: 850 };
    } else if (type === 'telemetry-overlay') {
      route = '/telemetry-overlay-window';
      windowOptions = {
        width: 420,
        height: 650,
        transparent: true,
        frame: false,
        alwaysOnTop: true,
        hasShadow: false
      };
    }

    const popoutWindow = new BrowserWindow({
      ...windowOptions,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.cjs'),
      },
      // CRITICAL: No parent, so it doesn't close when main navigates
      show: false,
      title: type === 'setup-advice' ? 'Setup Analysis Report' : 'Telemetry Overlay'
    });

    popoutWindows.set(popoutId, popoutWindow);

    popoutWindow.once('ready-to-show', () => {
      popoutWindow.show();
    });

    popoutWindow.on('closed', () => {
      popoutWindows.delete(popoutId);
      popoutWindowData.delete(popoutId);
      console.log(`[Main] Popout window closed: ${popoutId}`);
    });

    // Load the correct URL
    if (isDev || process.argv.includes('--debug')) {
      const baseUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
      popoutWindow.loadURL(`${baseUrl}/#${route}?popoutId=${popoutId}`);
    } else {
      const distPath = path.join(app.getAppPath(), 'dist', 'index.html');
      const { pathToFileURL } = require('url');
      popoutWindow.loadURL(`${pathToFileURL(distPath).toString()}#${route}?popoutId=${popoutId}`);
    }

    return { success: true, popoutId };
  });

  ipcMain.handle('window:get-popout-data', async (_event, popoutId) => {
    console.log(`[Main] Fetching data for popout: ${popoutId}`);
    const data = popoutWindowData.get(popoutId);
    if (data) {
      return { success: true, ...data };
    }
    return { success: false, error: 'Popout data not found' };
  });

  console.log('[Main] IPC handlers registered');
}

const { utilityProcess } = require('electron');

// Start backend server as a child process when the app is ready
function startBackend(customEntry = null) {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  let backendPath;

  const targetScript = customEntry || 'backend/api.cjs';

  if (isDev) {
    backendPath = path.resolve(__dirname, '..', targetScript);
  } else {
    // Packaged path - prefer unpacked for better reliability with ESM
    const unpackedPath = path.join(process.resourcesPath, 'app.asar.unpacked', targetScript);
    if (fs.existsSync(unpackedPath)) {
      backendPath = unpackedPath;
      console.log('[Main] Using unpacked backend path:', backendPath);
    } else {
      backendPath = path.join(app.getAppPath(), targetScript);
      console.log('[Main] Using ASAR backend path:', backendPath);
    }
  }

  console.log('[Main] Target backend path:', backendPath);

  if (!fs.existsSync(backendPath)) {
    console.error('[Main] ❌ Backend entry point NOT FOUND at:', backendPath);
    // Diagnostic: List resources folder
    try {
      const resDir = process.resourcesPath;
      if (fs.existsSync(resDir)) {
        const contents = fs.readdirSync(resDir);
        console.log(`[Main] Resources directory contents: ${contents.join(', ')}`);
        const unpacked = path.join(resDir, 'app.asar.unpacked');
        if (fs.existsSync(unpacked)) {
          console.log('[Main] Found app.asar.unpacked! Contents:', fs.readdirSync(unpacked).join(', '));
        }
      }
    } catch (e) {
      console.error('[Main] Failed to list resources:', e.message);
    }
    return;
  }

  // Diagnostic: Read first few lines of backend file to check for scrambling
  try {
    const stats = fs.statSync(backendPath);
    const content = fs.readFileSync(backendPath, 'utf8').slice(0, 100).replace(/\n/g, ' ');
    console.log(`[Main] Backend file sanity check: Size: ${stats.size}b, Start: "${content}..."`);
  } catch (e) {
    console.warn('[Main] Backend file diagnostic failed:', e.message);
  }

  // Use Electron's utilityProcess for better reliability in packaged/portable apps
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  const backend = utilityProcess.fork(backendPath, [], {
    env: Object.fromEntries(
      Object.entries({
        ...process.env,
        FORCE_BACKEND: 'true',
        TELEMETRY_PORT: '3001',
        PORTABLE_EXECUTABLE_DIR: portableDir || '',
        USER_DATA_PATH: app.getPath('userData'),
        MONGODB_URI: process.env.MONGODB_URI || '',
        STEAM_API_KEY: process.env.STEAM_API_KEY || ''
      }).map(([k, v]) => [k, String(v)])
    ),
    stdio: 'pipe'
  });

  if (backend.stdout) {
    backend.stdout.on('data', (data) => {
      console.log(`[Backend-STDOUT] ${data.toString().trim()}`);
    });
  }

  if (backend.stderr) {
    backend.stderr.on('data', (data) => {
      console.error(`[Backend-STDERR] ${data.toString().trim()}`);
    });
  }

  console.log('[Main] 🚀 Backend server fork initiated...');

  // Store reference for restart capability
  backendProcess = backend;

  // --- SOVEREIGN PROTOCOL v1: HANDSHAKE WATCHDOG ---
  // Only activate watchdog if a game is currently being launched
  if (currentActiveGame) {
    const handshakeTimeout = setTimeout(() => {
      const game = currentActiveGame.toLowerCase();
      if (!SIM_STATUS[game]?.handshake) {
        console.error(`[Main] 🛑 ABORT SEQUENCE: Handshake Timeout for ${game}. Sidecar terminated.`);
        backend.kill();
        broadcastToRenderers('handshake:timeout', { game });
      }
    }, 5000);
    backend._handshakeTimeout = handshakeTimeout;
  }

  // UtilityProcess specific logging for state changes
  backend.on('spawn', () => {
    console.log('[Main] Backend process actually spawned. PID:', backend.pid);
    // Start health check polling after spawn
    waitForBackendReady(20, 500);
    // Notify UI of status change
    broadcastToRenderers('registry:update', {});
  });

  backend.on('exit', (code) => {
    backendReady = false;
    backendProcess = null;
    if (code !== 0) {
      console.warn(`[Main] Backend process exited with code ${code}`);
    } else {
      console.log('[Main] Backend process exited cleanly');
    }
    // Notify UI of status change
    broadcastToRenderers('registry:update', {});
  });

  // Handle backend initialization: send current driver context if available
  backend.on('spawn', () => {
    // Wait for backend to be ready before sending context
    const checkReady = setInterval(async () => {
      const ready = await checkBackendHealth();
      if (ready) {
        clearInterval(checkReady);
        await notifyBackendOfDriverContext();
      }
    }, 1000);
  });

  let lastSampleTime = 0;
  const SAMPLE_THROTTLE = 33; // ~30Hz for smooth visualizations
  const GAME_FRAME_THROTTLE = 50; // 20Hz per-game frame relay to renderer
  const lastGameFrameEmit = {};

  // Listen for telemetry packets and state from backend
  backend.on('message', async (msg) => {
    try {
      const activeGame = (currentActiveGame || 'iracing').toLowerCase();

      // --- SOVEREIGN PROTOCOL v3: MISSION CONTROL ---
      if (msg.type === 'handshake') {
        const handshake = msg.data;
        const normalizedGame = (handshake.gameId && handshake.gameId !== 'system') ? handshake.gameId : activeGame;
        // Update Registry
        AdapterHealthRegistry.update(normalizedGame, handshake);

        // --- SOVEREIGN AUTO-SWITCH ---
        // If the backend signals a specific game that differs from what we think is active,
        // we force-update currentActiveGame to ensure telemetry naming channels align.
        if (normalizedGame !== 'system' && currentActiveGame !== normalizedGame) {
          console.log(`[Mission Control] 🎮 Sovereign Auto-Switch: ${currentActiveGame || 'none'} -> ${normalizedGame}`);
          currentActiveGame = normalizedGame;
          broadcastToRenderers('registry:update', {});
        }

        // Update Global Map (satisfies watchdog)
        broadcastSimStatusUpdate(normalizedGame, { handshake, running: true });

        // Clear initial abort sequence
        if (backendProcess && backendProcess._handshakeTimeout) {
          clearTimeout(backendProcess._handshakeTimeout);
        }

        broadcastToRenderers('handshake:received', { game: normalizedGame, handshake });
        return;
      }

      if (msg.type === 'handshake:heartbeat') {
        AdapterHealthRegistry.recordHeartbeat(activeGame);
        return;
      }

      if (msg.type === 'handshake:update') {
        const update = msg.data;
        if (AdapterHealthRegistry.sims[activeGame]) {
          AdapterHealthRegistry.sims[activeGame].handshake.ready = update.ready;
          broadcastToRenderers('handshake:update', { game: activeGame, ready: update.ready });
        }
        return;
      }

      if (msg.type === 'telemetry:sample') {
        AdapterHealthRegistry.incrementTelemetry(activeGame);
        const adapter = adapterManager?.getAdapter(activeGame === 'iracing' ? 'IRacing' : activeGame.toUpperCase());
        if (adapter && adapter.isRunning) {
          adapter.processPacket(msg.data);
        }

        // Throttled relay to UI for live dashboard status
        const now = Date.now();
        if (now - lastSampleTime > SAMPLE_THROTTLE) {
          lastSampleTime = now;
          broadcastToRenderers(IPC_CHANNELS.TELEMETRY_UPDATE, msg.data);
          // Broadcast on namespaced channel (e.g., iracing:telemetryFrame or pmr:telemetryFrame)
          broadcastToRenderers(`${activeGame}:telemetryFrame`, msg.data);
        }
      } else if (msg.type === 'telemetry:sessionInfo') {
        broadcastToRenderers(IPC_CHANNELS.TELEMETRY_SESSION_INFO, msg.data);
        handleSessionInfo(msg.data);
      } else if (msg.type === 'session:context') {
        // Full Cathedral Context Update
        const target = msg.data.meta?.game || msg.data.game || activeGame;
        if (Math.random() < 0.02) {
          console.log(`[Main] ctx->renderer target=${target} laps=${msg.data?.lap?.totalLapsComplete ?? 'n/a'} current=${msg.data?.lap?.currentLap ?? 'n/a'}`);
        }
        broadcastToRenderers(`${target}:sessionContext`, msg.data);

        // Force establish link if context is flowing
        if (SIM_STATUS[activeGame] && !SIM_STATUS[activeGame].connected) {
          SIM_STATUS[activeGame].connected = true;
          broadcastToRenderers('handshake:connected', { game: activeGame });
        }
      } else if (msg.type === 'telemetry:standings') {
        broadcastToRenderers(`${activeGame}:standings`, msg.data);
      } else if (msg.type === 'telemetry:state') {
        broadcastToRenderers(IPC_CHANNELS.ADAPTER_STATUS_CHANGE, {
          ...msg.data,
          lastUpdate: Date.now()
        });
      } else if (msg.type === 'telemetry:lapCompleted') {
        console.log(`[Main] 🏁 LAP COMPLETE received: lap=${msg.data?.lapNumber} time=${msg.data?.lapTime}ms sectors=[${msg.data?.sectors?.map(s => (s/1000).toFixed(3)).join(', ')}]`);
        handleLapCompleted(msg.data);
        // Also broadcast on namespaced channel
        broadcastToRenderers(`${activeGame}:lapComplete`, msg.data);
      } else if (msg.type === 'telemetry:corners') {
        const cornerCount = msg.data?.corners?.length || 0;
        const sampleCorner = msg.data?.corners?.[0];
        console.log(`[Main] 🔄 CORNERS received: lap=${msg.data?.lapNumber} count=${cornerCount} sample=${sampleCorner ? `${sampleCorner.id}: entry=${sampleCorner.entrySpeed?.toFixed(0)}km/h` : 'none'}`);
        broadcastToRenderers(`${activeGame}:corners`, msg.data);
      } else if (msg.type === 'iracing:cornerPerformance') {
        broadcastToRenderers(`${activeGame}:cornerPerformance`, msg.data);
      } else if (msg.type === 'iracing:cornerTimelines') {
        console.log(`[Main] 🧠 CORNER TIMELINES received: count=${msg.data?.timelines?.length || msg.data?.length || 0}`);
        broadcastToRenderers(`${activeGame}:cornerTimelines`, msg.data);
      } else if (msg.type === 'iracing:coachingHooks') {
        console.log(`[Main] 🎯 COACHING HOOKS received: count=${msg.data?.hooks?.length || msg.data?.length || 0}`);
        broadcastToRenderers(`${activeGame}:coachingHooks`, msg.data);
      } else if (msg.type === 'telemetry:ffb:clipping') {
        broadcastToRenderers(`${activeGame}:ffb:clipping`, msg.data);
      } else if (msg.type === 'driver:skillUpdated') {
        broadcastToRenderers(`${activeGame}:driverSkillUpdated`, msg.data);
      } else if (msg.type === 'driver:updated') {
        console.log(`[Main] 👤 DRIVER UPDATED: laps=${msg.data?.history?.totalLaps}, avgScore=${msg.data?.history?.avgOverallScore}`);
        broadcastToRenderers(`${activeGame}:driverUpdated`, msg.data);
      } else if (msg.type === 'driver:progressionUpdate') {
        broadcastToRenderers(`${activeGame}:driverProgressionUpdated`, msg.data);
      } else if (msg.type === 'telemetry:frame') {
        // Universal Cathedral Frame
        AdapterHealthRegistry.incrementTelemetry(activeGame);
        AdapterHealthRegistry.recordHeartbeat(activeGame);

        const frameSource = msg.data.game || msg.data.source || activeGame;
        const now = Date.now();
        const lastGameEmit = lastGameFrameEmit[frameSource] || 0;
        if (now - lastGameEmit > GAME_FRAME_THROTTLE) {
          lastGameFrameEmit[frameSource] = now;
          // Debug: Check if currentLap exists in frame
          if (Math.random() < 0.005) {
            console.log(`[Main] Frame fields: currentLap=${msg.data?.currentLap}, position.lap=${msg.data?.position?.lap}`);
          }
          broadcastToRenderers(`${frameSource}:telemetryFrame`, slimTelemetryFrame(msg.data));
        }

        // Handle Handshake State: First Pulse Detection
        if (SIM_STATUS[activeGame]?.handshake && !SIM_STATUS[activeGame]?.connected) {
          SIM_STATUS[activeGame].connected = true;
          console.log(`[Main] 📡 First pulse received for ${activeGame}. Sovereign Link Established.`);
          broadcastToRenderers('handshake:connected', { game: activeGame });
        }

        // 🛡️ CATHEDRAL FIREWALL: Safe Packet Inspection
        if (isSuspectFrame(msg.data)) {
          // Block truly broken frames but log intermittently for debugging
          if (Math.random() < 0.1) console.log(`[Main] 🛡️ BLOCKED: Suspect Frame. Keys: ${Object.keys(msg.data).join(', ')}`);
        } else {
          // Allow valid Sovereign OR Legacy frames
          if (Math.random() < 0.01) console.log(`[Main] 📡 Relaying Frame: ${activeGame}`);

          // Throttled relay to UI
          const nowSample = Date.now();
          if (nowSample - lastSampleTime > SAMPLE_THROTTLE) {
            lastSampleTime = nowSample;
            broadcastToRenderers(IPC_CHANNELS.TELEMETRY_UPDATE, msg.data);
          }
        }
      } else if (msg.type === 'analysis:setupResult') {
        broadcastToRenderers(IPC_CHANNELS.ANALYSIS_SETUP_RESULT, msg.data);
        broadcastToRenderers(`${activeGame}:analysisUpdated`, msg.data);
      } else if (msg.type === 'ai:adviceGenerated') {
        broadcastToRenderers(IPC_CHANNELS.AI_ADVICE_GENERATED, msg.data);
      } else if (msg.type === 'voice:speak') {
        broadcastToRenderers(IPC_CHANNELS.VOICE_SPEAK, msg.data);
      } else if (msg.type === 'pitchief:message') {
        broadcastToRenderers('pitchief:message', msg.data);
      } else if (msg.type === 'pitchief:standings') {
        broadcastToRenderers('pitchief:standings', msg.data);
      } else if (msg.type === 'pitchief:hazards') {
        broadcastToRenderers('pitchief:hazards', msg.data);
      } else if (msg.type === 'sacred-stream:update') {
        broadcastToRenderers('sacred-stream:update', msg.data);
        broadcastToRenderers(`${activeGame}:sacredStream`, msg.data);
      } else if (msg.type === 'telemetry:aiCoaching') {
        broadcastToRenderers(IPC_CHANNELS.AI_COACHING_UPDATE, msg.data);
        broadcastToRenderers(`${activeGame}:aiCoaching`, msg.data);
      } else if (msg.type === 'telemetry:replayFrame') {
        broadcastToRenderers('telemetry:replayFrame', msg.data);
      } else if (msg.type === 'automation:sap:event') {
        broadcastToRenderers('automation:sap:event', msg.data);
      } else if (msg.type === 'automation:rlc:stage') {
        broadcastToRenderers('automation:rlc:stage', msg.data);
      } else if (msg.type && msg.type.startsWith('strategy:')) {
        broadcastToRenderers(msg.type, msg.data);
      }
    } catch (err) {
      console.error('[Main] Error handling backend message:', err?.message || err);
    }
  });
}

/**
 * Handle session info from backend to ensure we have a DB session
 * 
 * IMPORTANT: iRacing sessions are defined by SessionID/SubSessionID from the sim.
 * A single session = one continuous run without exiting to UI.
 * Multiple laps belong to the SAME session until the user exits and rejoins.
 */
async function handleSessionInfo(info) {
  if (!adapterManager || !info) return;

  const trackName = info.trackName || info.TrackName || 'Unknown Track';
  const carName = info.carName || info.CarName || 'Unknown Car';
  
  // Use iRacing's actual SessionID/SubSessionID as the stable session identifier
  // This only changes when you actually start a new session (exit to UI and rejoin)
  const iRacingSessionId = info.SubSessionID || info.SessionID || info.sessionId;

  const activeAdapter = adapterManager.getAdapters().find(a => a.isRunning);

  if (activeAdapter) {
    const current = activeAdapter.currentSession;
    
    // Only create a new DB session if:
    // 1. No current session exists, OR
    // 2. The iRacing SessionID has actually changed (user started a new sim session)
    const sessionIdChanged = iRacingSessionId && current?.iRacingSessionId && 
                             current.iRacingSessionId !== iRacingSessionId;
    
    if (!current || sessionIdChanged) {
      console.log(`[Main] 🏎️ NEW SESSION DETECTED: ${trackName} | ${carName} | iRacing ID: ${iRacingSessionId}`);
      await activeAdapter.createSession({
        trackName: trackName,
        carModel: carName,
        sessionType: info.sessionType || `${activeAdapter.gameCode} Session`,
        iRacingSessionId: iRacingSessionId, // Store iRacing's session ID for tracking
      });
    } else if (current.trackName !== trackName || current.carModel !== carName) {
      // Track/car changed but same iRacing session - just update the existing session
      console.log(`[Main] 🔄 Session context updated: ${trackName} | ${carName} (same iRacing session)`);
      // Optionally update the current session's track/car if they swap mid-session
      if (activeAdapter.sessionRepository) {
        await activeAdapter.sessionRepository.update(current.sessionId, {
          trackName,
          carModel: carName,
        });
        activeAdapter.currentSession.trackName = trackName;
        activeAdapter.currentSession.carModel = carName;
      }
    }
    // If nothing changed, don't create a new session - laps will be added to the current one
  }
}

/**
 * Handle lap completion - Persist to DB and broadcast
 */
async function handleLapCompleted(lapEvent) {
  if (!adapterManager) return;

  const steamManager = require('./steam/SteamManager.cjs');
  const activeAdapter = adapterManager.getAdapters().find(a => a.isRunning);

  // Map backend lap to repository format
  const lapData = {
    sessionId: activeAdapter?.currentSession?.sessionId || lapEvent.sessionId || 'cathedral_auto_session',
    steamId: steamManager.currentUser?.steamid || lapEvent.driverId || null,
    lapNumber: lapEvent.lapNumber,
    lapTimeMs: lapEvent.lapTime,
    trackName: lapEvent.session?.trackName || lapEvent.session?.TrackName || activeAdapter?.currentSession?.trackName || '',
    carModel: lapEvent.session?.carName || lapEvent.session?.CarName || activeAdapter?.currentSession?.carModel || '',
    isValid: true,
    avgSpeed: lapEvent.aggregates?.avgSpeed || 0,
    maxSpeed: lapEvent.aggregates?.maxSpeed || 0,
    timestamp: new Date()
  };

  try {
    const saved = await adapterManager.lapRepository.insert(lapData);
    if (saved) {
      console.log(`[Main] ✅ Lap ${lapData.lapNumber} persisted to DB (Source: ${activeAdapter?.gameCode || 'Backend'})`);
    }
  } catch (err) {
    console.error('[Main] Failed to save lap:', err.message);
  }

  broadcastToRenderers(IPC_CHANNELS.TELEMETRY_LAP_COMPLETED, lapEvent);
}


app.whenReady().then(async () => {
  startBackend();

  // --- 🧭 Sovereign Boot Sequence: LMS Integration ---
  try {
    const onboardingService = require('./services/onboardingService.cjs');
    console.log('[BOOT] 🧭 Initiating LMS Discovery Sequence...');
    onboardingService.getSovereignStatus().then(status => {
      if (status.installed) {
        console.log(`[BOOT] 🧭 LMS CANONICAL PATH: ${status.path} (via ${status.method})`);
        console.log(`[BOOT] 🧭 AI MODALS READY: ${status.modals.length}`);
      } else {
        console.warn('[BOOT] 🧭 LMS NOT DETECTED. User attention required.');
      }
    });
  } catch (err) {
    console.error('[BOOT] 🧭 LMS Discovery failed:', err.message);
  }

  console.log('[Main] App ready, initializing UI...');

  // --- Pit Crew System: Auto-detect hardware at startup ---
  try {
    const { getHardwareProfile } = require('../shared/services/HardwareTier.cjs');
    const profile = await getHardwareProfile();
    global.hardwareProfile = profile;

    // Capture initial boot snapshot
    const SnapshotStore = require('../backend/services/DeviceSnapshotStore.cjs');
    await SnapshotStore.captureSnapshot('local_driver', profile);

    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`[Main] 🖥️  RIG DETECTED: ${profile.tierConfig.emoji} ${profile.tier} RANK`);
    console.log(`[Main]    Confidence: ${(profile.confidence * 100).toFixed(0)}%`);
    console.log(`[Main]    GPU: ${profile.info.gpu.model} (${profile.info.gpu.vramGb}GB VRAM)`);
    console.log(`[Main]    RAM: ${profile.info.ram.totalGb}GB ${profile.info.ram.type || ''}`);
    console.log(`[Main]    CPU: ${profile.info.cpu.model} (${profile.info.cpu.threads}T)`);
    console.log(`[Main]    🎮 Controller: ${profile.info.controllers?.summary || 'Not detected'}`);
    console.log('═══════════════════════════════════════════════════════════════');
  } catch (err) {
    console.warn('[Main] ⚠️ Hardware detection failed:', err.message);
  }

  // --- Pit Crew System: Init Orchestrator ---
  try {
    const Orchestrator = require('../backend/services/PitCrewOrchestrator.cjs');
    await Orchestrator.init();
    console.log('[Main] 🧠 Pit Crew Orchestrator initialized.');
  } catch (err) {
    console.warn('[Main] ⚠️ Orchestrator init failed:', err.message);
  }

  // Auto-detect Steam user from license early (Sync)
  try {
    const licenseService = require('./services/licenseService.cjs');
    const steamManager = require('./steam/SteamManager.cjs');
    const { fetchPlayerSummaries } = require('./steam/steamFetch.cjs');
    const result = licenseService.verifyLicense();
    if (result.valid && result.data.type === 'STEAM') {
      const steamId = result.data.steamId;

      // Set initial placeholder for instant redirect logic
      steamManager.currentUser = {
        steamid: steamId,
        personaname: 'Authenticated User',
        avatarfull: ''
      };
      console.log('[Main] 🗝️ Pre-loaded Steam user ID:', steamId);

      // Background refresh for real profile data
      const apiKey = process.env.STEAM_API_KEY || steamManager.config?.apiKey;
      if (apiKey) {
        fetchPlayerSummaries(apiKey, [steamId]).then(res => {
          if (res.ok && res.data.response.players.length > 0) {
            const player = res.data.response.players[0];
            steamManager.currentUser = player;
            console.log('[Main] ✅ Profile background-refreshed:', player.personaname);
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('steam:profile-refreshed', player);
            }
          }
        }).catch(err => console.warn('[Main] Profile refresh failed:', err.message));
      }
    }
  } catch (err) {
    console.warn('[Main] Early Steam auto-detect failed:', err.message);
  }

  // Register IPC handlers (now async to support dynamic imports)
  await registerIpcHandlers();

  // Create Custom Menu
  createApplicationMenu();

  // License check
  try {
    const licenseMod = await import('./services/licenseService.cjs');
    const licenseService = licenseMod.default || licenseMod;

    // Migration Step: Consolidate legacy settings into global.json
    await migrateLegacySettings();

    // Load and apply global config
    const configPath = path.join(process.cwd(), 'configs', 'global.json');
    if (fs.existsSync(configPath)) {
      try {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        const iracingConfig = {};
        if (config.auth?.iracingClientId) {
          iracingConfig.clientId = config.auth.iracingClientId;
        }
        if (config.iracing?.lapFilesPath) {
          iracingConfig.lapFilesPath = config.iracing.lapFilesPath;
        }
        if (Object.keys(iracingConfig).length > 0) {
          iracingManager.configure(iracingConfig);
          console.log('[Main] 🏁 iRacing configuration loaded from global.json:', iracingConfig);
        }
      } catch (e) { }
    }

    const result = licenseService.verifyLicense();
    console.log('[Main] License status:', result);
  } catch (err) {
    console.error('[Main] License check/migration failed:', err);
  }

  // Create window early so the UI shows quickly.
  createWindow();

  // Register global shortcuts for dev tools
  if (isDev) {
    globalShortcut.register('F12', () => {
      const focusedWindow = BrowserWindow.getFocusedWindow();
      if (focusedWindow) {
        focusedWindow.webContents.toggleDevTools();
      }
    });
    globalShortcut.register('CommandOrControl+Shift+I', () => {
      const focusedWindow = BrowserWindow.getFocusedWindow();
      if (focusedWindow) {
        focusedWindow.webContents.toggleDevTools();
      }
    });
    console.log('[Main] Dev shortcuts registered: F12 and Ctrl+Shift+I to toggle DevTools');
  }

  // Start back-end services after the window exists.
  await initializeDatabase();
  startHttpApi();

  await initializeTelemetryAdapters();
  iracingManager.initialize();

  // Start Smart Connector for automated sim detection
  try {
    const smartMod = await import('./adapters/SmartConnector.cjs');
    const smartConnector = smartMod.default || smartMod;

    // Listen for sim transitions and notify renderer + backend
    smartConnector.on('statusChange', (status) => {
      // Update main process state for correct frame routing
      if (status.activeSim) {
        currentActiveGame = status.activeSim.toLowerCase();
        console.log(`[Main] 🎮 SmartConnector set activeGame: ${currentActiveGame}`);

        // Notify backend to start telemetry for this game
        if (backendProcess) {
          backendProcess.postMessage({
            type: 'telemetry:start',
            data: { game: currentActiveGame }
          });
        }
      } else {
        currentActiveGame = null;
        if (backendProcess) {
          backendProcess.postMessage({ type: 'telemetry:stop', data: {} });
        }
      }

      if (mainWindow) {
        mainWindow.webContents.send(IPC_CHANNELS.ADAPTER_STATUS_CHANGE, status);
      }
    });

    // Wait for backend to be ready before engaging automated detection
    // ⚠️ AUTO-MONITORING DISABLED: Adapters should only start on manual launcher selection
    waitForBackendReady().then(ready => {
      if (ready) {
        smartConnector.startMonitoring();
        console.log('[Main] 🧠 Smart Connector engaged (auto-detection ON)');
      } else {
        console.error('[Main] ⚠️ Smart Connector inhibited - Backend never became ready');
      }
    });
  } catch (err) {
    console.error('[Main] Failed to start Smart Connector:', err);
  }

  // Initialize Steam Manager
  try {
    const steamMod = await import('./steam/SteamManager.cjs');
    const steamManager = steamMod.default || steamMod;
    steamManager.initialize();
    console.log('[Main] 🎮 Steam Manager initialized');
  } catch (err) {
    console.error('[Main] Failed to initialize Steam Manager:', err);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', async () => {
  console.log('[Main] App quitting, cleaning up...');

  // Unregister global shortcuts
  globalShortcut.unregisterAll();

  // ☠️ ORPHAN PROCESS PROTECTION
  // Explicitly kill the backend utility process to prevent zombies
  if (backendProcess) {
    try {
      console.log('[Main] Killing backend process (PID:', backendProcess.pid, ')...');
      backendProcess.kill();
      backendProcess = null;
    } catch (err) {
      console.error('[Main] Failed to kill backend process:', err);
    }
  }

  if (adapterManager) {
    try {
      await adapterManager.stopAll();
      console.log('[Main] Telemetry adapters stopped');
    } catch (error) {
      console.error('[Main] Error stopping adapters:', error);
    }
  }

  if (apiServerController) {
    try {
      await apiServerController.stop();
      console.log('[Main] API server stopped');
    } catch (error) {
      console.error('[Main] Error stopping API server:', error);
    }
  }

  try {
    const { getLegacyAdapterProxyManager } = require('./legacy/LegacyAdapterProxyManager.cjs');
    const legacyManager = getLegacyAdapterProxyManager();
    await legacyManager.stopAll();
    console.log('[Main] Legacy adapters stopped');
  } catch (err) {
    console.error('[Main] Error stopping legacy adapters:', err);
  }

  if (mongoService) {
    try {
      await mongoService.disconnect();
      console.log('[Main] Database disconnected');
    } catch (error) {
      console.error('[Main] Error disconnecting database:', error);
    }
  }
});

process.on('uncaughtException', async (error) => {
  console.error('[Main] Uncaught exception:', error);
  await sendErrorWebhook(`Uncaught exception: ${error?.message || error}`, 'CRITICAL');
});

process.on('unhandledRejection', async (reason, promise) => {
  const errorMsg = (reason instanceof Error) ? reason.stack : String(reason);
  console.error('[Main] Unhandled rejection at:', promise, 'reason:', reason);
  await sendErrorWebhook(`Unhandled rejection:\n\`\`\`\n${errorMsg.slice(0, 1500)}\n\`\`\``, 'CRITICAL');
});
// --- 🗝️ SNAPSHOT LOGGING HANDLER ---

ipcMain.handle(IPC_CHANNELS.TELEMETRY_LOG_SNAPSHOT, async (_event, payload) => {
  if (!payload) return { success: false, error: 'Empty payload' };

  try {
    const os = require('os');
    const baseDir = path.join(os.homedir(), 'DDRE-Telemetry-Logs');
    if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `telemetry-${timestamp}.json`;
    const filePath = path.join(baseDir, filename);

    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8');
    console.log(`[Main] Telemetry snapshot saved to ${filePath}`);

    return { success: true, path: filePath };
  } catch (err) {
    console.error('[Main] Failed to save telemetry snapshot:', err);
    return { success: false, error: err.message };
  }
});

/**
 * Notify backend process about driver context change
 * This now combines centralized global identity with real-time sim profile data.
 */
async function notifyBackendOfDriverContext() {
  if (backendProcess) {
    // --- Cathedral Law: Load config from MongoDB (tied to Steam ID), fallback to static file ---
    const steamManager = require('./steam/SteamManager.cjs');
    const currentUser = steamManager.currentUser;
    const steamId = currentUser?.steamid;
    
    let globalConfig = null;
    
    // Try MongoDB first (source of truth for authenticated users)
    if (steamId && mongoService) {
      try {
        const userSettingsRepository = require('./database/repositories/userSettingsRepository.cjs');
        const repo = userSettingsRepository(mongoService);
        globalConfig = await repo.get(steamId);
        console.log(`[Main] 📦 Loaded user config from MongoDB for Steam ID: ${steamId}`);
      } catch (e) {
        console.warn('[Main] ⚠️ Failed to load config from MongoDB:', e.message);
      }
    }
    
    // Fallback to static file if no MongoDB config
    if (!globalConfig) {
      const configPath = path.join(process.cwd(), 'configs', 'global.json');
      if (fs.existsSync(configPath)) {
        try {
          globalConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
          console.log('[Main] 📄 Loaded fallback config from static file');
        } catch (e) { }
      }
    }
    
    // Ensure defaults
    globalConfig = globalConfig || {
      voice: { enabled: true, apiKey: '', voiceId: '' },
      intelligence: { apiUrl: 'http://localhost:1234/v1', defaultModel: 'liquid/lfm2.5-1.2b', persona: 'Adrian Newey' },
      driver: { preferredName: '', gender: 'neutral', coachingMode: 'targeted' }
    };

    const iracingManager = require('./iracing/IRacingManager.cjs');
    const simContext = iracingManager.getDriverContext();

    // Unified context for the backend
    const context = {
      steamid: currentUser?.steamid || null,
      personaname: currentUser?.personaname || null,
      // Identity overrides from global config
      identity: globalConfig?.driver || {
        preferredName: '',
        gender: 'neutral'
      },
      // Real-time simulator profile
      profile: simContext?.profile || null,
      // Coaching parameters
      coaching: {
        mode: globalConfig?.driver?.coachingMode || simContext?.coachingMode || 'targeted',
        modeDescription: simContext?.coachingModeDescription || ''
      },
      lastUpdated: Date.now()
    };

    console.log('[Main] 🪪 Sending unified driver context to backend.');
    backendProcess.postMessage({ type: 'driver:context', data: context });
    
    // --- CRITICAL: Also send full global config to backend for voice/AI initialization ---
    if (globalConfig) {
      console.log('[Main] 🔊 Sending global config (voice/AI) to backend.');
      backendProcess.postMessage({ type: 'app:configureGlobal', data: globalConfig });
    }
  }
}

/**
 * Perform one-time migration of legacy settings to global.json
 */
async function migrateLegacySettings() {
  const configPath = path.join(process.cwd(), 'configs', 'global.json');
  let config = {
    voice: { enabled: true, apiKey: '', voiceId: '' },
    intelligence: { apiUrl: 'http://localhost:1234/v1', defaultModel: 'liquid/lfm2.5-1.2b', persona: 'Adrian Newey' },
    auth: { steamId: '', iracingClientId: '' },
    driver: { preferredName: '', gender: 'neutral', coachingMode: 'targeted' },
    games: {}
  };

  if (fs.existsSync(configPath)) {
    try {
      const saved = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      config = { ...config, ...saved };
    } catch (e) { }
  }

  let migrated = false;

  // 1. Migrate Steam ID from License Service
  if (!config.auth.steamId) {
    const licenseData = licenseService.getLicenseData();
    if (licenseData && licenseData.steamId) {
      config.auth.steamId = licenseData.steamId;
      console.log('[Migration] 🚂 Pulled Steam ID from license.dat');
      migrated = true;
    }
  }

  // 2. Migrate iRacing Client ID
  if (!config.auth.iracingClientId && iracingManager.config.clientId) {
    config.auth.iracingClientId = iracingManager.config.clientId;
    console.log('[Migration] 🏁 Pulled iRacing Client ID from legacy config');
    migrated = true;
  }

  if (migrated) {
    if (!fs.existsSync(path.dirname(configPath))) {
      fs.mkdirSync(path.dirname(configPath), { recursive: true });
    }
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
    console.log('[Migration] ✅ Legacy settings consolidated into global.json');
  }
}

/**
 * Get the backend utility process
 */
function getBackendProcess() {
  return backendProcess;
}

module.exports = {
  notifyBackendOfDriverContext,
  getBackendProcess
};

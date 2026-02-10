const { contextBridge, ipcRenderer } = require('electron');
// IPC channels - using CommonJS version
const IPC_CHANNELS = require('./ipcChannels.cjs');

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Launcher status helpers
  launcher: {
    getSimStatus: () => ipcRenderer.invoke('launcher:getSimStatus'),
    getHealth: () => ipcRenderer.invoke('launcher:getHealth'),
    onSimStatus: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('sim:status', handler);
      return () => ipcRenderer.removeListener('sim:status', handler);
    },
  },
  // ... existing APIs ...
  // Academy Coaching APIs
  academy: {
    getRecommendation: (driverId) => ipcRenderer.invoke('academy:getRecommendation', driverId),
    completeDrill: (driverId, moduleId) => ipcRenderer.invoke('academy:completeDrill', driverId, moduleId),
    getModuleLibrary: () => ipcRenderer.invoke('academy:getModuleLibrary'),
    getMasteryState: (driverId) => ipcRenderer.invoke('academy:getMasteryState', driverId),
    getDrillHistory: (driverId) => ipcRenderer.invoke('academy:getDrillHistory', driverId),
    getNarrative: (driverId) => ipcRenderer.invoke('academy:getNarrative', driverId),
    onNarrativeReady: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('academy:narrativeReady', handler);
      return () => ipcRenderer.removeListener('academy:narrativeReady', handler);
    }
  },
  // Database Operations
  db: {
    query: (collection, query) => ipcRenderer.invoke(IPC_CHANNELS.DB_QUERY, collection, query),
    insert: (collection, data) => ipcRenderer.invoke(IPC_CHANNELS.DB_INSERT, collection, data),
    update: (collection, query, update) => ipcRenderer.invoke(IPC_CHANNELS.DB_UPDATE, collection, query, update),
    delete: (collection, query) => ipcRenderer.invoke(IPC_CHANNELS.DB_DELETE, collection, query),
    getStatus: () => ipcRenderer.invoke(IPC_CHANNELS.DB_STATUS),
  },

  // Session Management
  sessions: {
    create: (sessionData) => ipcRenderer.invoke(IPC_CHANNELS.SESSION_CREATE, sessionData),
    get: (sessionId) => ipcRenderer.invoke(IPC_CHANNELS.SESSION_GET, sessionId),
    list: (filters) => ipcRenderer.invoke(IPC_CHANNELS.SESSION_LIST, filters),
    update: (sessionId, updates) => ipcRenderer.invoke(IPC_CHANNELS.SESSION_UPDATE, sessionId, updates),
    delete: (sessionId) => ipcRenderer.invoke(IPC_CHANNELS.SESSION_DELETE, sessionId),
  },

  // Lap Operations
  laps: {
    insert: (lapData) => ipcRenderer.invoke(IPC_CHANNELS.LAP_INSERT, lapData),
    get: (lapId) => ipcRenderer.invoke(IPC_CHANNELS.LAP_GET, lapId),
    list: (filters) => ipcRenderer.invoke(IPC_CHANNELS.LAP_LIST, filters),
    getBest: (trackName, filters) => ipcRenderer.invoke(IPC_CHANNELS.LAP_GET_BEST, trackName, filters),
    compare: (lapId1, lapId2) => ipcRenderer.invoke(IPC_CHANNELS.LAP_COMPARE, lapId1, lapId2),
    getLastSectors: (gameId) => ipcRenderer.invoke('lap:getLastSectors', gameId),
  },

  // Telemetry Operations
  telemetry: {
    insert: (telemetryData) => ipcRenderer.invoke(IPC_CHANNELS.TELEMETRY_INSERT, telemetryData),
    get: (filters) => ipcRenderer.invoke(IPC_CHANNELS.TELEMETRY_GET, filters),
    subscribe: (callback) => {
      const subscription = (_event, data) => callback(data);
      ipcRenderer.on(IPC_CHANNELS.TELEMETRY_UPDATE, subscription);
      return () => ipcRenderer.removeListener(IPC_CHANNELS.TELEMETRY_UPDATE, subscription);
    },
  },

  // Telemetry Adapter Control
  adapters: {
    start: (game) => ipcRenderer.invoke('adapter:start', game),
    stop: (game) => ipcRenderer.invoke('adapter:stop', game),
    status: (game) => ipcRenderer.invoke('adapter:status', game),
    list: () => ipcRenderer.invoke('adapter:list'),
    statsAll: () => ipcRenderer.invoke('adapter:stats:all'),
    startAll: () => ipcRenderer.invoke('adapter:start:all'),
    stopAll: () => ipcRenderer.invoke('adapter:stop:all'),
  },

  // Dashboard Management
  dashboards: {
    list: () => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_LIST),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_GET, id),
    upsert: (data) => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_UPSERT, data),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.DASHBOARD_DELETE, id),
  },

  // Legacy Telemetry Adapter Control (proxy to legacy WS/HTTP servers)
  legacyAdapters: {
    list: () => ipcRenderer.invoke('legacyAdapter:list'),
    start: (id) => ipcRenderer.invoke('legacyAdapter:start', id),
    stop: (id) => ipcRenderer.invoke('legacyAdapter:stop', id),
    status: (id) => ipcRenderer.invoke('legacyAdapter:status', id),
    statsAll: () => ipcRenderer.invoke('legacyAdapter:statsAll'),
    stopAll: () => ipcRenderer.invoke('legacyAdapter:stopAll'),
  },

  // Local LLM
  llm: {
    getConfig: () => ipcRenderer.invoke('llm:getConfig'),
    updateConfig: (config) => ipcRenderer.invoke('llm:updateConfig', config),
    getProviders: () => ipcRenderer.invoke('llm:getProviders'),
    testConnection: () => ipcRenderer.invoke('llm:testConnection'),
    getModels: () => ipcRenderer.invoke('llm:getModels'),
    chat: (messages, options) => ipcRenderer.invoke('llm:chat', messages, options),
  },

  system: {
    getHardwareProfile: () => ipcRenderer.invoke('system:getHardwareProfile'),
    getLiveMetrics: () => ipcRenderer.invoke('system:getLiveMetrics'),
    getRigHistory: () => ipcRenderer.invoke('system:getRigHistory'),
    getRigAchievements: () => ipcRenderer.invoke('system:getRigAchievements'),
  },

  pitcrew: {
    getRecommendedConfig: () => ipcRenderer.invoke('pitcrew:getRecommendedConfig'),
    getRoster: () => ipcRenderer.invoke('pitcrew:getRoster'),
    setRoster: (roster) => ipcRenderer.invoke('pitcrew:setRoster', roster),
    routeTask: (taskType) => ipcRenderer.invoke('pitcrew:routeTask', taskType),
    getActiveModelId: () => ipcRenderer.invoke('pitcrew:getActiveModelId'),
    getAvailableLocalModels: () => ipcRenderer.invoke('pitcrew:getAvailableLocalModels'),
  },

  // AI Local Advisor (High-Level Coaching Intelligence)
  aiAdvisor: {
    getAvailableModels: () => ipcRenderer.invoke('app:getAvailableModels'),
  },

  // 🤖 AUTOMATION BRIDGE (Universal Automation Framework)
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args), // Direct bridge for 'automation:command'
  
  automation: {
    setAhkEnabled: (enabled) => ipcRenderer.invoke('automation:setAhkEnabled', enabled),
    getAhkEnabled: () => ipcRenderer.invoke('automation:getAhkEnabled'),
    dispatch: (command, params) => ipcRenderer.invoke('automation:dispatch', { command, params }),
    getStatus: () => ipcRenderer.invoke('automation:get-status'),
  },

  coaching: {
    setVoiceEnabled: (enabled) => ipcRenderer.invoke('coaching:setVoiceEnabled', enabled),
    getVoiceEnabled: () => ipcRenderer.invoke('coaching:getVoiceEnabled'),
    // Pit Chief (The Organ Grinder) controls
    setPitChiefEnabled: (enabled) => ipcRenderer.invoke('coaching:setPitChiefEnabled', enabled),
    getPitChiefEnabled: () => ipcRenderer.invoke('coaching:getPitChiefEnabled'),
    getPitChiefStatus: () => ipcRenderer.invoke('coaching:getPitChiefStatus'),
    onDriverVoice: (transcription) => ipcRenderer.invoke('coaching:onDriverVoice', transcription),
    // Coaching mode (technique coaching toggle within Pit Chief)
    setCoachingMode: (enabled) => ipcRenderer.invoke('coaching:setCoachingMode', enabled),
    getCoachingMode: () => ipcRenderer.invoke('coaching:getCoachingMode'),
    // Pit Chief message stream (voice + text from the Organ Grinder)
    onPitChiefMessage: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('pitchief:message', handler);
      return () => ipcRenderer.removeListener('pitchief:message', handler);
    },
    // Pit Chief standings (live leaderboard - team names, fastest laps)
    onPitChiefStandings: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('pitchief:standings', handler);
      return () => ipcRenderer.removeListener('pitchief:standings', handler);
    },
    // Pit Chief hazards (incident awareness - cars off track, yellows)
    onPitChiefHazards: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('pitchief:hazards', handler);
      return () => ipcRenderer.removeListener('pitchief:hazards', handler);
    },
  },

  // Direct access for RigProfile and other components
  getHardwareProfile: () => ipcRenderer.invoke('system:getHardwareProfile'),
  getLiveMetrics: () => ipcRenderer.invoke('system:getLiveMetrics'),
  getRigHistory: () => ipcRenderer.invoke('system:getRigHistory'),
  getRigAchievements: () => ipcRenderer.invoke('system:getRigAchievements'),
  getActiveModelId: () => ipcRenderer.invoke('pitcrew:getActiveModelId'),

  hardware: {
    start: () => ipcRenderer.invoke('hardware:start'),
    stop: () => ipcRenderer.invoke('hardware:stop'),
    getOverlay: () => ipcRenderer.invoke('hardware:getOverlay'),
  },

  // App Operations
  app: {
    getPath: (name) => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_PATH, name),
    getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION),
    quit: () => ipcRenderer.invoke(IPC_CHANNELS.APP_QUIT),
  },



  // Saved Work
  savedWork: {
    create: (payload) => ipcRenderer.invoke(IPC_CHANNELS.SAVED_WORK_CREATE, payload),
    list: (options) => ipcRenderer.invoke(IPC_CHANNELS.SAVED_WORK_LIST, options),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.SAVED_WORK_GET, id),
    update: (id, updates) => ipcRenderer.invoke(IPC_CHANNELS.SAVED_WORK_UPDATE, id, updates),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.SAVED_WORK_DELETE, id),
    duplicate: (id, options) => ipcRenderer.invoke(IPC_CHANNELS.SAVED_WORK_DUPLICATE, id, options),
  },

  // Replay Sync
  replaySync: {
    create: (payload) => ipcRenderer.invoke(IPC_CHANNELS.REPLAY_SYNC_CREATE, payload),
    list: (options) => ipcRenderer.invoke(IPC_CHANNELS.REPLAY_SYNC_LIST, options),
    get: (id) => ipcRenderer.invoke(IPC_CHANNELS.REPLAY_SYNC_GET, id),
    update: (id, updates) => ipcRenderer.invoke(IPC_CHANNELS.REPLAY_SYNC_UPDATE, id, updates),
    delete: (id) => ipcRenderer.invoke(IPC_CHANNELS.REPLAY_SYNC_DELETE, id),
    duplicate: (id, options) => ipcRenderer.invoke(IPC_CHANNELS.REPLAY_SYNC_DUPLICATE, id, options),
  },

  // Steam Operations
  steam: {
    login: () => ipcRenderer.invoke(IPC_CHANNELS.STEAM_LOGIN),
    getProfile: () => ipcRenderer.invoke(IPC_CHANNELS.STEAM_GET_PROFILE),
    getGames: (steamId) => ipcRenderer.invoke(IPC_CHANNELS.STEAM_GET_GAMES, steamId),
    getAchievements: (appId, steamId) => ipcRenderer.invoke(IPC_CHANNELS.STEAM_GET_ACHIEVEMENTS, appId, steamId),
    setUser: (user) => ipcRenderer.invoke(IPC_CHANNELS.STEAM_SET_USER, user),
  },

  // iRacing Operations
  iracing: {
    // Authentication
    loginLegacy: (email, password) => ipcRenderer.invoke(IPC_CHANNELS.IRACING_LOGIN_LEGACY, { email, password }),
    loginOAuth: () => ipcRenderer.invoke(IPC_CHANNELS.IRACING_LOGIN_OAUTH),
    getProfile: () => ipcRenderer.invoke(IPC_CHANNELS.IRACING_GET_PROFILE),
    logout: () => ipcRenderer.invoke(IPC_CHANNELS.IRACING_LOGOUT),
    getConfig: () => ipcRenderer.invoke(IPC_CHANNELS.IRACING_GET_CONFIG || 'iracing:getConfig'),
    configure: (config) => ipcRenderer.invoke(IPC_CHANNELS.IRACING_CONFIGURE, config),
    getCareerStats: () => ipcRenderer.invoke('iracing:getCareerStats'),
    getMemberSummary: () => ipcRenderer.invoke('iracing:getMemberSummary'),

    // Session Context API
    getContext: () => ipcRenderer.invoke('iracing:getContext'),
    setCoachingMode: (mode) => ipcRenderer.invoke('iracing:setCoachingMode', mode),

    // Event Subscriptions (returns unsubscribe function)
    onTelemetryFrame: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:telemetryFrame', handler);
      return () => ipcRenderer.removeListener('iracing:telemetryFrame', handler);
    },
    onSessionContext: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:sessionContext', handler);
      return () => ipcRenderer.removeListener('iracing:sessionContext', handler);
    },
    onLapComplete: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:lapComplete', handler);
      return () => ipcRenderer.removeListener('iracing:lapComplete', handler);
    },
    onCorners: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:corners', handler);
      return () => ipcRenderer.removeListener('iracing:corners', handler);
    },
    onCornerPerformance: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:cornerPerformance', handler);
      return () => ipcRenderer.removeListener('iracing:cornerPerformance', handler);
    },
    onCornerTimelines: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:cornerTimelines', handler);
      return () => ipcRenderer.removeListener('iracing:cornerTimelines', handler);
    },
    onCoachingHooks: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:coachingHooks', handler);
      return () => ipcRenderer.removeListener('iracing:coachingHooks', handler);
    },
    onAnalysisUpdated: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:analysisUpdated', handler);
      return () => ipcRenderer.removeListener('iracing:analysisUpdated', handler);
    },
    onFFBClipping: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:ffb:clipping', handler);
      return () => ipcRenderer.removeListener('iracing:ffb:clipping', handler);
    },
    onDriverSkillUpdated: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:driverSkillUpdated', handler);
      return () => ipcRenderer.removeListener('iracing:driverSkillUpdated', handler);
    },
    onDriverProgressionUpdated: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:driverProgressionUpdated', handler);
      return () => ipcRenderer.removeListener('iracing:driverProgressionUpdated', handler);
    },
    onDriverUpdated: (callback) => {
      const handler = (_event, data) => callback(data);
      ipcRenderer.on('iracing:driverUpdated', handler);
      return () => ipcRenderer.removeListener('iracing:driverUpdated', handler);
    },
  },

  // Generic Live Telemetry (Cathedral Golden Path)
  liveTelemetry: {
    getContext: (gameId) => ipcRenderer.invoke(`${gameId.toLowerCase()}:getContext`),
    setCoachingMode: (gameId, mode) => ipcRenderer.invoke(`${gameId.toLowerCase()}:setCoachingMode`, mode),
    onFrame: (gameId, callback) => {
      const channel = `${gameId.toLowerCase()}:telemetryFrame`;
      const handler = (_event, data) => callback(data);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    onContext: (gameId, callback) => {
      const channel = `${gameId.toLowerCase()}:sessionContext`;
      const handler = (_event, data) => callback(data);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    onLapComplete: (gameId, callback) => {
      const channel = `${gameId.toLowerCase()}:lapComplete`;
      const handler = (_event, data) => callback(data);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    onCorners: (gameId, callback) => {
      const channel = `${gameId.toLowerCase()}:corners`;
      const handler = (_event, data) => callback(data);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    onAnalysisUpdated: (gameId, callback) => {
      const channel = `${gameId.toLowerCase()}:analysisUpdated`;
      const handler = (_event, data) => callback(data);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    onAiCoaching: (gameId, callback) => {
      const channel = `${gameId.toLowerCase()}:aiCoaching`;
      const handler = (_event, data) => callback(data);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    },
    onStandings: (gameId, callback) => {
      const channel = `${gameId.toLowerCase()}:standings`;
      const handler = (_event, data) => callback(data);
      ipcRenderer.on(channel, handler);
      return () => ipcRenderer.removeListener(channel, handler);
    }
  },

  // Backend Health & Restart Control
  backend: {
    health: () => ipcRenderer.invoke('backend:health'),
    restart: () => ipcRenderer.invoke('backend:restart'),
  },

  // Setup Timeline (Phase 6: Chronicle)
  setupTimeline: {
    record: (eventData) => ipcRenderer.invoke('setupTimeline:record', eventData),
    getSessionTimeline: (sessionId, options) => ipcRenderer.invoke('setupTimeline:getSession', sessionId, options),
    getDriverTimeline: (steamId, options) => ipcRenderer.invoke('setupTimeline:getDriver', steamId, options),
    getTrackCarTimeline: (trackName, carName, options) => ipcRenderer.invoke('setupTimeline:getTrackCar', trackName, carName, options),
    analyzePatterns: (sessionId) => ipcRenderer.invoke('setupTimeline:analyzePatterns', sessionId),
    getDNAInsights: (steamId) => ipcRenderer.invoke('setupTimeline:getDNAInsights', steamId),
    deleteSession: (sessionId) => ipcRenderer.invoke('setupTimeline:deleteSession', sessionId),
  },

  // DNA Analysis (Phase 7: Session-based DNA)
  dna: {
    getSnapshots: (steamId, limit) => ipcRenderer.invoke('dna:getSnapshots', steamId, limit),
    updateSnapshot: (sessionId, dnaSnapshot) => ipcRenderer.invoke('dna:updateSnapshot', sessionId, dnaSnapshot),
  },

  // Session-to-Score Pipeline: Driver Scores
  scores: {
    getPerGame: (driverId) => ipcRenderer.invoke('scores:getPerGame', driverId),
  },

  // Global Switchboard Stats (Cross-Sim Aggregation)
  stats: {
    getSwitchboardStats: (driverId) => ipcRenderer.invoke('stats:getSwitchboardStats', driverId),
  },

  // Outlap Coaching (Track Whisper)
  outlap: {
    getState: () => ipcRenderer.invoke('outlap:getState'),
    setThresholds: (thresholds) => ipcRenderer.invoke('outlap:setThresholds', thresholds),
    configureLLM: (config) => ipcRenderer.invoke('outlap:configureLLM', config),
    clearPhrases: () => ipcRenderer.invoke('outlap:clearPhrases'),
  },

  // Telemetry Diagnostics & Compliance (Phase 10)
  diagnostics: {
    runAudit: () => ipcRenderer.invoke('diagnostics:runAudit'),
  },

  // Steam Authentication
  steam: {
    authPopup: () => ipcRenderer.invoke('steam:auth-popup'),
    getProfile: () => ipcRenderer.invoke('steam:getProfile'),
  },

  // Generic invoke for any IPC channel (use sparingly)
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),

  // Event Listeners
  on: (channel, callback) => {
    const validChannels = [
      IPC_CHANNELS.TELEMETRY_UPDATE,
      IPC_CHANNELS.TELEMETRY_SESSION_INFO,
      IPC_CHANNELS.SESSION_UPDATE_EVENT,
      IPC_CHANNELS.DB_STATUS_CHANGE,
      IPC_CHANNELS.ADAPTER_STATUS_CHANGE,
      'handshake:received',
      'handshake:update',
      'handshake:connected',
      'handshake:failed',
      'handshake:timeout',
      'steam:auth-success',
      'steam:auth-error',
      IPC_CHANNELS.ANALYSIS_SETUP_RESULT,
      IPC_CHANNELS.AI_ADVICE_GENERATED,
      IPC_CHANNELS.VOICE_SPEAK,
      IPC_CHANNELS.TELEMETRY_LAP_COMPLETED,
      'telemetry:replayFrame',
      'hardware:update',
      'iracing:telemetryFrame',
      'iracing:sessionContext',
      'iracing:lapComplete',
      'iracing:corners',
      'iracing:cornerPerformance',
      'iracing:cornerTimelines',
      'iracing:coachingHooks',
      'iracing:analysisUpdated',
      'iracing:ffb:clipping',
      'iracing:driverSkillUpdated',
      'iracing:driverProgressionUpdated',
      'iracing:driverProgressionUpdated',
      'registry:update',
      'telemetry:metadata',
      'acevo:telemetryFrame',
      'acevo:sessionContext',
      'sacred-stream:update',
      'acc:sacredStream',
      'ace:sacredStream',
      'acevo:sacredStream',
      'iracing:sacredStream',
      'lmu:sacredStream',
      'pmr:sacredStream',
      'rennsport:sacredStream',
      'pitchief:message',
      'pitchief:standings',
      'pitchief:hazards',
      // LMU Pit Stop & Race Control
      'telemetry:pitState',
      'telemetry:raceControl',
      'telemetry:liveDeltas',
      'lmu:pitState',
      'lmu:raceControl',
      'lmu:liveDeltas',
      'lmu:telemetryFrame',
      'lmu:sessionContext',
      'telemetry:trackMap',
      'lmu:trackMap',
      'telemetry:vehicleInfo',
      'lmu:vehicleInfo'
    ];

    if (validChannels.includes(channel)) {
      let lastCall = 0;
      const throttleMs = channel === IPC_CHANNELS.TELEMETRY_UPDATE ? 16 : 0; // ~60Hz throttle for telemetry

      const subscription = (_event, ...args) => {
        if (throttleMs > 0) {
          const now = Date.now();
          if (now - lastCall < throttleMs) return;
          lastCall = now;
        }

        // Call the user's callback with the data directly (not the IPC event object)
        // If there's only one arg, pass it directly; otherwise pass all args
        if (args.length === 1) {
          callback(args[0]);
        } else {
          callback(...args);
        }
      };

      ipcRenderer.on(channel, subscription);
      return () => ipcRenderer.removeListener(channel, subscription);
    }

    console.warn(`Invalid IPC channel: ${channel}`);
    return () => { };
  },

  off: (channel, callback) => {
    ipcRenderer.removeListener(channel, callback);
  },

  // Shell operations
  shell: {
    openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  },

  // Popout Window Management
  popoutWindow: {
    open: (type, data) => ipcRenderer.invoke('window:open-popout', { type, data }),
    getData: (popoutId) => ipcRenderer.invoke('window:get-popout-data', popoutId),
  },
});

// ------------------------------------------------------------------
// Expose 'electron' specifically for the license & setup UIs that 
// expect window.electron.invoke (Legacy compatibility)
// ------------------------------------------------------------------
contextBridge.exposeInMainWorld('electron', {
  invoke: (channel, ...args) => {
    // Optional: add channel validation if desired
    return ipcRenderer.invoke(channel, ...args);
  },
  on: (channel, callback) => {
    const subscription = (_event, ...args) => callback(_event, ...args);
    ipcRenderer.on(channel, subscription);
    return subscription;
  },
  removeListener: (channel, subscription) => {
    ipcRenderer.removeListener(channel, subscription);
  },
  off: (channel, callback) => {
    ipcRenderer.removeListener(channel, callback);
  },
  send: (channel, ...args) => {
    ipcRenderer.send(channel, ...args);
  }
});


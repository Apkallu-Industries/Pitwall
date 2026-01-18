import './preload.cjs';

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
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

  // Local LLM
  llm: {
    getConfig: () => ipcRenderer.invoke('llm:getConfig'),
    updateConfig: (config) => ipcRenderer.invoke('llm:updateConfig', config),
    getProviders: () => ipcRenderer.invoke('llm:getProviders'),
    testConnection: () => ipcRenderer.invoke('llm:testConnection'),
    getModels: () => ipcRenderer.invoke('llm:getModels'),
    chat: (messages, options) => ipcRenderer.invoke('llm:chat', messages, options),
  },

  // App Operations
  app: {
    getPath: (name) => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_PATH, name),
    getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION),
    quit: () => ipcRenderer.invoke(IPC_CHANNELS.APP_QUIT),
  },

  // Event Listeners
  on: (channel, callback) => {
    const validChannels = [
      IPC_CHANNELS.TELEMETRY_UPDATE,
      IPC_CHANNELS.SESSION_UPDATE_EVENT,
      IPC_CHANNELS.DB_STATUS_CHANGE,
    ];
    
    if (validChannels.includes(channel)) {
      const subscription = (_event, ...args) => callback(...args);
      ipcRenderer.on(channel, subscription);
      return () => ipcRenderer.removeListener(channel, subscription);
    }
    
    console.warn(`Invalid IPC channel: ${channel}`);
    return () => {};
  },

  // Remove listener
  off: (channel, callback) => {
    ipcRenderer.removeListener(channel, callback);
  },
});

// Note: we intentionally do NOT expose Node's `process` into the renderer.
// If you need app/platform info, add explicit, narrow IPC methods under `electronAPI.app`.

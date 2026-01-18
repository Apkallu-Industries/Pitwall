// IPC Channel Definitions
// Centralized channel names for type safety and consistency

const IPC_CHANNELS = {
  // Database Operations
  DB_QUERY: 'db:query',
  DB_INSERT: 'db:insert',
  DB_UPDATE: 'db:update',
  DB_DELETE: 'db:delete',
  DB_STATUS: 'db:status',

  // Session Management
  SESSION_CREATE: 'session:create',
  SESSION_GET: 'session:get',
  SESSION_LIST: 'session:list',
  SESSION_UPDATE: 'session:update',
  SESSION_DELETE: 'session:delete',

  // Lap Operations
  LAP_INSERT: 'lap:insert',
  LAP_GET: 'lap:get',
  LAP_LIST: 'lap:list',
  LAP_GET_BEST: 'lap:getBest',
  LAP_COMPARE: 'lap:compare',

  // Telemetry Operations
  TELEMETRY_INSERT: 'telemetry:insert',
  TELEMETRY_GET: 'telemetry:get',
  TELEMETRY_STREAM: 'telemetry:stream',
  TELEMETRY_SUBSCRIBE: 'telemetry:subscribe',
  TELEMETRY_UNSUBSCRIBE: 'telemetry:unsubscribe',

  // Events (Main -> Renderer)
  TELEMETRY_UPDATE: 'telemetry:update',
  TELEMETRY_SESSION_INFO: 'telemetry:sessionInfo',
  SESSION_UPDATE_EVENT: 'session:updated',
  DB_STATUS_CHANGE: 'db:statusChange',
  ADAPTER_STATUS_CHANGE: 'adapter:statusChange',

  // App Operations
  APP_GET_PATH: 'app:getPath',
  APP_GET_VERSION: 'app:getVersion',
  APP_QUIT: 'app:quit',

  // Saved Work
  SAVED_WORK_CREATE: 'savedWork:create',
  SAVED_WORK_LIST: 'savedWork:list',
  SAVED_WORK_GET: 'savedWork:get',
  SAVED_WORK_UPDATE: 'savedWork:update',
  SAVED_WORK_DELETE: 'savedWork:delete',
  SAVED_WORK_DUPLICATE: 'savedWork:duplicate',

  // Replay Sync
  REPLAY_SYNC_CREATE: 'replaySync:create',
  REPLAY_SYNC_LIST: 'replaySync:list',
  REPLAY_SYNC_GET: 'replaySync:get',
  REPLAY_SYNC_UPDATE: 'replaySync:update',
  REPLAY_SYNC_DELETE: 'replaySync:delete',
  REPLAY_SYNC_DUPLICATE: 'replaySync:duplicate',

  // Dashboards
  DASHBOARD_LIST: 'dashboard:list',
  DASHBOARD_GET: 'dashboard:get',
  DASHBOARD_UPSERT: 'dashboard:upsert',
  DASHBOARD_DELETE: 'dashboard:delete',

  // Steam Operations
  STEAM_LOGIN: 'steam:login',
  STEAM_GET_PROFILE: 'steam:getProfile',
  STEAM_GET_GAMES: 'steam:getGames',
  STEAM_GET_ACHIEVEMENTS: 'steam:getAchievements',
  STEAM_SET_USER: 'steam:setUser',

  // iRacing Operations
  IRACING_LOGIN_LEGACY: 'iracing:loginLegacy',
  IRACING_LOGIN_OAUTH: 'iracing:loginOAuth',
  IRACING_GET_PROFILE: 'iracing:getProfile',
  IRACING_LOGOUT: 'iracing:logout',
  IRACING_CONFIGURE: 'iracing:configure',
  IRACING_GET_CONFIG: 'iracing:getConfig',

  // License Operations
  LICENSE_VERIFY: 'license:verify',
  LICENSE_SAVE: 'license:save',
  LICENSE_STEAM_AUTH: 'license:steam-auth',

  // UI Navigation from Menu
  MENU_NAVIGATE: 'menu:navigate',

  // Telemetry Cockpit
  WINDOW_OPEN_POPOUT: 'window:open-popout',
  TELEMETRY_LOG_SNAPSHOT: 'telemetry:logSnapshot',

  // Cathedral Loop Results
  ANALYSIS_SETUP_RESULT: 'analysis:setupResult',
  AI_ADVICE_GENERATED: 'ai:adviceGenerated',
  VOICE_SPEAK: 'voice:speak',
  VOICE_TEST: 'voice:test',
  TELEMETRY_LAP_COMPLETED: 'telemetry:lapCompleted',
  AI_COACHING_UPDATE: 'telemetry:aiCoaching',

  // Dialogs
  DIALOG_OPEN_FILE: 'dialog:openFile',
  DIALOG_OPEN_DIRECTORY: 'dialog:openDirectory',
};

module.exports = IPC_CHANNELS;

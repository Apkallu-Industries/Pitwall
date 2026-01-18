// electron/steam/steamConfig.js
// Ported to CommonJS

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

let cachedConfig;
let configSource = null;

const JSON_CONFIG_KEYS = new Set([
  'STEAM_API_KEY',
  'STEAM_REALM',
  'STEAM_CALLBACK_PATH',
  'STEAM_RETURN_URL',
  'STEAM_AUTH_PORT'
]);

const DEFAULT_PROGRAM_DATA_DIR = path.join(process.env.PROGRAMDATA || 'C:\\ProgramData', 'DDRE');

function tryLoadEnv(envPath) {
  if (!envPath) return;
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

function hydrateEnvFromJson(jsonPath) {
  if (!jsonPath || !fs.existsSync(jsonPath)) return false;

  try {
    const json = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    Object.entries(json).forEach(([key, value]) => {
      if (JSON_CONFIG_KEYS.has(key) && value !== undefined && process.env[key] === undefined) {
        process.env[key] = typeof value === 'string' ? value : String(value);
      }
    });
    configSource = jsonPath;
    return true;
  } catch (error) {
    console.error(`[SteamConfig] Failed to parse ${jsonPath}:`, error.message);
  }
  return false;
}

function findConfigJson(searchRoots = []) {
  for (const root of searchRoots) {
    if (!root) continue;
    const candidates = [
      path.join(root, 'config', 'steam-config.json'),
      path.join(root, 'steam-config.json')
    ];
    for (const candidate of candidates) {
      if (hydrateEnvFromJson(candidate)) return candidate;
    }
  }
  return null;
}

function ensureSteamAuthConfig(options = {}) {
  if (cachedConfig && !options.force) return cachedConfig;

  const projectRoot = options.projectRoot || path.resolve(__dirname, '../..');
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  
  // Try portable dir first, then project root
  const envPaths = [
    portableDir ? path.join(portableDir, '.env') : null,
    options.envPath,
    path.join(projectRoot, '.env'),
    path.join(process.cwd(), '.env')
  ].filter(Boolean);

  for (const p of envPaths) {
    if (fs.existsSync(p)) {
      dotenv.config({ path: p });
      if (!options.silent) console.log(`[SteamConfig] Loaded environment from ${p}`);
      break;
    }
  }

  if (process.env.STEAM_ENV_PATH) {
    tryLoadEnv(process.env.STEAM_ENV_PATH);
  }

  const explicitConfigPaths = [
    process.env.STEAM_CONFIG_PATH,
    process.env.STEAM_RUNTIME_CONFIG_PATH,
    process.env.DDRE_STEAM_CONFIG_PATH
  ].filter(Boolean);

  explicitConfigPaths.find((candidate) => hydrateEnvFromJson(candidate));

  const searchRoots = [
    options.configRoot,
    projectRoot,
    process.cwd(),
    process.resourcesPath,
    DEFAULT_PROGRAM_DATA_DIR,
    options.extraSearchRoot
  ].filter(Boolean);

  findConfigJson(searchRoots);

  const apiKey = process.env.STEAM_API_KEY;
  const port = Number(process.env.STEAM_AUTH_PORT) || 9998;
  const realm = process.env.STEAM_REALM || `http://localhost:${port}`;
  const callbackPath = process.env.STEAM_CALLBACK_PATH || '/api/auth/steam/callback';
  const returnUrl = process.env.STEAM_RETURN_URL || new URL(callbackPath, realm).toString();
  const jwtSecret = process.env.JWT_SECRET;

  if (!apiKey && !options.force) {
    console.warn('[SteamConfig] STEAM_API_KEY missing. Steam features will be limited.');
  }

  cachedConfig = {
    apiKey,
    realm,
    callbackPath,
    returnUrl,
    port,
    jwtSecret
  };

  if (!options.silent) {
    console.log('[SteamConfig] Loaded configuration:', {
      hasApiKey: !!apiKey,
      realm,
      returnUrl,
      port,
      source: configSource || 'environment'
    });
  }

  return cachedConfig;
}

function getSteamAuthConfig() {
  if (!cachedConfig) {
    return ensureSteamAuthConfig({ silent: true });
  }
  return cachedConfig;
}

module.exports = {
  ensureSteamAuthConfig,
  getSteamAuthConfig
};

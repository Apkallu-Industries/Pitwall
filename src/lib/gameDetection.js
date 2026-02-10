/**
 * Game Detection Configuration
 * Maps games to their Steam IDs and executable names for auto-detection
 */

export const GAME_CONFIG = {
  PMR: {
    name: 'Project Motor Racing',
    steamId: '299970', // PMR Steam App ID
    exeNames: ['ProjectMotorRacing.exe', 'PMR.exe'],
    setupFormat: 'vset',
    setupExtension: '.vset'
  },
  ACC: {
    name: 'Assetto Corsa Competizione',
    steamId: '805550',
    exeNames: ['AC2-Win64-Shipping.exe'],
    setupFormat: 'json',
    setupExtension: '.json'
  },
  AC_EVO: {
    name: 'Assetto Corsa Evo',
    steamId: '1449260',
    exeNames: ['ACEvo.exe', 'AssettoCorsa.exe'],
    setupFormat: 'carsetup',
    setupExtension: '.carsetup'
  },
  IRACING: {
    name: 'iRacing',
    steamId: '266410',
    exeNames: ['iRacingSim64DX11.exe', 'iRacingService.exe'],
    setupFormat: 'sto',
    setupExtension: '.sto'
  },
  LMU: {
    name: 'Le Mans Ultimate',
    steamId: '1691630',
    exeNames: ['LMU.exe'],
    setupFormat: 'svm',
    setupExtension: '.svm'
  },
  RENNSPORT: {
    name: 'Rennsport',
    steamId: '1441140',
    exeNames: ['Rennsport.exe'],
    setupFormat: 'json',
    setupExtension: '.json'
  }
};

/**
 * Detect which game is currently active
 * @param {string} steamAppId - Current Steam App ID (if available)
 * @param {string} processName - Current process name (if available)
 * @returns {string|null} Game key (e.g., 'PMR', 'ACC') or null if not detected
 */
export function detectActiveGame(steamAppId, processName) {
  // First try Steam ID detection
  if (steamAppId) {
    for (const [key, config] of Object.entries(GAME_CONFIG)) {
      if (config.steamId === steamAppId) {
        return key;
      }
    }
  }

  // Fallback to process name detection
  if (processName) {
    const lowerProcessName = processName.toLowerCase();
    for (const [key, config] of Object.entries(GAME_CONFIG)) {
      if (config.exeNames.some(exe => lowerProcessName.includes(exe.toLowerCase()))) {
        return key;
      }
    }
  }

  return null;
}

/**
 * Get game configuration
 * @param {string} gameKey - Game key (e.g., 'PMR', 'ACC')
 * @returns {object|null} Game configuration or null
 */
export function getGameConfig(gameKey) {
  return GAME_CONFIG[gameKey] || null;
}

/**
 * Check if game supports setup export
 * @param {string} gameKey - Game key
 * @returns {boolean}
 */
export function supportsSetupExport(gameKey) {
  const config = getGameConfig(gameKey);
  return config && ['vset', 'json', 'svm'].includes(config.setupFormat);
}

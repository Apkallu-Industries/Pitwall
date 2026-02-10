// Game_Template/adapter/template-identity.cjs

let SteamManager = null;
try {
    SteamManager = require('../../electron/steam/SteamManager.cjs');
} catch (e) {
    console.warn('[TemplateIdentity] SteamManager not available');
}

/**
 * Extracts identity by combining persistent Platform ID (Steam) 
 * with session-based Game Identity.
 */
module.exports = function extractIdentity(raw) {
    let steamUser = {};
    try {
        if (SteamManager && typeof SteamManager.getCurrentUser === 'function') {
            steamUser = SteamManager.getCurrentUser() || {};
        }
    } catch (e) { }

    // Robust conversion for native char arrays (koffi/ffi)
    let gameDriverName = raw.driverName;
    if (gameDriverName && (Buffer.isBuffer(gameDriverName) || gameDriverName instanceof Uint8Array)) {
        gameDriverName = Buffer.from(gameDriverName).toString('utf8').replace(/\0+$/, '');
    }

    return {
        platform: 'steam',
        platformId: steamUser.steamid || null,
        displayName: steamUser.personaname || 'Anonymous',
        gameDriverName: gameDriverName || 'Unknown Driver'
    };
};

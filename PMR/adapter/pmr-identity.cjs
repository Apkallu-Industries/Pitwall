// PMR/adapter/pmr-identity.cjs

const SteamManager = require('../../electron/steam/SteamManager.cjs');

/**
 * Extracts identity from PMR data.
 * PMR exposes driverName in the Participant packet.
 * 
 * @returns {Object}
 */
module.exports = function extractIdentity(participantData) {
    const steamUser = SteamManager.getCurrentUser() || {};
    
    // If we have participant data, use the driver name from there.
    // Otherwise fallback to Steam name.
    const gameDriverName = participantData?.driverName || steamUser.personaname || 'Unknown Driver';

    return {
        platform: 'steam',
        platformId: steamUser.steamid || null, 
        displayName: steamUser.personaname || 'Unknown',
        gameDriverName: gameDriverName
    };
};

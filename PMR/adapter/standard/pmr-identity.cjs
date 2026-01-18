// PMR/adapter/standard/pmr-identity.cjs
// Bridge to existing PMR identity extraction logic.

const extractIdentity = require('../pmr-identity.cjs');

/**
 * Extracts identity from PMR data.
 * Wraps the existing legacy identity logic to remain consistent with the Standard Template.
 * 
 * @param {Object} participantData - The raw participant packet data
 * @returns {Object} { platformId, displayName, gameDriverName }
 */
module.exports = function(participantData) {
    const identity = extractIdentity(participantData);
    
    // Map to Cathedral Standard Identity field names if needed
    return {
        platformId: identity.platformId,
        displayName: identity.displayName,
        gameDriverName: identity.gameDriverName
    };
};

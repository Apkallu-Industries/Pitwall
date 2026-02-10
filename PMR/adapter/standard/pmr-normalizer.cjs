// PMR/adapter/standard/pmr-normalizer.cjs
// Bridge to existing PMR normalizer logic.

const normalizeFrame = require('../pmr-normalizer.cjs');

/**
 * Normalizes PMR data to the Cathedral Standard TelemetryFrame.
 * Wraps the existing legacy normalizer to ensure consistent Cathedral Loop consumption.
 * 
 * @param {Object} telemetry - The decoded telemetry packet
 * @param {Object} participant - The latest participant state
 * @param {Object} raceInfo - The latest race info state
 * @param {Object} identity - The extracted identity object
 * @param {Map} allParticipants - Map of all participant states
 * @returns {TelemetryFrame}
 */
module.exports = function(telemetry, participant, raceInfo, identity, allParticipants) {
    // Forward to existing normalizer
    return normalizeFrame(telemetry, participant, raceInfo, identity, allParticipants);
};

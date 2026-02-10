/**
 * @typedef {Object} UnifiedTelemetrySample
 * @property {number} time           // seconds from session start
 * @property {number} rpm
 * @property {number} speed          // km/h
 * @property {number} gear           // -1 to N
 * @property {number} throttle       // 0.0 to 1.0
 * @property {number} brake          // 0.0 to 1.0
 * @property {number} steering       // degrees
 * @property {{lat: number, lon: number, vert: number}} gForce
 * @property {{
 *   temps: [number, number, number, number],      // FL, FR, RL, RR
 *   pressures: [number, number, number, number]   // FL, FR, RL, RR
 * }} tyres
 */

/**
 * Validates a UnifiedTelemetrySample against the Cathedral contract.
 * @param {UnifiedTelemetrySample} sample 
 * @returns {{valid: boolean, errors: string[]}}
 */
function validateUnifiedSample(sample) {
    const errors = [];
    
    if (typeof sample.time !== 'number') errors.push('Missing/invalid time (number)');
    if (typeof sample.rpm !== 'number') errors.push('Missing/invalid rpm (number)');
    if (typeof sample.speed !== 'number') errors.push('Missing/invalid speed (number)');
    
    if (!sample.gForce || typeof sample.gForce.lat !== 'number') errors.push('Missing gForce.lat');
    
    if (!sample.tyres || !Array.isArray(sample.tyres.temps) || sample.tyres.temps.length !== 4) {
        errors.push('Missing/invalid tyres.temps (must be array of 4)');
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

module.exports = {
    validateUnifiedSample
};

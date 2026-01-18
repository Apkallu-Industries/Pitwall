// src/telemetry/normalizers/unitMap.cjs
/**
 * Unified Unit Conversion Factors and Utilities.
 * Extracted from Simulator-Controller-main lineage.
 */

const UNITS = {
    SPEED: {
        MS_TO_KMH: 3.6,
        KMH_TO_MPH: 1 / 1.609344,
    },
    PRESSURE: {
        PSI_TO_BAR: 1 / 14.503773,
        PSI_TO_KPA: 6.894757,
        BAR_TO_KPA: 100,
    },
    TEMPERATURE: {
        CELSIUS_TO_FAHRENHEIT: (c) => (c * 1.8) + 32,
        KELVIN_TO_CELSIUS: (k) => k - 273.15,
    },
    VOLUME: {
        LITER_TO_GALLON_US: 1 / 3.785411,
        LITER_TO_GALLON_GB: 1 / 4.546092,
    },
    MASS: {
        KG_TO_LB: 2.204623,
    },
    ANGLE: {
        RAD_TO_DEG: 180 / Math.PI,
        DEG_TO_RAD: Math.PI / 180,
    }
};

/**
 * Converts value between units.
 * @param {number} value 
 * @param {string} type - 'speed', 'pressure', etc.
 * @param {string} from 
 * @param {string} to 
 */
function convert(value, type, from, to) {
    if (value === null || value === undefined) return value;

    // Implementation of specific conversions as needed
    // For now, exposing the constants is more flexible for the mapper
    return value;
}

module.exports = { UNITS, convert };

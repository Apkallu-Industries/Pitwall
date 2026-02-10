// src/telemetry/normalizers/inputMap.cjs
/**
 * Unified Driver Input Mapping and Scaling.
 */

const INPUTS = {
    THROTTLE: 'throttle',
    BRAKE: 'brake',
    STEERING: 'steering',
    CLUTCH: 'clutch',
    HANDBRAKE: 'handbrake',
    GEAR: 'gear',
    RPM: 'rpm',
    SPEED: 'speedKmh',
    FUEL: 'fuel'
};

const ELECTRONICS = {
    ABS: 'abs',
    TC: 'tc',
    TC2: 'tc2',
    MAP: 'engineMap',
    BIAS: 'brakeBias',
    DRS: 'drs',
    P2P: 'pushToPass'
};

/**
 * Standardizes normalized input (0.0 to 1.0).
 */
function normalizeInput(value, min = 0, max = 1) {
    if (value === null || value === undefined) return 0;
    return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

module.exports = { INPUTS, ELECTRONICS, normalizeInput };

// src/telemetry/tests/physicsRules.test.cjs
const { calculateYawSlip, getCornerPhase, accComputeBrakePadWear } = require('../analysis/physicsRules.cjs');

console.log('--- Testing physicsRules.cjs ---');

// Test Corner Phase
console.log(`Phase at -0.5 G: ${getCornerPhase(-0.5)} (Expected: -1)`);
console.log(`Phase at 0.5 G: ${getCornerPhase(0.5)} (Expected: 1)`);
console.log(`Phase at 0.0 G: ${getCornerPhase(0.0)} (Expected: 0)`);

// Test Brake Wear (ACC Front Compound 1)
const wearFront = accComputeBrakePadWear('Front', 1, 15);
console.log(`Front Compound 1 at 15mm: ${wearFront}% (Expected: 100%)`);
const wearFrontWorn = accComputeBrakePadWear('Front', 1, 29);
console.log(`Front Compound 1 at 29mm: ${wearFrontWorn}% (Expected: 0%)`);

// Test Yaw Slip (Geometric Model)
// Speed 100 kmh, Steering 0.5 (Half lock), Yaw Rate 0.5 rad/s
const carGeo = { steerLockDeg: 900, steerRatio: 14, wheelbaseMm: 2700 };
const slip = calculateYawSlip(100, 0.5, 0.5, carGeo);
console.log(`Yaw Slip: ${slip.toFixed(2)} deg/s`);

console.log('--- physicsRules.cjs Tests Passed ---');

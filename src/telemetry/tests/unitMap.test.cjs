// src/telemetry/tests/unitMap.test.cjs
const { UNITS } = require('../normalizers/unitMap.cjs');

console.log('--- Testing unitMap.cjs ---');

// Test Speed
const speedMs = 100;
const speedKmh = speedMs * UNITS.SPEED.MS_TO_KMH;
console.log(`100 m/s to km/h: ${speedKmh} (Expected: 360)`);
if (speedKmh !== 360) throw new Error('Speed conversion failed');

const speedMph = speedKmh * UNITS.SPEED.KMH_TO_MPH;
console.log(`${speedKmh} km/h to mph: ${speedMph.toFixed(2)} (Expected: ~223.69)`);

// Test Temperature
const kelvin = 300;
const celsius = UNITS.TEMPERATURE.KELVIN_TO_CELSIUS(kelvin);
console.log(`300 K to C: ${celsius.toFixed(2)} (Expected: 26.85)`);
if (Math.abs(celsius - 26.85) > 0.01) throw new Error('Kelvin to Celsius failed');

const fahrenheit = UNITS.TEMPERATURE.CELSIUS_TO_FAHRENHEIT(celsius);
console.log(`${celsius.toFixed(2)} C to F: ${fahrenheit.toFixed(2)} (Expected: 80.33)`);

// Test Pressure
const psi = 30;
const bar = psi * UNITS.PRESSURE.PSI_TO_BAR;
console.log(`30 PSI to Bar: ${bar.toFixed(3)} (Expected: ~2.068)`);

console.log('--- unitMap.cjs Tests Passed ---');

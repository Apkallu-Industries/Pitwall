const path = require('path');

// Adjust if module_path differs
const addonPath = path.join(__dirname, '..', 'build', 'Release', 'iracing_native.node');
const addon = require(addonPath);

console.log('Var headers (first 5):', addon.getVarHeaders().slice(0, 5));
console.log('Session info length:', addon.getSessionInfo()?.length || 0);
const all = addon.getAllTelemetry();
console.log('Sample telemetry keys:', Object.keys(all).slice(0, 10));

// Basic shape assertions without depending on sim being live
if (!Array.isArray(addon.getVarHeaders())) {
  throw new Error('getVarHeaders did not return an array');
}
console.log('Smoke test completed');

const dgram = require('dgram');
const path = require('path');

/**
 * i2 Pro Live Telemetry Bridge
 * ---------------------------
 * Forwards telemetry from DDRE/Simulator to MoTeC i2 Pro.
 * 
 * Usage: node i2pro-udp-bridge.cjs [pmr|iracing] [inputPort]
 */

const mode = process.argv[2] || 'pmr';
const INPUT_PORT = parseInt(process.argv[3]) || (mode === 'pmr' ? 9991 : 9992);
const I2PRO_PORT = 7573;
const I2PRO_HOST = '127.0.0.1';

// Load profile
const profilePath = mode === 'pmr' 
  ? path.join(__dirname, 'telemetry-profile.cjs')
  : path.join(__dirname, '../iRacing/telemetry-profile.cjs');

console.log(`[Bridge] Initializing in ${mode.toUpperCase()} mode...`);
console.log(`[Bridge] Loading profile from: ${profilePath}`);

let profile;
try {
  profile = require(profilePath);
} catch (e) {
  console.error(`[Bridge] Failed to load profile: ${e.message}`);
  process.exit(1);
}

const server = dgram.createSocket('udp4');
const client = dgram.createSocket('udp4');

/**
 * Resolves a dot-notation path in a nested object.
 */
function resolvePath(obj, pathStr) {
  if (!obj || !pathStr) return undefined;
  return pathStr.split('.').reduce((prev, curr) => {
    if (!prev) return undefined;
    const match = curr.match(/(\w+)\[(\d+)\]/);
    if (match) {
      const arr = prev[match[1]];
      return arr ? arr[parseInt(match[2])] : undefined;
    }
    return prev[curr];
  }, obj);
}

/**
 * Flattens the profile mapping into a list of (ChannelName, Value) pairs.
 */
function mapTelemetry(data, prof, prefix = '') {
  let results = [];
  for (const [key, value] of Object.entries(prof)) {
    if (key === 'id' || key === 'ui') continue;

    const fullKey = prefix ? `${prefix}.${key}` : key;

    if (value.path) {
      // Direct mapping
      let val = resolvePath(data, value.path);
      if (val === undefined && value.fallback) {
        val = resolvePath(data, value.fallback);
      }
      if (val !== undefined) {
        if (value.scale) val *= value.scale;
        // i2 Pro expects simple channel names. We'll use the record key.
        results.push({ name: key, value: val });
      }
    } else if (typeof value === 'object') {
      // Nested object (e.g., tireTemps, suspension)
      results = results.concat(mapTelemetry(data, value, fullKey));
    }
  }
  return results;
}

server.on('message', (msg, rinfo) => {
  try {
    const data = JSON.parse(msg.toString());
    const mapped = mapTelemetry(data, profile);

    if (mapped.length === 0) return;

    // Format: MoTeC i2 CSV-over-UDP style
    // "ChannelName1=Value1;ChannelName2=Value2;..."
    const payload = mapped.map(m => `${m.name}=${m.value.toFixed(4)}`).join(';');
    
    client.send(payload, I2PRO_PORT, I2PRO_HOST);
  } catch (e) {
    // Silently ignore malformed non-JSON packets
  }
});

server.on('listening', () => {
  const address = server.address();
  console.log(`[Bridge] Listening for ${mode.toUpperCase()} telemetry on ${address.address}:${address.port}`);
  console.log(`[Bridge] Forwarding to i2 Pro at ${I2PRO_HOST}:${I2PRO_PORT}`);
});

server.bind(INPUT_PORT);

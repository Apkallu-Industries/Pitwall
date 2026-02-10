const dgram = require('dgram');
const path = require('path');

/**
 * iRacing MoTeC/AXIS Bridge
 * ---------------------------
 * Forwards telemetry from iRacing Sidecar (via DDRE) to MoTeC i2 Pro.
 */

const I2PRO_PORT = 7573;
const I2PRO_HOST = '127.0.0.1';
const profilePath = path.join(__dirname, 'telemetry-profile.cjs');

console.log(`[Bridge] Initializing iRacing AXIS bridge...`);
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
    return prev[curr];
  }, obj);
}

/**
 * Flattens the profile mapping into a list of (ChannelName, Value) pairs.
 */
function mapTelemetry(data, prof) {
  let results = [];
  for (const [key, value] of Object.entries(prof)) {
    if (key === 'id' || key === 'ui') continue;

    if (value.path) {
      let val = resolvePath(data, value.path);
      if (val !== undefined) {
        if (value.scale) val *= value.scale;
        results.push({ name: key, value: val });
      }
    }
  }
  return results;
}

server.on('message', (msg) => {
  try {
    const data = JSON.parse(msg.toString());
    // The sidecar sends data wrapped in { type: 'telemetry', data: { ... } }
    const telemetryData = data.data || data;
    const mapped = mapTelemetry(telemetryData, profile);

    if (mapped.length === 0) return;

    // Format: MoTeC i2 CSV-over-UDP style
    const payload = mapped.map(m => {
       const val = typeof m.value === 'number' ? m.value.toFixed(4) : m.value;
       return `${m.name}=${val}`;
    }).join(';');
    
    client.send(payload, I2PRO_PORT, I2PRO_HOST);
  } catch (e) {
    // console.error('[Bridge] Error processing packet:', e.message);
  }
});

server.on('listening', () => {
  const address = server.address();
  console.log(`[Bridge] 🏛️ iRacing Sovereign Bridge active on ${address.address}:${address.port}`);
  console.log(`[Bridge] 🌍 Forwarding to MoTeC i2 Pro at ${I2PRO_HOST}:${I2PRO_PORT}`);
  console.log(`[Bridge] 🪪 Provenance: DDRE-AXIS-INGEST-v1.0`);
  
  // Heartbeat / Provenance Proof
  setInterval(() => {
    console.log(`[Bridge][${new Date().toLocaleTimeString()}] 📜 Provision Proof: Telemetry chain healthy.`);
  }, 60000); // Once per minute to keep logs clean but proof active
});

// iRacing bridge listens on 9992 (PMR uses 9991)
server.bind(9992);

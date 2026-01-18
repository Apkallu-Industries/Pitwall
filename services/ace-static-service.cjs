// services/ace-static-service.cjs
// Orchestrates static block scanning and metadata decoding for ACE.
// Listens to backend emitter events and caches the latest results.

const { scanStatic } = require('../ACE/adapter/ace-static-scanner.cjs');
const { decodeMetadata } = require('../ACE/adapter/ace-metadata-decoder.cjs');
const emitter = require('../shared/services/backendEmitter.cjs');

let lastScan = null; // raw scan results array
let lastMetadata = null; // decoded metadata object

// Listen for metadata emitted by ace-mapper
emitter.on('telemetry:metadata', (data) => {
  // data includes rawScan, confidence, etc.
  if (data && data.rawScan) {
    lastScan = data.rawScan;
  }
  // Store a shallow copy of metadata fields
  lastMetadata = {
    staticReady: data.staticReady,
    version: data.version,
    confidence: data.confidence,
    smVersion: data.smVersion,
    carModel: data.carModel,
    track: data.track,
  };
});

function getStaticScan() {
  return { ok: true, results: lastScan || [] };
}

function getMetadata() {
  return { ok: true, metadata: lastMetadata };
}

module.exports = {
  getStaticScan,
  getMetadata,
};

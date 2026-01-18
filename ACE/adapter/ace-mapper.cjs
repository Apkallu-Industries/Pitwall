/**
 * ACE Mapping Discovery Script
 * Attempts to decode ACE shared memory using ACC schemas and highlights differences.
 */
const ffi = null;
const ref = { isNull: () => true, reinterpret: () => Buffer.alloc(4096) };
const { Buffer } = require('buffer');

console.warn('[ACEVO-Mapper] FFI is disabled to prevent native crashes.');
const kernel32 = {
  OpenFileMappingW: () => null,
  MapViewOfFile: () => null,
  UnmapViewOfFile: () => 0,
  CloseHandle: () => 0
};

function toWideString(str) {
  return Buffer.from(`${str}\0`, 'ucs2');
}

const BLOCKS = {
  physics: { name: 'Local\\acpmf_physics', size: 2048 },
  graphics: { name: 'Local\\acpmf_graphics', size: 2048 },
  static: { name: 'Local\\acpmf_static', size: 4096 }
};

const state = {};

function init() {
  for (const [key, config] of Object.entries(BLOCKS)) {
    const handle = kernel32.OpenFileMappingW(FILE_MAP_READ, 0, toWideString(config.name));
    if (!ref.isNull(handle)) {
      const view = kernel32.MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 0);
      if (!ref.isNull(view)) {
        state[key] = { handle, view };
        console.log(`[ACE] Connected to ${key} block`);
      } else {
        kernel32.CloseHandle(handle);
      }
    }
  }
}

function readPhysics() {
  if (!state.physics) return;
  const buf = ref.reinterpret(state.physics.view, 1024, 0);

  // ACC Offsets
  return {
    packetId: buf.readInt32LE(0),
    gas: buf.readFloatLE(4),
    brake: buf.readFloatLE(8),
    fuel: buf.readFloatLE(12),
    gear: buf.readInt32LE(16),
    rpm: buf.readInt32LE(20),
    steerAngle: buf.readFloatLE(24),
    speedKmh: buf.readFloatLE(28),
  };
}

function readGraphics() {
  if (!state.graphics) return;
  const buf = ref.reinterpret(state.graphics.view, 2048, 0);

  const status = buf.readInt32LE(4);

  // Try to find anything that looks like a string in the first 1024 bytes
  let foundString = '';
  const hex = buf.toString('hex', 0, 1024);
  const ascii = buf.toString('ascii', 0, 1024).replace(/[\x00-\x1F\x7F-\xFF]/g, '.');

  return {
    packetId: buf.readInt32LE(0),
    status,
    ascii
  };
}

function readStatic() {
  if (!state.static) return;
  const buf = ref.reinterpret(state.static.view, 4096, 0);

  const ascii = buf.toString('ascii', 0, 2048).replace(/[\x00-\x1F\x7F-\xFF]/g, '.');

  return {
    smVersion: buf.toString('utf16le', 0, 30).split('\0')[0],
    carModel: buf.toString('utf16le', 30, 94).split('\0')[0],
    ascii
  };
}

// Static block handling enhancements
const STATIC_SCHEMA_VERSION = 1;

// Load scanner, decoder, and backend emitter
const { scanStatic } = require('./ace-static-scanner.cjs');
const { decodeMetadata } = require('./ace-metadata-decoder.cjs');
const emitter = require('../../backend/shared/services/backendEmitter.cjs');

function mapStatic(buffer) {
  // Run the scanner to get candidate offsets (not used directly here but could be cached)
  const scanResults = scanStatic(buffer);
  // Decode known metadata fields
  const metadata = decodeMetadata(buffer);
  // Combine with schema version and readiness flag
  const result = {
    staticReady: metadata.valid && metadata.confidence >= 0.6,
    version: STATIC_SCHEMA_VERSION,
    confidence: metadata.confidence,
    smVersion: metadata.smVersion,
    carModel: metadata.carModel,
    track: metadata.track,
    rawScan: scanResults.slice(0, 10) // expose top candidates for debugging
  };
  // Emit metadata for downstream consumers (router, UI)
  emitter.emit('telemetry:metadata', result);
  return result;
}


const fs = require('fs');
const path = require('path');

init();

let lastStaticHash = '';

setInterval(() => {
  const phys = readPhysics();
  const graph = readGraphics();
  const stat = readStatic();
  // Run static mapping and emit metadata if static block is present
  if (state.static) {
    const rawBuf = ref.reinterpret(state.static.view, BLOCKS.static.size, 0);
    mapStatic(rawBuf);
  }
  // Force dump all blocks for archeology
  if (state.static) {
    const rawStat = ref.reinterpret(state.static.view, BLOCKS.static.size, 0);
    const result = mapStatic(rawStat);

    // Standard dump
    fs.writeFileSync(path.join(__dirname, 'dump_static.bin'), rawStat);

    // Scientific dump (named by track for diff analysis)
    if (result.track && result.track !== 'EVO Discovery' && result.confidence > 0.6) {
      const cleanTrack = result.track.replace(/[^a-z0-9]/gi, '_').toLowerCase();
      const dumpPath = path.join(__dirname, `archeology_${cleanTrack}.bin`);
      if (!fs.existsSync(dumpPath)) {
        console.log(`🏛️ [ARCHAEOLOGY] Enshrining new track sample: ${dumpPath}`);
        fs.writeFileSync(dumpPath, rawStat);
      }
    }
  }
  if (state.graphics) {
    const rawGraph = ref.reinterpret(state.graphics.view, BLOCKS.graphics.size, 0);
    fs.writeFileSync(path.join(__dirname, 'dump_graphics.bin'), rawGraph);
  }
  if (state.physics) {
    fs.writeFileSync(path.join(__dirname, 'dump_physics.bin'), ref.reinterpret(state.physics.view, BLOCKS.physics.size, 0));
  }

  console.clear();
  console.log('=== ACE TELEMETRY ARCHEOLOGY ===');
  console.log('Physics:');
  console.log(`  Packet ID: ${phys?.packetId}`);
  console.log(`  Speed:     ${phys?.speedKmh?.toFixed(1)} km/h`);
  console.log(`  RPM:       ${phys?.rpm}`);
  console.log(`  Gear:      ${phys?.gear - 1}`);

  console.log('\nGraphics:');
  console.log(`  Packet ID: ${graph?.packetId}`);
  console.log(`  Status:    ${graph?.status}`);

  console.log('\nStatic (Live Decode):');
  console.log(`  Version:   "${stat?.smVersion}"`);
  console.log(`  CarModel:  "${stat?.carModel}"`);

  console.log('\nDUMPED ALL BLOCKS to disk.');
}, 2000);

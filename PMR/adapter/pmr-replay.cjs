#!/usr/bin/env node
// PMR synthetic replay harness
// Loads a sample PMR telemetry packet, normalizes it, applies pmr-profile normalize, and prints the results.
// Usage:
//   node pmr-replay.cjs --file ./sample-pmr-packet.json [--includeRaw]

const fs = require('fs');
const path = require('path');
const normalizeFrame = require('./pmr-normalizer.cjs');
const pmrProfile = require('../profiles/pmr-profile.cjs');

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = { includeRaw: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--file' && args[i + 1]) {
      opts.file = args[++i];
    } else if (arg === '--includeRaw') {
      opts.includeRaw = true;
    }
  }
  if (!opts.file) {
    console.error('Missing --file <path-to-sample-pmr-packet.json>');
    process.exit(1);
  }
  return opts;
}

function loadSample(filePath) {
  const abs = path.resolve(process.cwd(), filePath);
  const raw = fs.readFileSync(abs, 'utf-8');
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.error(`Failed to parse JSON from ${abs}: ${e.message}`);
    process.exit(1);
  }
}

function main() {
  const { file, includeRaw } = parseArgs();
  const sample = loadSample(file);

  const packet = sample.packet || sample; // allow {packet: {...}} or raw packet
  const participant = sample.participant || sample.participants?.[0] || {};
  const raceInfo = sample.raceInfo || {};
  const identity = sample.identity || {};

  const frame = normalizeFrame(packet, participant, raceInfo, identity, new Map(), { includeRaw, source: 'replay' });
  const prof = pmrProfile.normalize(frame, participant, raceInfo) || {};
  const merged = { ...frame, ...prof };

  console.log('--- PMR Normalized Frame ---');
  console.log(JSON.stringify(frame, null, 2));
  console.log('\n--- PMR Profile Enriched ---');
  console.log(JSON.stringify(prof, null, 2));
  console.log('\n--- Merged (Frame + Profile) ---');
  console.log(JSON.stringify(merged, null, 2));
}

if (require.main === module) {
  main();
}

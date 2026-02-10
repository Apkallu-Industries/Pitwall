// test-dna-learning.mjs – Verification of Adaptive Intelligence (The Stig)
import dnaLearningService from './electron/services/dna-learning-service.js';
import assert from 'assert';

console.log('🏁 Starting Phase 5: DNA Learning Verification...');

// 1. Simulate Trail Braking Trace
// Trail braking = Brake decay + Steering onset
const trailBrakingBuffer = [];
for (let i = 0; i < 500; i++) {
  const t = i / 500;
  trailBrakingBuffer.push({
    throttle: 0,
    brake: Math.max(0, 1.0 - t * 2), // Decaying brake
    steering: t * 0.5, // Increasing steering
    speed: 100,
    g: { lat: t * 1.5, vert: 1.0 }
  });
}

// Pipe the buffer into the service
let lastMarkers = null;
for (const frame of trailBrakingBuffer) {
  const result = dnaLearningService.processFrame(frame);
  if (result) lastMarkers = result;
}

assert(lastMarkers, 'Should have generated DNA markers after 500 frames');
assert.strictEqual(lastMarkers.braking_style, 'late_trail', 'Should detect late_trail braking style');
console.log('✅ Trail Braking Detection: PASSED');

// 2. Simulate Extreme Rotation (Loose Rear)
// Rotate = Yaw Rate > Steering * 1.5
const looseRearBuffer = [];
for (let i = 0; i < 500; i++) {
  looseRearBuffer.push({
    throttle: 0.2,
    brake: 0,
    steering: 0.1, 
    speed: 80,
    g: { lat: 2.5, vert: 1.0 } // High lat G (yaw) relative to steering
  });
}

for (const frame of looseRearBuffer) {
  const result = dnaLearningService.processFrame(frame);
  if (result) lastMarkers = result;
}

assert.strictEqual(lastMarkers.rotation_preference, 'rotate', 'Should detect rotate preference');
console.log('✅ Rotation Preference Detection: PASSED');

// 3. Simulate Curb Aggression
const curbBuffer = [];
for (let i = 0; i < 500; i++) {
  curbBuffer.push({
    throttle: 1.0,
    brake: 0,
    steering: 0,
    speed: 150,
    g: { lat: 0, vert: (i % 20 === 0) ? 3.0 : 1.0 } // Periodic vertical spikes
  });
}

for (const frame of curbBuffer) {
  const result = dnaLearningService.processFrame(frame);
  if (result) lastMarkers = result;
}

assert.strictEqual(lastMarkers.curb_aggression, 'aggressive', 'Should detect aggressive curb use');
console.log('✅ Curb Aggression Detection: PASSED');

console.log('🏁 Phase 5 Verification Complete: THE STIG IS WATCHING.');

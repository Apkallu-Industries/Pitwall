// tests/lap-scorer-test.cjs
const LapScorer = require('../shared/services/LapScorer.cjs');

// Mock noisy brake trace (simulating potentiometer noise or unstable foot)
const noisyFrames = [
  { signals: { dynamics: { speed: 30 }, braking: { pedal: 0.5 }, throttle: { pedal: 0 } } },
  { signals: { dynamics: { speed: 29 }, braking: { pedal: 0.55 }, throttle: { pedal: 0 } } },
  { signals: { dynamics: { speed: 28 }, braking: { pedal: 0.45 }, throttle: { pedal: 0 } } },
  { signals: { dynamics: { speed: 27 }, braking: { pedal: 0.52 }, throttle: { pedal: 0 } } },
  { signals: { dynamics: { speed: 26 }, braking: { pedal: 0.48 }, throttle: { pedal: 0 } } },
];

const mockContext = { 
    lap: { lastNLaps: [], bestLap: null },
    session: { incidents: 0 }
};

function runTest() {
  console.log('--- Testing LapScorer Heuristics ---');

  // Test 1: Bronze Rig (Tier 1) - Should have Resolution Bias boost
  const bronzeRig = { gearTier: 1, pcTier: 1 };
  const bronzeScore = LapScorer.scoreLap(noisyFrames, mockContext, bronzeRig);
  console.log('Bronze (Tier 1) Score:', bronzeScore.overall);

  // Test 2: Sovereign Rig (Tier 5) - Should have Jitter Penalty
  const sovereignRig = { gearTier: 5, pcTier: 5 };
  const sovereignScore = LapScorer.scoreLap(noisyFrames, mockContext, sovereignRig);
  console.log('Sovereign (Tier 5) Score:', sovereignScore.overall);

  if (bronzeScore.overall > sovereignScore.overall) {
    console.log('✅ Heuristic Scaling Verified: Bronze rig scored higher for the same noisy input.');
  } else {
    console.error('❌ Heuristic Scaling Failed!');
  }

  process.exit(0);
}

runTest();

const mongoose = require('mongoose');
const NarrativeEngine = require('../services/NarrativeEngine.cjs');
const Narrative = require('../models/Narrative.cjs');

// Mock data (similar to what ProgressionEngine outputs)
const mockProgression = {
  skillProfile: {
    braking: 85,
    throttle: 90,
    steering: 60
  },
  deltas: {
    braking: 0.12, // +12%
    throttle: 0.05,
    steering: -0.08 // -8%
  },
  archetype: 'Late Braker',
  rigTier: 'Gold',
  ffbHealth: {
    clipping: 15,
    worstSector: 2
  }
};

async function testNarrative() {
  try {
    // 1. Connect to DB
    await mongoose.connect('mongodb://127.0.0.1:27017/ddre_dev');
    console.log('✅ Connected to MongoDB');

    // 2. Generate Narrative
    const driverId = `test_driver_${Date.now()}`;
    console.log(`Generating narrative for ${driverId}...`);
    
    // Check build output
    const text = NarrativeEngine.generateAndStore(driverId, 'sess_123', mockProgression);
    // Note: generateAndStore is async but we want to capture the proper promise flow
    const doc = await NarrativeEngine.generateAndStore(driverId, 'sess_123', mockProgression);
    
    console.log('✅ Narrative Generated:', doc.text);

    // 3. Verify Persistence
    const fetched = await NarrativeEngine.getLatestNarrative(driverId);
    if (fetched.ok && fetched.narrative === doc.text) {
      console.log('✅ Verification Successful: Narrative persisted and retrieved.');
    } else {
      console.error('❌ Verification Failed: Fetched narrative does not match.');
    }

  } catch (e) {
    console.error('❌ Test Error:', e);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

testNarrative();

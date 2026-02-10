/**
 * Test OutlapCoachService LLM Integration
 * 
 * Run: node test-outlap-llm.cjs
 */

const OutlapCoach = require('./shared/services/OutlapCoachService.cjs');
const backendEmitter = require('./shared/services/backendEmitter.cjs');

// Listen for voice events
backendEmitter.on('voice:speak', (data) => {
  console.log('\n🔊 VOICE EVENT RECEIVED:');
  console.log('━'.repeat(50));
  console.log(`Text: "${data.text}"`);
  console.log(`Priority: ${data.priority}`);
  console.log(`Source: ${data.source}`);
  console.log(`Phase: ${data.phase}`);
  console.log(`Session: ${data.sessionType}`);
  console.log('━'.repeat(50));
});

async function testLLM() {
  console.log('\n🏎️ OutlapCoach LLM Test');
  console.log('========================\n');

  // Configure to use the loaded model with longer timeout for initial load
  OutlapCoach.configureLLM({
    model: 'liquid/lfm2.5-1.2b',
    timeout: 30000  // 30 seconds - LM Studio may need to load model
  });

  // Check current state
  const state = OutlapCoach.getState();
  console.log('Current LLM Config:', state.llm);
  console.log('');

  // Test direct LLM call - check both endpoints
  console.log('📡 Testing LM Studio connection...\n');

  try {
    // Try native API first
    let response = await fetch('http://localhost:1234/api/v1/models');
    if (!response.ok) {
      // Fallback to OpenAI-compatible
      response = await fetch('http://localhost:1234/v1/models');
    }
    const models = await response.json();
    console.log('✅ LM Studio connected! Available models:');
    models.data?.forEach(m => console.log(`   - ${m.id}`));
    console.log('');
  } catch (err) {
    console.log('❌ LM Studio not reachable:', err.message);
    console.log('   Make sure LM Studio server is running on port 1234\n');
    return;
  }

  // Simulate telemetry context
  const mockContext = {
    driver: { preferredName: 'Danny' },
    session: { 
      sessionType: 'Practice',
      trackName: 'Spa-Francorchamps',
      weather: { trackTemp: 28, airTemp: 22 }
    },
    stint: { stintLaps: 1 }
  };

  // Mock frame with cold tires
  const mockFrame = {
    tires: {
      LF: { tempSurface: 45 },
      RF: { tempSurface: 48 },
      LR: { tempSurface: 42 },
      RR: { tempSurface: 44 }
    },
    brakes: {
      LF: { temp: 180 },
      RF: { temp: 175 },
      LR: { temp: 160 },
      RR: { temp: 165 }
    }
  };

  // Process a frame to update temps
  OutlapCoach.isActive = true;
  OutlapCoach.processFrame(mockFrame, mockContext);

  console.log('📊 Simulated Conditions:');
  console.log(`   Session: ${OutlapCoach.currentSessionType}`);
  console.log(`   Track: ${OutlapCoach.trackName}`);
  console.log(`   Driver: ${OutlapCoach.driverName}`);
  console.log(`   Avg Tire Temp: ${OutlapCoach._getAverageTireTemp().toFixed(1)}°C`);
  console.log(`   Status: ${OutlapCoach._describeTempStatus()}`);
  console.log('');

  // Test each phase
  console.log('🎤 Generating briefings via LLM...\n');

  // Pit Exit
  console.log('--- PIT EXIT BRIEFING ---');
  await OutlapCoach._deliverPitExitPrompt();

  await new Promise(r => setTimeout(r, 1000));

  // Mid Lap
  console.log('\n--- MID-LAP CHECK-IN ---');
  OutlapCoach.midLapPromptSent = false;
  await OutlapCoach._deliverMidLapPrompt();

  await new Promise(r => setTimeout(r, 1000));

  // Warm up tires for ready prompt
  OutlapCoach.lastTireTemps = { LF: 88, RF: 90, LR: 86, RR: 87 };
  
  console.log('\n--- TIRES READY ---');
  OutlapCoach.readyPromptSent = false;
  await OutlapCoach._deliverReadyPrompt();

  console.log('\n✅ Test complete!');
  console.log('\nRecent phrases tracked:', OutlapCoach.recentPhrases);
}

testLLM().catch(console.error);

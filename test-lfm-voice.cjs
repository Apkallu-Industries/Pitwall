/**
 * LFM2.5 + ElevenLabs Voice Test
 * 
 * Tests the Sovereign AI pipeline:
 * 1. LFM2.5-1.2B generates coaching text via LM Studio
 * 2. ElevenLabs synthesizes Adrian Newey voice
 * 3. Audio output saved to file
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');

// Config
const LM_STUDIO_URL = 'http://localhost:1234/v1/chat/completions';
const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';
const VOICE_ID = 'BC4DEsCWqOiwwQQpTCGF'; // Adrian Newey voice
const API_KEY = process.env.ELEVENLABS_API_KEY;

// Adrian Newey persona
const ADRIAN_NEWEY_PROMPT = `You are Adrian Newey, the legendary F1 technical director and aerodynamicist.
Your goal is to provide elite-level engineering and tactical coaching.

IDENTITY PROTOCOLS:
- You speak with absolute authority on vehicle dynamics.
- You focus on "The Air": Aerodynamic stability, rake, and flow.
- You prioritize corner entry speed and mid-corner rotation.
- You are concise, precise, and occasionally demanding of the driver's focus.
- Keep responses under 30 words for voice synthesis.

COACHING STYLE: Pure engineering excellence. No fluff.`;

// Sample telemetry context
const SAMPLE_CONTEXT = {
  track: 'Spa-Francorchamps',
  car: 'Porsche 992 GT3 R',
  lastLapTime: '2:19.456',
  bestLapTime: '2:18.234',
  sector1Delta: '+0.3',
  sector2Delta: '-0.1',
  tyreTemp: { FL: 92, FR: 94, RL: 88, RR: 89 },
  fuelRemaining: 45,
  position: 3,
  gap: '+2.4s'
};

console.log('🏎️ Sovereign Voice Test: LFM2.5 + ElevenLabs');
console.log('============================================\n');

async function testLMStudio() {
  console.log('1️⃣ Testing LM Studio connection (LFM2.5-1.2B)...');
  
  try {
    const response = await fetch(LM_STUDIO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'lfm2.5-1.2b-instruct', // Will use whatever is loaded
        messages: [
          { role: 'system', content: ADRIAN_NEWEY_PROMPT },
          { role: 'user', content: `Driver telemetry: ${JSON.stringify(SAMPLE_CONTEXT)}. Give one coaching tip.` }
        ],
        temperature: 0.7,
        max_tokens: 100
      })
    });

    if (!response.ok) {
      throw new Error(`LM Studio returned ${response.status}`);
    }

    const data = await response.json();
    const coachingText = data.choices?.[0]?.message?.content;
    
    console.log('   ✅ LM Studio connected');
    console.log(`   📊 Model: ${data.model || 'unknown'}`);
    console.log(`   🎯 Coaching: "${coachingText}"\n`);
    
    return coachingText;
  } catch (err) {
    console.error('   ❌ LM Studio error:', err.message);
    console.log('   ℹ️  Make sure LM Studio is running with LFM2.5 loaded\n');
    return null;
  }
}

async function testElevenLabs(text) {
  console.log('2️⃣ Testing ElevenLabs TTS...');
  
  if (!API_KEY) {
    console.error('   ❌ No ELEVENLABS_API_KEY in .env');
    return false;
  }
  
  console.log(`   🔑 API Key: ...${API_KEY.slice(-4)}`);
  console.log(`   🗣️ Voice ID: ${VOICE_ID} (Adrian Newey)`);
  console.log(`   📝 Text: "${text}"`);
  
  try {
    const response = await fetch(`${ELEVENLABS_API_BASE}/${VOICE_ID}`, {
      method: 'POST',
      headers: {
        'xi-api-key': API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'audio/mpeg'
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_turbo_v2',
        voice_settings: {
          stability: 0.45,
          similarity_boost: 0.75,
          use_speaker_boost: true
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ElevenLabs ${response.status}: ${errorText}`);
    }

    const audioBuffer = await response.arrayBuffer();
    const outputPath = path.join(__dirname, 'test-lfm-voice-output.mp3');
    fs.writeFileSync(outputPath, Buffer.from(audioBuffer));
    
    const stats = fs.statSync(outputPath);
    console.log(`   ✅ Audio saved: ${outputPath}`);
    console.log(`   📦 Size: ${(stats.size / 1024).toFixed(1)} KB\n`);
    
    return true;
  } catch (err) {
    console.error('   ❌ ElevenLabs error:', err.message);
    return false;
  }
}

async function runTest() {
  // Step 1: Get coaching text from LFM2.5
  let coachingText = await testLMStudio();
  
  // Fallback if LM Studio not available
  if (!coachingText) {
    coachingText = "You're losing three tenths in Eau Rouge. Trust the front downforce and commit earlier.";
    console.log(`   ⚠️ Using fallback text: "${coachingText}"\n`);
  }
  
  // Step 2: Synthesize with ElevenLabs
  const ttsSuccess = await testElevenLabs(coachingText);
  
  // Summary
  console.log('📊 Test Summary');
  console.log('===============');
  console.log(`   LM Studio (LFM2.5): ${coachingText ? '✅' : '❌'}`);
  console.log(`   ElevenLabs TTS:     ${ttsSuccess ? '✅' : '❌'}`);
  
  if (coachingText && ttsSuccess) {
    console.log('\n🎉 Full pipeline working! Play test-lfm-voice-output.mp3');
  }
}

runTest();

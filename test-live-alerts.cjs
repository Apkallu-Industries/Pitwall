/**
 * Live Alert Test - Simulates anomalies and triggers voice alerts
 * 
 * Tests the full pipeline:
 * 1. Detects anomaly in telemetry
 * 2. LFM2.5 generates urgent coaching
 * 3. ElevenLabs speaks it immediately
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');

// Config
const LM_STUDIO_URL = 'http://localhost:1234/v1/chat/completions';
const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';
const VOICE_ID = 'BC4DEsCWqOiwwQQpTCGF'; // Adrian Newey
const API_KEY = process.env.ELEVENLABS_API_KEY;

const ADRIAN_PROMPT = `You are Adrian Newey, legendary F1 technical director.
STRICT rules: Speak DIRECTLY to driver as "You". Under 15 words. No fluff. URGENT tone.`;

// Simulated anomaly scenarios
const SCENARIOS = [
  {
    name: 'Tyre Overheat',
    anomaly: { type: 'TYRE_OVERHEAT', value: '112°C', severity: 'high' },
    context: 'Front left tyre at 112°C, grip degrading fast'
  },
  {
    name: 'Fuel Critical',
    anomaly: { type: 'FUEL_CRITICAL', value: '1.8 laps', severity: 'urgent' },
    context: 'Only 1.8 laps of fuel remaining, pit window closing'
  },
  {
    name: 'Brake Fade',
    anomaly: { type: 'BRAKE_FADE', value: '850°C', severity: 'high' },
    context: 'Front brake temps at 850°C, fade imminent into heavy braking zone'
  },
  {
    name: 'Big Time Loss',
    anomaly: { type: 'TIME_LOSS', value: '+2.3s', severity: 'medium' },
    context: 'Lost 2.3 seconds this lap, likely missed apex at turn 5'
  },
  {
    name: 'Tyre Cold',
    anomaly: { type: 'TYRE_COLD', value: '62°C', severity: 'medium' },
    context: 'Rear tyres at 62°C after pit exit, no grip available'
  }
];

console.log('🚨 LIVE ALERT VOICE TEST');
console.log('========================\n');

async function getAlertResponse(scenario) {
  const prompt = `URGENT ALERT! ${scenario.anomaly.type}: ${scenario.anomaly.value}
Context: ${scenario.context}
Give ONE immediate instruction. Be direct. Under 15 words.`;

  try {
    const response = await fetch(LM_STUDIO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'lfm2.5-1.2b-instruct',
        messages: [
          { role: 'system', content: ADRIAN_PROMPT },
          { role: 'user', content: prompt }
        ],
        temperature: 0.5,
        max_tokens: 50
      })
    });

    if (!response.ok) throw new Error(`LM Studio ${response.status}`);
    const data = await response.json();
    return data.choices?.[0]?.message?.content || null;
  } catch (err) {
    console.error(`   ❌ LM Studio error: ${err.message}`);
    return null;
  }
}

async function speakAlert(text, filename) {
  if (!API_KEY) {
    console.error('   ❌ No ELEVENLABS_API_KEY');
    return false;
  }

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
          stability: 0.35,        // More urgent/emotional
          similarity_boost: 0.8,
          use_speaker_boost: true
        }
      })
    });

    if (!response.ok) throw new Error(`ElevenLabs ${response.status}`);

    const audioBuffer = await response.arrayBuffer();
    const outputPath = path.join(__dirname, filename);
    fs.writeFileSync(outputPath, Buffer.from(audioBuffer));
    
    return outputPath;
  } catch (err) {
    console.error(`   ❌ TTS error: ${err.message}`);
    return null;
  }
}

async function runScenario(scenario, index) {
  const severityIcon = {
    urgent: '🔴',
    high: '🟠', 
    medium: '🟡'
  }[scenario.anomaly.severity];

  console.log(`\n${severityIcon} Scenario ${index + 1}: ${scenario.name}`);
  console.log(`   Anomaly: ${scenario.anomaly.type} = ${scenario.anomaly.value}`);
  
  // Get AI response
  const alertText = await getAlertResponse(scenario);
  if (!alertText) {
    console.log('   ⏭️ Skipping TTS (no AI response)');
    return null;
  }
  
  console.log(`   🎯 Adrian says: "${alertText}"`);
  
  // Synthesize voice
  const filename = `alert-${index + 1}-${scenario.anomaly.type.toLowerCase()}.mp3`;
  const audioPath = await speakAlert(alertText, filename);
  
  if (audioPath) {
    console.log(`   🔊 Audio: ${filename}`);
  }
  
  return { scenario: scenario.name, text: alertText, audio: filename };
}

async function runAllTests() {
  console.log('Testing LM Studio connection...');
  
  try {
    const testResponse = await fetch(LM_STUDIO_URL.replace('/chat/completions', '/models'));
    if (!testResponse.ok) throw new Error('Cannot reach LM Studio');
    console.log('✅ LM Studio online\n');
  } catch (err) {
    console.error('❌ LM Studio not running. Start it with LFM2.5 loaded.\n');
    return;
  }

  if (!API_KEY) {
    console.error('❌ ELEVENLABS_API_KEY not set in .env\n');
    return;
  }
  console.log(`✅ ElevenLabs API Key: ...${API_KEY.slice(-4)}\n`);

  const results = [];
  
  for (let i = 0; i < SCENARIOS.length; i++) {
    const result = await runScenario(SCENARIOS[i], i);
    if (result) results.push(result);
    
    // Small delay between scenarios
    if (i < SCENARIOS.length - 1) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  console.log('\n\n📊 RESULTS SUMMARY');
  console.log('==================');
  results.forEach((r, i) => {
    console.log(`${i + 1}. ${r.scenario}`);
    console.log(`   "${r.text}"`);
    console.log(`   → ${r.audio}\n`);
  });

  console.log(`\n🎧 Play the alert files to hear Adrian Newey's urgent coaching!`);
  console.log(`   Example: start alert-1-tyre_overheat.mp3`);
}

runAllTests();

/**
 * Pit Wall Voice Test - True Race Engineer Calls
 * 
 * Tests realistic pit wall scenarios:
 * - "Car behind is gaining"
 * - "You're closing on the car ahead"
 * - "Maintain position, good gap"
 */

require('dotenv').config();
const fs = require('fs');
const path = require('path');

const LM_STUDIO_URL = 'http://localhost:1234/v1/chat/completions';
const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';
const VOICE_ID = 'BC4DEsCWqOiwwQQpTCGF'; // Adrian Newey
const API_KEY = process.env.ELEVENLABS_API_KEY;

const PIT_WALL_PROMPT = `You are Adrian Newey on the pit wall radio.
STRICT rules: Speak DIRECTLY to driver as "You". Under 20 words. 
Sound like a REAL F1 pit wall - professional, urgent when needed, encouraging.`;

// Real pit wall scenarios
const SCENARIOS = [
  {
    name: 'Car Behind Closing Fast',
    type: 'UNDER_ATTACK',
    data: {
      position: 4,
      gapBehind: 0.8,
      deltaBehind: -0.4, // Closing 0.4s/lap
      lapsUntilAttack: 2
    },
    prompt: `PIT WALL - P4
Car behind is closing 0.4 seconds per lap. Gap now 0.8 seconds.
They'll be on you in 2 laps. Give defensive advice.`
  },
  {
    name: 'Closing on Car Ahead',
    type: 'CLOSING_ON_CAR_AHEAD', 
    data: {
      position: 5,
      gapAhead: 1.4,
      deltaAhead: -0.5, // Closing 0.5s/lap
      lapsToPass: 3
    },
    prompt: `PIT WALL - P5
You're closing 0.5 seconds per lap on P4. Gap now 1.4 seconds.
Pass in approximately 3 laps. Give attacking advice.`
  },
  {
    name: 'In DRS Range',
    type: 'DRS_RANGE',
    data: {
      position: 3,
      gapAhead: 0.7,
      carAhead: 'Hamilton'
    },
    prompt: `PIT WALL - P3
You're in DRS range of Hamilton! Gap 0.7 seconds.
This is your chance. Give immediate attack instruction.`
  },
  {
    name: 'Building Comfortable Gap',
    type: 'GAP_BUILT',
    data: {
      position: 2,
      gapBehind: 4.2,
      gapAhead: 8.5
    },
    prompt: `PIT WALL - P2
Good pace! Gap to P3 is now 4.2 seconds, you're pulling away.
Gap to leader is 8.5 seconds. Give encouragement.`
  },
  {
    name: 'Battle for Position',
    type: 'RACING',
    data: {
      position: 6,
      gapAhead: 0.3,
      gapBehind: 0.4,
      carAhead: 'Verstappen',
      carBehind: 'Leclerc'
    },
    prompt: `PIT WALL - P6
Tight battle! Verstappen 0.3 ahead, Leclerc 0.4 behind.
Give strategic advice for this three-way fight.`
  }
];

console.log('🏁 PIT WALL VOICE TEST');
console.log('======================\n');

async function getPitWallCall(scenario) {
  try {
    const response = await fetch(LM_STUDIO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'lfm2.5-1.2b-instruct',
        messages: [
          { role: 'system', content: PIT_WALL_PROMPT },
          { role: 'user', content: scenario.prompt }
        ],
        temperature: 0.6,
        max_tokens: 60
      })
    });

    if (!response.ok) throw new Error(`LM Studio ${response.status}`);
    const data = await response.json();
    return data.choices?.[0]?.message?.content || null;
  } catch (err) {
    console.error(`   ❌ LM Studio: ${err.message}`);
    return null;
  }
}

async function speakCall(text, filename) {
  if (!API_KEY) return null;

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
          stability: 0.4,
          similarity_boost: 0.8,
          use_speaker_boost: true
        }
      })
    });

    if (!response.ok) throw new Error(`ElevenLabs ${response.status}`);

    const audioBuffer = await response.arrayBuffer();
    const outputPath = path.join(__dirname, filename);
    fs.writeFileSync(outputPath, Buffer.from(audioBuffer));
    return filename;
  } catch (err) {
    console.error(`   ❌ TTS: ${err.message}`);
    return null;
  }
}

async function runScenario(scenario, index) {
  const typeIcon = {
    'UNDER_ATTACK': '🔴',
    'CLOSING_ON_CAR_AHEAD': '🟢',
    'DRS_RANGE': '⚡',
    'GAP_BUILT': '✅',
    'RACING': '🏎️'
  }[scenario.type] || '📻';

  console.log(`\n${typeIcon} Scenario ${index + 1}: ${scenario.name}`);
  console.log(`   Type: ${scenario.type}`);
  console.log(`   Position: P${scenario.data.position}`);
  
  const callText = await getPitWallCall(scenario);
  if (!callText) {
    console.log('   ⏭️ Skipping (no AI response)');
    return null;
  }
  
  console.log(`   📻 Radio: "${callText}"`);
  
  const filename = `pitwall-${index + 1}-${scenario.type.toLowerCase()}.mp3`;
  const audio = await speakCall(callText, filename);
  
  if (audio) {
    console.log(`   🔊 Audio: ${filename}`);
  }
  
  return { name: scenario.name, type: scenario.type, call: callText, audio: filename };
}

async function runAllTests() {
  // Check connections
  try {
    await fetch(LM_STUDIO_URL.replace('/chat/completions', '/models'));
    console.log('✅ LM Studio connected (LFM2.5)');
  } catch {
    console.error('❌ LM Studio not running\n');
    return;
  }

  if (!API_KEY) {
    console.error('❌ No ELEVENLABS_API_KEY\n');
    return;
  }
  console.log(`✅ ElevenLabs ready\n`);

  const results = [];

  for (let i = 0; i < SCENARIOS.length; i++) {
    const result = await runScenario(SCENARIOS[i], i);
    if (result) results.push(result);
    await new Promise(r => setTimeout(r, 1500));
  }

  console.log('\n\n🏁 PIT WALL TEST COMPLETE');
  console.log('=========================');
  results.forEach((r, i) => {
    console.log(`\n${i + 1}. ${r.name}`);
    console.log(`   📻 "${r.call}"`);
  });

  console.log(`\n🎧 Play audio files to hear your pit wall!`);
  console.log(`   Example: start pitwall-1-under_attack.mp3`);
}

runAllTests();

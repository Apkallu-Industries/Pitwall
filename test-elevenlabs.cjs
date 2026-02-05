
require('dotenv').config();
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const API_KEY = process.env.ELEVENLABS_API_KEY;
const VOICE_ID = 'BC4DEsCWqOiwwQQpTCGF'; // AN - Adrian Newey

console.log('🎙️ ElevenLabs Test');
console.log('=================');

if (!API_KEY) {
    console.error('❌ No API Key found in .env (ELEVENLABS_API_KEY)');
    process.exit(1);
}

console.log('✅ API Key found (ends with ' + API_KEY.slice(-4) + ')');

async function testSynthesis() {
    console.log(`\nTesting synthesis for voice: ${VOICE_ID}...`);
    const text = "This is a test of the Cathedral nervous system. All systems nominal.";
    
    try {
        const response = await axios({
            method: 'post',
            url: `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`,
            data: {
                text: text,
                model_id: "eleven_turbo_v2",
                voice_settings: {
                    stability: 0.5,
                    similarity_boost: 0.75
                }
            },
            headers: {
                'xi-api-key': API_KEY,
                'Content-Type': 'application/json'
            },
            responseType: 'stream'
        });

        console.log('✅ Response received! Streaming to file...');
        
        const writer = fs.createWriteStream('test-output.mp3');
        response.data.pipe(writer);

        return new Promise((resolve, reject) => {
            writer.on('finish', () => {
                console.log('✅ Audio saved to test-output.mp3');
                console.log(`   File size: ${writer.bytesWritten} bytes`);
                resolve();
            });
            writer.on('error', reject);
        });

    } catch (error) {
        if (error.response) {
            console.error(`❌ API Error: ${error.response.status} - ${error.response.statusText}`);
            console.error('   Details:', error.response.data); // Might be a stream, so this might not print well
        } else {
            console.error('❌ Network/Script Error:', error.message);
        }
    }
}

testSynthesis();

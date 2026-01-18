// iracing-plugin/voiceService.js
import { SpeechConfig, SpeechSynthesizer, AudioConfig } from 'microsoft-cognitiveservices-speech-sdk';
import { preferences } from './db.js';

const LOCAL_TTS_URL = 'http://localhost:5002/api/tts';

// Reusable synthesizer instance for Azure
let azureSynthesizer = null;

function initializeAzureSynthesizer() {
    const key = preferences.azure_key;
    const region = preferences.azure_region;

    if (key && region) {
        const speechConfig = SpeechConfig.fromSubscription(key, region);
        speechConfig.speechSynthesisVoiceName = "en-US-AriaNeural"; // Default voice
        const audioConfig = AudioConfig.fromDefaultSpeakerOutput(); // Or null for in-memory synthesis
        
        if (azureSynthesizer) {
            azureSynthesizer.close();
        }
        azureSynthesizer = new SpeechSynthesizer(speechConfig, null);
        console.log("Azure Speech Synthesizer initialized.");
    } else {
        if (azureSynthesizer) {
            azureSynthesizer.close();
        }
        azureSynthesizer = null;
    }
}

// Initialize on startup
initializeAzureSynthesizer();

// Watch for preference changes
const originalSet = preferences.set;
preferences.set = (obj, prop, value) => {
    const result = originalSet(obj, prop, value);
    if (prop === 'azure_key' || prop === 'azure_region') {
        initializeAzureSynthesizer();
    }
    return result;
};


async function synthesizeAzure(text) {
    if (!azureSynthesizer) {
        throw new Error("Azure credentials not configured. Cannot synthesize speech.");
    }
    return new Promise((resolve, reject) => {
        azureSynthesizer.speakTextAsync(
            text,
            result => {
                if (result) {
                    const { audioData } = result;
                    resolve(Buffer.from(audioData));
                } else {
                    reject(new Error("Azure synthesis returned no result."));
                }
            },
            error => {
                reject(error);
                console.error("Azure speech synthesis failed:", error);
            }
        );
    });
}

async function synthesizeLocal(text) {
    try {
        const response = await fetch(LOCAL_TTS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text }),
        });
        if (!response.ok) {
            throw new Error(`Local TTS server responded with status ${response.status}`);
        }
        const arrayBuffer = await response.arrayBuffer();
        return Buffer.from(arrayBuffer);
    } catch (e) {
        console.error("Local TTS synthesis failed:", e.message);
        throw new Error(`Failed to connect to local TTS server. Is it running? Details: ${e.message}`);
    }
}

export const textToSpeech = async (text) => {
    const provider = preferences.voice_provider || 'local'; // Default to Local if not set

    if (provider === 'local') {
        return await synthesizeLocal(text);
    } else {
        return await synthesizeAzure(text);
    }
};
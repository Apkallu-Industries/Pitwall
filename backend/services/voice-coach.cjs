const backendEmitter = require('../../shared/services/backendEmitter.cjs');
const aiAdvisor = require('./ai-local-advisor.cjs');
let piperTTS = null;
try {
  piperTTS = require('./piper-tts.cjs');
} catch (e) {
  console.warn('[VoiceCoach] Piper TTS not available:', e.message);
}

// Configuration
const ELEVENLABS_API_BASE = 'https://api.elevenlabs.io/v1/text-to-speech';
const DEFAULT_MODEL = 'eleven_turbo_v2';
const DEFAULT_VOICE = 'pNInz6obpgDQGcFmaJgB';

// State
const PIT_CHIEF_ONLY = process.env.PIT_CHIEF_ONLY === '1' || process.env.PIT_CHIEF_ONLY === 'true';
let isEnabled = PIT_CHIEF_ONLY ? false : false;
let apiKey = null;
let voiceId = DEFAULT_VOICE;
let isInitialized = false;
let ttsEngine = 'elevenlabs'; // 'elevenlabs' | 'piper' | 'browser'

// Voice Queue System (Non-blocking worker)
const voiceQueue = [];
let isProcessingQueue = false;
let lastSpokenAt = 0;
const MIN_SPEAK_INTERVAL = 8000; // 8 seconds between phrases

/**
 * Configure the voice coach from global settings
 */
function configure(config = {}) {
    if (PIT_CHIEF_ONLY) {
        console.log('[VoiceCoach] PIT_CHIEF_ONLY enabled - forcing voice coaching disabled');
        isEnabled = false;
        return;
    }
    if (config.apiKey) apiKey = config.apiKey;
    if (config.voiceId) voiceId = config.voiceId;
    if (typeof config.enabled === 'boolean') isEnabled = config.enabled;
    if (config.ttsEngine) ttsEngine = config.ttsEngine;
    console.log(`[VoiceCoach] Configured: enabled=${isEnabled}, engine=${ttsEngine}, hasKey=${!!apiKey}`);
}

/**
 * Update context from driver settings (e.g. coaching mode)
 */
function setDriverContext(data = {}) {
    console.log(`[VoiceCoach] Driver context updated:`, data);
    // Future: Use this to tune voice stability/similarity or trigger specific greetings
}

/**
 * Add a message to the coaching queue
 * Priority: 'urgent' > 'high' > 'normal'
 * - urgent: Safety/critical (not used yet)
 * - high: Rally co-pilot pacenotes (must be spoken before corner entry)
 * - normal: Post-corner coaching feedback
 */
function queueCoaching(text, priority = 'normal') {
    if (PIT_CHIEF_ONLY) {
        console.warn('[VoiceCoach] PIT_CHIEF_ONLY enabled - skip queue');
        return;
    }
    if (!isEnabled || !apiKey || !text) {
        console.warn(`[VoiceCoach] Skip queue: enabled=${isEnabled}, hasKey=${!!apiKey}, hasText=${!!text}`);
        return;
    }
    
    // De-duplicate: if same text is already in queue, ignore
    if (voiceQueue.some(q => q.text === text)) return;

    voiceQueue.push({ text, priority, addedAt: Date.now() });
    
    // Sort by priority: urgent > high > normal
    const priorityOrder = { urgent: 0, high: 1, normal: 2 };
    voiceQueue.sort((a, b) => {
        return (priorityOrder[a.priority] || 2) - (priorityOrder[b.priority] || 2);
    });

    processQueue();
}

/**
 * Worker to process the voice queue
 */
async function processQueue() {
    if (isProcessingQueue || voiceQueue.length === 0) return;
    
    const now = Date.now();
    if (now - lastSpokenAt < MIN_SPEAK_INTERVAL) {
        // Wait and try again
        setTimeout(processQueue, 1000);
        return;
    }

    isProcessingQueue = true;
    const item = voiceQueue.shift();
    
    try {
        await speak(item.text);
        lastSpokenAt = Date.now();
    } catch (e) {
        console.error('[VoiceCoach] Worker error:', e.message);
    } finally {
        isProcessingQueue = false;
        // Schedule next check
        if (voiceQueue.length > 0) {
            setTimeout(processQueue, 2000);
        }
    }
}

/**
 * Direct TTS call (Internal) — routes through active engine
 */
async function speak(text) {
    try {
        // Route based on engine selection
        if (ttsEngine === 'piper' && piperTTS && piperTTS.isPiperReady()) {
            return await speakWithPiper(text);
        }
        
        if (ttsEngine === 'elevenlabs' && apiKey) {
            return await speakWithElevenLabs(text);
        }

        // Fallback: try Piper if 11Labs fails or no key
        if (piperTTS && piperTTS.isPiperReady()) {
            console.log('[VoiceCoach] No 11Labs key, falling back to Piper');
            return await speakWithPiper(text);
        }

        // Last resort: emit for browser TTS on frontend
        console.log('[VoiceCoach] No TTS engine available, emitting for browser fallback');
        backendEmitter.emit('voice:speak', {
            text,
            engine: 'browser',
            timestamp: Date.now()
        });
        return true;
    } catch (e) {
        console.error('[VoiceCoach] TTS Error:', e.message);
        // Try browser fallback on any error
        backendEmitter.emit('voice:speak', {
            text,
            engine: 'browser',
            timestamp: Date.now()
        });
        return false;
    }
}

/**
 * Speak via ElevenLabs (Premium)
 */
async function speakWithElevenLabs(text) {
    // Personalize voice settings based on coaching mode
    const SessionEngine = require('../../shared/services/SessionEngine.cjs');
    const ctx = SessionEngine.getContext();
    const mode = ctx.driver?.coachingMode || 'full';
    
    let stability = 0.45;
    let similarityBoost = 0.75;
    
    if (mode === 'minimal') {
        stability = 0.3;
        similarityBoost = 0.85;
    }

    const url = `${ELEVENLABS_API_BASE}/${voiceId}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'xi-api-key': apiKey,
            'Content-Type': 'application/json',
            'Accept': 'audio/mpeg'
        },
        body: JSON.stringify({
            text,
            model_id: DEFAULT_MODEL,
            voice_settings: {
                stability,
                similarity_boost: similarityBoost,
                use_speaker_boost: true
            }
        })
    });
    
    if (!response.ok) {
        throw new Error(`ElevenLabs error: ${response.status}`);
    }
    
    const audioBuffer = await response.arrayBuffer();
    
    backendEmitter.emit('voice:speak', {
        audio: Buffer.from(audioBuffer).toString('base64'),
        text,
        engine: 'elevenlabs',
        timestamp: Date.now()
    });
    
    return true;
}

/**
 * Speak via Piper (Free, Local)
 */
async function speakWithPiper(text) {
    const audioBase64 = await piperTTS.synthesizeBase64(text, {
        speed: 0.9, // Slightly faster for radio feel
    });
    
    backendEmitter.emit('voice:speak', {
        audio: audioBase64,
        text,
        engine: 'piper',
        mimeType: 'audio/wav',
        timestamp: Date.now()
    });
    
    return true;
}

/**
 * Initialize listeners
 */
function init() {
    if (isInitialized) return;
    isInitialized = true;

    if (PIT_CHIEF_ONLY) {
        console.log('[VoiceCoach] PIT_CHIEF_ONLY enabled - skipping all voice-coach listeners');
        return;
    }

    // 1. Listen for lap completion -> Get quick coaching line
    backendEmitter.on('lap:complete', async (lapSummary) => {
        if (!isEnabled || !apiKey) return;

        try {
            const SessionEngine = require('../../shared/services/SessionEngine.cjs');
            const ctx = SessionEngine.getContext();
            
            // Fetch advice asynchronously (non-blocking)
            aiAdvisor.getQuickCoachingLine(ctx).then(line => {
                if (line) {
                    console.log(`[VoiceCoach] Queuing lap advice: "${line}"`);
                    queueCoaching(line, 'normal');
                }
            });
        } catch (e) {
            console.error('[VoiceCoach] Error on lap complete:', e.message);
        }
    });
    
    // 3. Listen for deep analysis results
    backendEmitter.on('ai:adviceGenerated', (data) => {
        if (!isEnabled || !apiKey || !data.advice) return;
        
        const summary = data.advice.summary;
        if (summary) {
            console.log(`[VoiceCoach] Queuing analysis summary: "${summary}"`);
            queueCoaching(summary, 'normal');
        }
    });

    // 4. Listen for Observer Link (Pit Exit) - Generate AI greeting
    backendEmitter.on('observer:link-established', async () => {
        if (!isEnabled) return;
        
        console.log(`[VoiceCoach] Observer link established - staggering AI greeting (5s delay)...`);
        
        // Stagger the load: physics + telemetry spike happens immediately on pit exit.
        // We wait 5 seconds before hitting LM Studio and ElevenLabs to avoid a system freeze.
        setTimeout(async () => {
            try {
                const pitExitLine = await aiAdvisor.getQuickCoachingLine({
                    live: { onTrack: true, inPits: false },
                    driver: { name: 'Driver' },
                    _contextHint: 'pit_exit_greeting'
                });
                
                if (pitExitLine) {
                    queueCoaching(pitExitLine, 'normal');
                } else {
                    // Fallback if AI fails - but make it simple
                    queueCoaching("Alright, let's get some clean data.", 'normal');
                }
            } catch (e) {
                console.warn('[VoiceCoach] AI greeting failed:', e.message);
            }
        }, 5000);
    });

    console.log('[VoiceCoach] Initialized - Radio open (AI-driven mode).');
}

module.exports = {
    configure,
    setDriverContext,
    queueCoaching,
    init
};

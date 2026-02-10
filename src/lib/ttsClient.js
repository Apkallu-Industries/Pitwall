// ═══════════════════════════════════════════════════════════════════════════════
// TTS Client — Multi-Engine Voice Synthesis
// 
// Engine hierarchy:
//   1. ElevenLabs (Premium) — Best quality, requires API key
//   2. Piper (Free) — Fast local neural TTS via backend service
//   3. Browser (Fallback) — Built-in Web Speech API, always available
//
// The active engine is stored in localStorage('tts_engine').
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_MODEL = 'eleven_turbo_v2';
const DEFAULT_VOICE = 'pNInz6obpgDQGcFmaJgB'; // Adam

// ═══════════════════════════════════════════════════════════════════════════════
// ENGINE SELECTION
// ═══════════════════════════════════════════════════════════════════════════════

export const TTS_ENGINES = {
  ELEVENLABS: 'elevenlabs',
  PIPER: 'piper',
  BROWSER: 'browser',
};

export function getActiveEngine() {
  if (typeof localStorage !== 'undefined') {
    return localStorage.getItem('tts_engine') || TTS_ENGINES.ELEVENLABS;
  }
  return TTS_ENGINES.ELEVENLABS;
}

export function setActiveEngine(engine) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('tts_engine', engine);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ELEVENLABS (Premium)
// ═══════════════════════════════════════════════════════════════════════════════

const getApiKey = () => {
  if (typeof localStorage !== 'undefined') {
    const stored = localStorage.getItem('elevenlabs_api_key');
    if (stored && stored.trim().length > 0) return stored.trim();
  }
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ELEVENLABS_API_KEY) {
    return import.meta.env.VITE_ELEVENLABS_API_KEY;
  }
  return null;
};

export async function synthesizeWithElevenLabs(text, voiceId, options = {}) {
  const apiKey = options.apiKey || getApiKey();
  if (!apiKey) {
    throw new Error('ElevenLabs API key not set. Add it in TTS Settings or VITE_ELEVENLABS_API_KEY.');
  }

  const finalVoice = voiceId || DEFAULT_VOICE;
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${finalVoice}`;
  const body = {
    text,
    model_id: options.modelId || DEFAULT_MODEL,
    voice_settings: options.voiceSettings || {
      stability: 0.35,
      similarity_boost: 0.75,
      style: 0.1,
      use_speaker_boost: true,
    },
    output_format: options.outputFormat || 'mp3',
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const textErr = await response.text();
    throw new Error(`ElevenLabs TTS failed (${response.status}): ${textErr || response.statusText}`);
  }

  return await response.blob();
}

export function hasElevenLabsKey() {
  return !!getApiKey();
}

// ═══════════════════════════════════════════════════════════════════════════════
// PIPER (Free, Local)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Synthesize via Piper (runs on backend via Electron IPC)
 * Returns an audio Blob (WAV)
 */
export async function synthesizeWithPiper(text, options = {}) {
  if (!window.electronAPI?.invoke) {
    throw new Error('Piper TTS requires the desktop app (Electron).');
  }

  const result = await window.electronAPI.invoke('tts:piper:synthesize', {
    text,
    voice: options.voice || localStorage.getItem('piper_voice') || 'ryan-medium',
    speed: options.speed || parseFloat(localStorage.getItem('piper_speed') || '0.9'),
  });

  if (!result.success) {
    throw new Error(result.error || 'Piper synthesis failed');
  }

  // Convert base64 WAV to Blob
  const binary = atob(result.audio);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

/**
 * Get Piper TTS status from backend
 */
export async function getPiperStatus() {
  if (!window.electronAPI?.invoke) return { installed: false, ready: false };
  try {
    return await window.electronAPI.invoke('tts:piper:status');
  } catch {
    return { installed: false, ready: false };
  }
}

/**
 * Install Piper TTS via backend
 */
export async function installPiper() {
  if (!window.electronAPI?.invoke) {
    throw new Error('Piper install requires the desktop app.');
  }
  return await window.electronAPI.invoke('tts:piper:install');
}

// ═══════════════════════════════════════════════════════════════════════════════
// BROWSER (Built-in Fallback)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Get available browser voices
 */
export function getBrowserVoices() {
  if (!('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'));
}

/**
 * Synthesize via browser's built-in Speech Synthesis
 * Returns a Promise that resolves when speech finishes
 */
export function synthesizeWithBrowser(text, options = {}) {
  return new Promise((resolve, reject) => {
    if (!('speechSynthesis' in window)) {
      return reject(new Error('Browser does not support speech synthesis'));
    }

    // Cancel any ongoing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    
    // Voice selection
    const voices = window.speechSynthesis.getVoices();
    const savedVoice = options.voice || localStorage.getItem('browser_voice');
    if (savedVoice) {
      const match = voices.find(v => v.name === savedVoice || v.voiceURI === savedVoice);
      if (match) utterance.voice = match;
    } else {
      // Try to find a good English male voice for Pit Chief feel
      const preferred = voices.find(v => 
        v.lang.startsWith('en') && v.name.includes('David')
      ) || voices.find(v => v.lang.startsWith('en-US'));
      if (preferred) utterance.voice = preferred;
    }

    // Tuning for race engineer feel
    utterance.rate = options.rate ?? parseFloat(localStorage.getItem('browser_voice_rate') || '1.05');
    utterance.pitch = options.pitch ?? parseFloat(localStorage.getItem('browser_voice_pitch') || '0.85');
    utterance.volume = options.volume ?? 1.0;

    utterance.onend = () => resolve();
    utterance.onerror = (e) => reject(new Error(`Browser TTS error: ${e.error}`));

    window.speechSynthesis.speak(utterance);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// UNIFIED SYNTHESIS — The Fallback Chain
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Synthesize text using the active engine with automatic fallback.
 * 
 * Chain: Selected Engine → Piper → Browser → Error
 * 
 * @param {string} text - Text to speak
 * @param {object} options - Engine-specific options
 * @returns {Promise<void>} Resolves when audio starts playing
 */
export async function speak(text, options = {}) {
  const engine = options.engine || getActiveEngine();
  const outputDevice = localStorage.getItem('audio_output_device');

  // Helper to play a blob on the correct output device
  const playBlob = async (blob) => {
    const audioUrl = URL.createObjectURL(blob);
    const audio = new Audio(audioUrl);
    
    if (outputDevice && outputDevice !== 'default' && typeof audio.setSinkId === 'function') {
      try { await audio.setSinkId(outputDevice); } catch (e) {
        console.warn('[TTS] Failed to set output device:', e);
      }
    }

    audio.onended = () => URL.revokeObjectURL(audioUrl);
    await audio.play();
  };

  // Try the selected engine
  try {
    if (engine === TTS_ENGINES.ELEVENLABS) {
      const blob = await synthesizeWithElevenLabs(text, options.voiceId, options);
      await playBlob(blob);
      return;
    }

    if (engine === TTS_ENGINES.PIPER) {
      const blob = await synthesizeWithPiper(text, options);
      await playBlob(blob);
      return;
    }

    if (engine === TTS_ENGINES.BROWSER) {
      await synthesizeWithBrowser(text, options);
      return;
    }
  } catch (err) {
    console.warn(`[TTS] ${engine} failed: ${err.message}, trying fallback...`);
  }

  // Fallback chain
  if (engine !== TTS_ENGINES.PIPER) {
    try {
      const piperStatus = await getPiperStatus();
      if (piperStatus.ready) {
        console.log('[TTS] Falling back to Piper...');
        const blob = await synthesizeWithPiper(text, options);
        await playBlob(blob);
        return;
      }
    } catch (e) {
      console.warn('[TTS] Piper fallback failed:', e.message);
    }
  }

  if (engine !== TTS_ENGINES.BROWSER) {
    try {
      console.log('[TTS] Falling back to Browser TTS...');
      await synthesizeWithBrowser(text, options);
      return;
    } catch (e) {
      console.warn('[TTS] Browser fallback failed:', e.message);
    }
  }

  console.error('[TTS] All engines failed for text:', text);
}

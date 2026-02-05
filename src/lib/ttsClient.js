// ElevenLabs TTS helper with local-first key lookup
// Looks for API key in localStorage ('elevenlabs_api_key') or Vite env (VITE_ELEVENLABS_API_KEY).
// Returns an audio Blob.

const DEFAULT_MODEL = 'eleven_turbo_v2';
const DEFAULT_VOICE = 'pNInz6obpgDQGcFmaJgB'; // Adam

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

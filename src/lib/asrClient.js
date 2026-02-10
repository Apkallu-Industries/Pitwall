// ASR client with local-first LM Studio autodetect and backend fallback
// Accepts audio Blob and returns { transcript, confidence, raw, source }

const AUTO_ENDPOINTS = [
  'http://localhost:1234',
  'http://127.0.0.1:1234',
  'http://100.64.239.96:1234',
  'http://169.254.83.107:1234',
];

const DEFAULT_MODEL = 'whisper-small';
const DEFAULT_LANGUAGE = 'en';

const parseConfidence = (value) => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const num = parseFloat(value);
    return Number.isFinite(num) ? num : null;
  }
  return null;
};

const parseTranscriptPayload = (data) => {
  if (!data) return { transcript: '', confidence: null, raw: data };
  const transcript = data.text || data.transcript || data.message || '';
  const confidence = parseConfidence(data.confidence || data.score || data.probability);
  return { transcript, confidence, raw: data };
};

const getStored = (key, fallback = '') => {
  if (typeof localStorage === 'undefined') return fallback;
  const value = localStorage.getItem(key);
  return value ?? fallback;
};

const resolveConfig = (overrides = {}) => {
  const model = overrides.model || getStored('asr_model', DEFAULT_MODEL) || DEFAULT_MODEL;
  const language = overrides.language || getStored('asr_language', DEFAULT_LANGUAGE) || DEFAULT_LANGUAGE;
  const endpoint = overrides.endpoint || getStored('asr_url', '').trim();
  const confidenceThreshold = parseFloat(getStored('asr_confidence', '0')) || 0;
  return { model, language, endpoint, confidenceThreshold };
};

const buildFormData = (blob, { model, language, prompt, temperature, vad }) => {
  const form = new FormData();
  form.append('file', blob, 'audio.webm');
  form.append('model', model || DEFAULT_MODEL);
  if (language) form.append('language', language);
  if (prompt) form.append('prompt', prompt);
  if (typeof temperature === 'number') form.append('temperature', String(temperature));
  if (typeof vad === 'boolean') form.append('use_vad', vad ? 'true' : 'false');
  return form;
};

async function tryTranscribe(url, formData) {
  const response = await fetch(url, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`ASR request failed (${response.status}): ${errText || response.statusText}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await response.json();
    return parseTranscriptPayload(data);
  }

  // Some servers return plain text transcript
  const text = await response.text();
  return { transcript: text || '', confidence: null, raw: text };
}

export async function transcribeAudio(blob, options = {}) {
  if (!blob) throw new Error('No audio provided for transcription');

  const { model, language, endpoint, confidenceThreshold } = resolveConfig(options);
  const formData = buildFormData(blob, {
    model,
    language,
    prompt: options.prompt,
    temperature: options.temperature,
    vad: options.vad,
  });

  const tried = [];

  const endpoints = [endpoint, ...(options.autoEndpoints || AUTO_ENDPOINTS)]
    .filter(Boolean)
    .map((base) => base.endsWith('/v1/audio/transcriptions') ? base : `${base.replace(/\/$/, '')}/v1/audio/transcriptions`);

  for (const url of endpoints) {
    try {
      const result = await tryTranscribe(url, formData);
      if (confidenceThreshold && result.confidence !== null && result.confidence < confidenceThreshold) {
        throw new Error(`Transcript confidence ${result.confidence} below threshold ${confidenceThreshold}`);
      }
      return { ...result, source: url };
    } catch (err) {
      tried.push({ url, error: err.message });
    }
  }

  // Backend fallback
  try {
    const backendUrl = options.backendUrl || '/api/transcribe';
    const backendResult = await tryTranscribe(backendUrl, formData);
    if (confidenceThreshold && backendResult.confidence !== null && backendResult.confidence < confidenceThreshold) {
      throw new Error(`Transcript confidence ${backendResult.confidence} below threshold ${confidenceThreshold}`);
    }
    return { ...backendResult, source: backendUrl };
  } catch (err) {
    tried.push({ url: options.backendUrl || '/api/transcribe', error: err.message });
  }

  const detail = tried.map((t) => `${t.url}: ${t.error}`).join(' | ');
  throw new Error(`ASR failed for all endpoints. ${detail}`);
}

export function getASRConfig() {
  const { model, language, endpoint, confidenceThreshold } = resolveConfig();
  return { model, language, endpoint, confidenceThreshold };
}

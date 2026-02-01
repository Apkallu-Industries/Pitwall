import { apiClient } from '@/api/apiClient';

const DEFAULT_ENDPOINTS = {
  lmstudio: 'http://localhost:1234/v1/chat/completions',
  ollama: 'http://localhost:11434/api/generate',
  lemonade: 'http://localhost:1234/v1/chat/completions',
};

const DEFAULT_LMSTUDIO_MODELS = [
  'liquid/lfm2.5-1.2b',
  'deepseek/deepseek-r1-0528-qwen3-8b',
  'openai/gpt-oss-20b',
  'ibm/granite-4-h-small',
  'bytedance/seed-oss-36b',
  'gpt-3.5-turbo',
  'nvidia/nemotron-3-nano',
];

export function resolveLLMConfig() {
  const saved = localStorage.getItem('llm_config');
  if (!saved) {
    return { provider: 'custom' };
  }

  try {
    const raw = JSON.parse(saved);
    const provider = raw.provider || 'custom';
    const defaultEndpoint = DEFAULT_ENDPOINTS[provider];
    const endpoint = (raw.endpoint && raw.endpoint.trim()) || defaultEndpoint || '';

    return {
      provider,
      endpoint,
      model: raw.model || '',
      apiKey: raw.apiKey || '',
    };
  } catch (error) {
    console.warn('Invalid llm_config in localStorage; falling back to custom.', error);
    return { provider: 'custom' };
  }
}

export async function callLLM(prompt, { onLocalCall } = {}) {
  const config = resolveLLMConfig();

  // Built-in cloud AI path
  if (!config || config.provider === 'custom') {
    // Try Electron bridge first
    try {
      const res = await apiClient.integrations.Core.InvokeLLM({
        prompt,
        add_context_from_internet: false,
      });
      if (res) return res;
    } catch (err) {
      console.warn('[LLM] Core.InvokeLLM failed, falling back to LM Studio autodetect', err);
    }

    // Fallback: auto-detect LM Studio (OpenAI-compatible) without user config
    const autoEndpoints = [
      'http://localhost:1234',
      'http://127.0.0.1:1234',
      'http://100.64.239.96:1234',
      'http://169.254.83.107:1234',
    ];

    const modelCandidates = [config?.model, ...DEFAULT_LMSTUDIO_MODELS].filter(Boolean);

    for (const base of autoEndpoints) {
      const url = `${base}/v1/chat/completions`;
      for (const model of modelCandidates) {
        try {
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              model,
              messages: [{ role: 'user', content: prompt }],
              stream: false,
            }),
          });

          if (!response.ok) {
            console.warn(`[LLM] LM Studio at ${url} model ${model} returned ${response.status}`);
            continue;
          }

          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || data.response || data.message;
          if (content) {
            onLocalCall?.({ provider: 'lmstudio-auto', endpoint: url, model });
            return content;
          }
        } catch (err) {
          console.warn(`[LLM] LM Studio probe failed at ${base} model ${model}`, err);
        }
      }
    }

    throw new Error('LLM not available: tried Electron bridge and LM Studio autodetect. Configure provider in Settings → LLM Settings.');
  }

  const { provider, endpoint, model, apiKey } = config;
  const resolvedEndpoint = endpoint && endpoint.trim().length > 0
    ? endpoint
    : DEFAULT_ENDPOINTS[provider];

  if (!resolvedEndpoint || !model) {
    throw new Error('LLM not configured: please set both Endpoint URL and Model in AI Provider settings.');
  }

  onLocalCall?.({ provider, endpoint: resolvedEndpoint, model });
  console.info('[LLM] dispatch', { provider, endpoint: resolvedEndpoint, model });

  const headers = {
    'Content-Type': 'application/json',
    ...(apiKey && { Authorization: `Bearer ${apiKey}` }),
  };

  const body = provider === 'ollama'
    ? { model, prompt, stream: false }
    : { model, messages: [{ role: 'user', content: prompt }], stream: false };

  const response = await fetch(resolvedEndpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`LLM request failed: ${response.status} ${response.statusText}`);
  }

  const data = await response.json();

  if (provider === 'ollama') {
    return data.response || data.output || data.message || '';
  }

  return data.choices?.[0]?.message?.content || data.response || data.message || '';
}

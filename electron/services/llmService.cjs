// LLM Service
// Ported to CommonJS

const LLM_PROVIDERS = {
  LM_STUDIO: {
    name: 'LM Studio',
    defaultPort: 1234,
    defaultHost: 'localhost',
    apiPath: '/v1/chat/completions',
    modelsPath: '/v1/models',
    format: 'openai',
  },
  OLLAMA: {
    name: 'Ollama',
    defaultPort: 11434,
    defaultHost: 'localhost',
    apiPath: '/api/chat',
    modelsPath: '/api/tags',
    format: 'ollama',
  },
  LMSTUDIO: {
    name: 'LMStudio',
    defaultPort: 1234,
    defaultHost: 'localhost',
    apiPath: '/v1/chat/completions',
    modelsPath: '/v1/models',
    format: 'openai',
  },
  CUSTOM: {
    name: 'Custom Endpoint',
    defaultPort: 8080,
    defaultHost: 'localhost',
    apiPath: '/v1/chat/completions',
    modelsPath: '/v1/models',
    format: 'openai',
  },
};

class LLMService {
  constructor() {
    this.config = this.loadConfig();
    this.currentProvider = null;
    this.availableModels = [];
  }

  loadConfig() {
    return {
      provider: 'LM_STUDIO',
      host: 'localhost',
      port: 1234,
      model: null,
      apiKey: null,
      customEndpoint: null,
      temperature: 0.7,
      maxTokens: 2048,
      enabled: false,
    };
  }

  async saveConfig(config) {
    this.config = { ...this.config, ...config };
    console.log('[LLM] Configuration saved:', this.config);
  }

  getProviderConfig(providerName) {
    return LLM_PROVIDERS[providerName] || LLM_PROVIDERS.CUSTOM;
  }

  buildApiUrl(endpoint = 'chat') {
    const provider = this.getProviderConfig(this.config.provider);
    const host = this.config.host || provider.defaultHost;
    const port = this.config.port || provider.defaultPort;
    
    if (this.config.customEndpoint) {
      return this.config.customEndpoint;
    }

    const path = endpoint === 'models' ? provider.modelsPath : provider.apiPath;
    return `http://${host}:${port}${path}`;
  }

  async testConnection() {
    try {
      const url = this.buildApiUrl('models');
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return {
        success: true,
        connected: true,
        models: this.parseModelsResponse(data),
      };
    } catch (error) {
      return {
        success: false,
        connected: false,
        error: error.message,
      };
    }
  }

  parseModelsResponse(data) {
    const provider = this.getProviderConfig(this.config.provider);

    if (provider.format === 'openai') {
      return data.data?.map(model => ({
        id: model.id,
        name: model.id,
        owned_by: model.owned_by,
      })) || [];
    } else if (provider.format === 'ollama') {
      return data.models?.map(model => ({
        id: model.name,
        name: model.name,
        size: model.size,
      })) || [];
    }

    return [];
  }

  async getAvailableModels() {
    const result = await this.testConnection();
    if (result.success) {
      this.availableModels = result.models;
      return result.models;
    }
    return [];
  }

  async chat(messages, options = {}) {
    if (!this.config.enabled) {
      throw new Error('LLM service is not enabled');
    }

    if (!this.config.model) {
      throw new Error('No model selected');
    }

    const provider = this.getProviderConfig(this.config.provider);
    const url = this.buildApiUrl('chat');

    const requestBody = this.buildChatRequest(messages, options, provider);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` }),
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return this.parseChatResponse(data, provider);
    } catch (error) {
      console.error('[LLM] Chat error:', error);
      throw error;
    }
  }

  buildChatRequest(messages, options, provider) {
    if (provider.format === 'openai') {
      return {
        model: this.config.model,
        messages: messages,
        temperature: options.temperature || this.config.temperature,
        max_tokens: options.maxTokens || this.config.maxTokens,
        stream: options.stream || false,
      };
    } else if (provider.format === 'ollama') {
      return {
        model: this.config.model,
        messages: messages,
        options: {
          temperature: options.temperature || this.config.temperature,
          num_predict: options.maxTokens || this.config.maxTokens,
        },
        stream: options.stream || false,
      };
    }

    return {};
  }

  parseChatResponse(data, provider) {
    if (provider.format === 'openai') {
      return {
        content: data.choices?.[0]?.message?.content || '',
        role: data.choices?.[0]?.message?.role || 'assistant',
        finishReason: data.choices?.[0]?.finish_reason,
        usage: data.usage,
      };
    } else if (provider.format === 'ollama') {
      return {
        content: data.message?.content || '',
        role: data.message?.role || 'assistant',
        finishReason: data.done ? 'stop' : null,
        usage: {
          prompt_tokens: data.prompt_eval_count,
          completion_tokens: data.eval_count,
          total_tokens: (data.prompt_eval_count || 0) + (data.eval_count || 0),
        },
      };
    }

    return { content: '', role: 'assistant' };
  }

  getConfig() {
    return { ...this.config };
  }

  getProviders() {
    return Object.keys(LLM_PROVIDERS).map(key => ({
      id: key,
      name: LLM_PROVIDERS[key].name,
      defaultPort: LLM_PROVIDERS[key].defaultPort,
    }));
  }
}

// Singleton instance
let llmServiceInstance = null;

function getLLMService() {
  if (!llmServiceInstance) {
    llmServiceInstance = new LLMService();
  }
  return llmServiceInstance;
}

module.exports = { getLLMService, LLMService, LLM_PROVIDERS };

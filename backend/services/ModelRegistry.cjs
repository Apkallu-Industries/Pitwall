// backend/services/ModelRegistry.cjs
// Capability matrix for known local models
// Part of the Pit Crew System - Gen 3/4

const { TIERS } = require('../../shared/services/HardwareTier.cjs');

/**
 * Known models and their attributes
 * idPattern can be exact or a prefix (e.g., 'qwen3-coder-30b' or 'qwen3-coder*')
 */
const MODEL_REGISTRY = [
  {
    idPattern: 'qwen3-coder-30b',
    label: 'Qwen3 Coder 30B',
    roles: ['coder', 'orchestrator'],
    strengths: ['agentic_coding', 'deep_analysis', 'setup_opt'],
    minTier: TIERS.POWER,
    recommendedContext: {
      [TIERS.POWER]: 16384,
      [TIERS.TITAN]: 32768,
    },
  },
  {
    idPattern: 'qwen2.5-coder-32b',
    label: 'Qwen 2.5 Coder 32B',
    roles: ['coder'],
    strengths: ['coding', 'reasoning'],
    minTier: TIERS.POWER,
    recommendedContext: {
      [TIERS.POWER]: 16384,
      [TIERS.TITAN]: 32768,
    },
  },
  {
    idPattern: 'qwen2.5-coder-14b',
    label: 'Qwen 2.5 Coder 14B',
    roles: ['coder'],
    strengths: ['coding'],
    minTier: TIERS.GAMER,
    recommendedContext: {
      [TIERS.GAMER]: 4096,
      [TIERS.POWER]: 8192,
    },
  },
  {
    idPattern: 'deepseek-r1-0528-qwen3-8b',
    label: 'DeepSeek R1 Qwen3 8B',
    roles: ['reasoning', 'fast'],
    strengths: ['fast_inference', 'radio_chatter'],
    minTier: TIERS.GAMER,
    recommendedContext: {
      [TIERS.GAMER]: 4096,
      [TIERS.POWER]: 8192,
      [TIERS.TITAN]: 16384,
    },
  },
  {
    idPattern: 'mistral-7b-instruct*',
    label: 'Mistral 7B Instruct',
    roles: ['fast'],
    strengths: ['voice_coach', 'stability'],
    minTier: TIERS.GAMER,
    recommendedContext: {
      [TIERS.GAMER]: 4096,
      [TIERS.POWER]: 4096,
    },
  },
  {
    idPattern: 'tinyllama*',
    label: 'TinyLlama 1.1B',
    roles: ['fast'],
    strengths: ['minimal_latency'],
    minTier: TIERS.LIGHT,
    recommendedContext: {
      [TIERS.LIGHT]: 2048,
    },
  },
  {
    idPattern: 'seed-oss-36b*',
    label: 'Seed OSS 36B',
    roles: ['coder', 'reasoning'],
    strengths: ['deep_context', 'long_reasoning'],
    minTier: TIERS.POWER,
    recommendedContext: {
      [TIERS.POWER]: 16384,
      [TIERS.TITAN]: 65536,
    },
  }
];

/**
 * Match a loaded model ID against the registry
 */
function matchRegistryEntry(modelId) {
  if (!modelId) return null;
  const id = modelId.toLowerCase();
  
  return MODEL_REGISTRY.find(entry => {
    const pattern = entry.idPattern.toLowerCase();
    if (pattern === id) return true;
    if (pattern.endsWith('*')) {
      return id.startsWith(pattern.slice(0, -1));
    }
    return false;
  }) || null;
}

/**
 * Enrich a list of model objects with registry metadata
 */
function enrichModelList(models) {
  return models.map(model => {
    const entry = matchRegistryEntry(model.id);
    return {
      ...model,
      registry: entry || {
        label: model.id,
        roles: ['unknown'],
        strengths: [],
        minTier: TIERS.LIGHT,
        recommendedContext: { [TIERS.LIGHT]: 2048 }
      }
    };
  });
}

module.exports = {
  MODEL_REGISTRY,
  matchRegistryEntry,
  enrichModelList
};

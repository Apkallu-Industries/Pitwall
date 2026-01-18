// backend/services/PitCrewRouter.cjs
// Recommendation engine for the Pit Crew System
// Given hardware tier + available models → pick best configuration

const { getHardwareProfile } = require('./HardwareTier.cjs');
const { getAvailableLocalModels } = require('./ai-local-advisor.cjs');

/**
 * Score a model's suitability for a given hardware tier
 */
function scoreModelForTier(model, tier) {
  const entry = model.registry;
  if (!entry) return -Infinity;

  const tiers = ['Light', 'Gamer', 'Power', 'Titan'];
  const userTierIdx = tiers.indexOf(tier);
  const minTierIdx = tiers.indexOf(entry.minTier);

  // Hard gate: card tier is below model requirements
  if (userTierIdx < minTierIdx) return -Infinity;

  let score = 0;
  
  // Prefer orchestrator/reasoning for main advisor
  if (entry.roles.includes('orchestrator')) score += 10;
  if (entry.roles.includes('reasoning')) score += 5;
  if (entry.roles.includes('coder')) score += 3;
  
  // Complexity bonus: if user is Power/Titan, prefer larger models (deduced by minTier)
  if (userTierIdx >= 2 && minTierIdx >= 2) score += 5;

  return score;
}

/**
 * Get recommended configuration for the current system
 */
async function getRecommendedConfig() {
  try {
    const { tier } = await getHardwareProfile();
    const models = await getAvailableLocalModels();

    if (models.length === 0) {
      return {
        tier,
        recommended: null,
        reason: 'No local models detected in LM Studio.'
      };
    }

    let bestModel = null;
    let bestScore = -Infinity;

    for (const m of models) {
      const score = scoreModelForTier(m, tier);
      if (score > bestScore) {
        bestScore = score;
        bestModel = m;
      }
    }

    // Fallback if no specific registry match found: use first model
    if (!bestModel || bestScore === -Infinity) {
       bestModel = models[0];
    }

    const ctx = bestModel.registry?.recommendedContext?.[tier] || 4096;

    return {
      tier,
      recommended: {
        modelId: bestModel.id,
        label: bestModel.registry?.label || bestModel.id,
        contextLength: ctx,
        quantization: bestModel.registry?.recommendedQuantization || 'Q4_K_M'
      },
      explanation: `Selected ${bestModel.registry?.label || 'default model'} optimized for ${tier} hardware with ${ctx} context.`
    };
  } catch (error) {
    console.error('[PitCrewRouter] Recommendation failed:', error);
    return { tier: 'Light', recommended: null, error: error.message };
  }
}

module.exports = {
  getRecommendedConfig
};

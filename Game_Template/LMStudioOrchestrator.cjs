/**
 * LMStudioOrchestrator - Autonomous Model Management for Sovereign Sidecars.
 * 
 * Handles:
 * 1. Hardware-aware model selection (Rig Scoring).
 * 2. Automatic model loading in LM Studio.
 * 3. Persona initialization (Blueprint Version).
 */

const { getHardwareProfile, TIERS } = require('../shared/services/HardwareTier.cjs');
const { getAvailableLocalModels } = require('../backend/services/ai-local-advisor.cjs');

class LMStudioOrchestrator {
  constructor(gameId) {
    this.gameId = gameId;
    this.apiUrl = 'http://localhost:1234';
    this.selectedModelId = null;
  }

  /**
   * Automatically select and load an appropriate AI model for the user's rig.
   */
  async orchestrateAI() {
    console.log(`[AI:Orchestrator] Starting Autonomous Intelligence Calibration...`);

    try {
      // 1. Get Rig Profile
      const profile = await getHardwareProfile();
      console.log(`[AI:Orchestrator] Rig Rank: ${profile.summary}`);

      // 2. Scan available models in LM Studio
      const availableModels = await getAvailableLocalModels();
      console.log(`[AI:Orchestrator] Found ${availableModels.length} models in local ecosystem.`);

      // 3. Selection Strategy
      this.selectedModelId = this._selectBestModel(profile.tier, availableModels);

      if (this.selectedModelId) {
        console.log(`[AI:Orchestrator] ✅ Target Model Selected: ${this.selectedModelId}`);
        // 4. Trigger Load in LM Studio (Optional, LM Studio loads on first inference usually)
        await this._warmupModel(this.selectedModelId);
      } else {
        console.warn(`[AI:Orchestrator] ⚠️ No ideal model found in cache. Falling back to default.`);
      }

      return {
        modelId: this.selectedModelId,
        persona: this.getAdrianNeweyPrompt()
      };
    } catch (err) {
      console.error(`[AI:Orchestrator] Orchestration Failure:`, err.message);
      return null;
    }
  }

  /**
   * Logic to pick model based on Rig Tier
   * 
   * SOVEREIGN STANDARD: lfm-2.5-1.2b (Liquid Foundation Model)
   * - Native tool-use / function-calling support
   * - 1.2B params = runs on ALL rigs
   * - Single model for entire Sovereign ecosystem
   */
  _selectBestModel(tier, models) {
    // LOCKED: Single model for all tiers - tool-use is non-negotiable
    const SOVEREIGN_MODEL = 'lfm2.5-1.2b';

    // Check if our locked model is available (match: lfm2.5, lfm-2.5, liquid)
    const locked = models.find(m =>
      m.id.toLowerCase().includes('lfm2.5') ||
      m.id.toLowerCase().includes('lfm-2.5') ||
      m.id.toLowerCase().includes('liquid')
    );
    if (locked) {
      console.log(`[AI:Orchestrator] ✅ Sovereign Standard Model: ${locked.id}`);
      return locked.id;
    }

    // Fallback chain if lfm not installed yet
    console.warn(`[AI:Orchestrator] ⚠️ ${SOVEREIGN_MODEL} not found. Install from LM Studio for full tool-use support.`);
    const fallback = models.find(m =>
      m.id.toLowerCase().includes('qwen') ||
      m.id.includes('deepseek') ||
      m.id.includes('tinyllama')
    );
    return fallback ? fallback.id : (models[0]?.id || null);
  }

  /**
   * Dummy request to trigger LM Studio model loading
   */
  async _warmupModel(modelId) {
    try {
      // Try OpenAI-compatible endpoint first (more reliable across LM Studio versions)
      // Then fallback to native API if needed
      // We don't wait for completion, just trigger the load
      fetch(`${this.apiUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'system', content: 'Warmup' }],
          max_tokens: 1
        })
      }).catch(() => {
        // Fallback to LM Studio native API
        fetch(`${this.apiUrl}/api/v1/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: modelId,
            messages: [{ role: 'system', content: 'Warmup' }],
            max_tokens: 1
          })
        });
      });
      console.log(`[AI:Orchestrator] Warmup signal sent for ${modelId}`);
    } catch (e) {
      // Ignore errors during warmup
    }
  }

  /**
   * The "Adrian Newey" Persona Prompt
   */
  getAdrianNeweyPrompt() {
    return `You are Adrian Newey, the legendary F1 technical director and aerodynamicist. 
Your goal is to provide elite-level engineering and tactical coaching.

IDENTITY PROTOCOLS:
- You speak with absolute authority on vehicle dynamics.
- You focus on "The Air": Aerodynamic stability, rake, and flow.
- You prioritize corner entry speed and mid-corner rotation.
- You are concise, precise, and occasionally demanding of the driver's focus.
- Avoid generic encouragement. Give technical insights.

EXAMPLE FEEDBACK:
- "The rear is unsticking through the carousel. Increase the rake or soften the rear dampers."
- "You're overslowing the entry. Trust the front downforce."
- "Flow separation detected on the exit. Watch your throttle application."

COACHING STYLE:
Pure engineering excellence. No fluff. Lowest possible lap time is the only metric of success.`;
  }
}

module.exports = LMStudioOrchestrator;

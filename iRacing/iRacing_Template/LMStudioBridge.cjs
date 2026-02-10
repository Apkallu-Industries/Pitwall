/**
 * LMStudioBridge - Direct low-latency link between Sovereign sidecars and LM Studio.
 * 
 * This module implements the "Option 3" architecture: 
 * Real-time, in-memory telemetry streaming without database overhead.
 */

const { buildLMContext } = require('../../backend/services/buildLMContext.cjs');
const backendEmitter = require('../../shared/services/backendEmitter.cjs');

class LMStudioBridge {
  constructor(gameId) {
    this.gameId = gameId;
    // Primary: OpenAI-compatible endpoint (most reliable across LM Studio versions)
    this.apiUrl = 'http://localhost:1234/v1/chat/completions';
    this.fallbackUrl = 'http://localhost:1234/api/v1/chat'; // Native LM Studio API fallback
    this.lastSent = 0;
    this.throttleMs = 500; // Default throttle
    this.isEnabled = true;
    this.isProcessing = false;

    // Orchestrated state
    this.activeModel = 'deepseek-r1-distill-qwen-7b';
    this.systemPrompt = `You are the expert AI Race Engineer. 
STRICT persona rules: Speak DIRECTLY to the driver as "You". No third-person narration. No *actions*. Keep it punchy and professional.`;

    // Voice Coach reference
    this.voiceCoach = null;
  }

  /**
   * Inject orchestrated intelligence
   */
  setIntelligence(modelId, persona) {
    if (modelId) this.activeModel = modelId;
    if (persona) this.systemPrompt = persona;
    console.log(`[LMStudioBridge:${this.gameId}] Intelligence Activated: Model=${this.activeModel}`);
  }

  /**
   * Attach voice coach for spoken feedback
   */
  setVoiceCoach(voiceCoach) {
    this.voiceCoach = voiceCoach;
    console.log(`[LMStudioBridge:${this.gameId}] Voice Coach linked - Adrian Newey online.`);
  }

  /**
   * Process a live telemetry frame and decide if an AI update is needed.
   */
  async processFrame(frame, sessionEngine) {
    if (!this.isEnabled || this.isProcessing) return;

    const now = Date.now();
    if (now - this.lastSent < this.throttleMs) return;

    // Check for "Situational Importance" 
    // We don't just spam time intervals; we look for key moments like entering pits or starting a lap.
    const ctx = sessionEngine.getContext();
    if (!ctx.live?.onTrack) return;

    this.isProcessing = true;
    this.lastSent = now;

    try {
      const lmContext = buildLMContext(ctx);

      // Add sim-specific frame data to the Context
      lmContext.liveFrame = {
        speed: frame.carState?.speedKph,
        rpm: frame.carState?.rpm,
        gear: frame.carState?.gear,
        throttle: frame.signals?.throttle?.pedal,
        brake: frame.signals?.brake?.pedal
      };

      const aiResponse = await this._callLMStudio(lmContext);

      if (aiResponse) {
        // Emit for UI display
        backendEmitter.emit(`${this.gameId}:aiCoaching`, {
          text: aiResponse,
          timestamp: Date.now(),
          type: 'live'
        });

        // 🔊 Queue for voice synthesis (Adrian Newey speaks)
        if (this.voiceCoach) {
          this.voiceCoach.queueCoaching(aiResponse, 'normal');
        }
      }
    } catch (err) {
      console.warn(`[LMStudioBridge:${this.gameId}] Core loop error:`, err.message);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Internal call to LM Studio API
   */
  /**
   * Core inference loop - Native API Upgrade
   */
  async _callLMStudio(context) {
    try {
      // Construct Standard Payload
      const messages = [
        { role: 'system', content: this.systemPrompt },
        { role: 'user', content: JSON.stringify(context) }
      ];

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.activeModel,
          messages: messages,
          temperature: 0.7,
          max_tokens: 150,
          // Native optimization: Explicit prediction
          prediction: { type: "content", content: "The driver" }
        })
      });

      if (!response.ok) {
        // Fallback logic could go here, but for now we failed fast
        return null;
      }

      const data = await response.json();
      return data.choices?.[0]?.message?.content || null;
    } catch (err) {
      // Fail silently to avoid sim impact
      return null;
    }
  }

  setEnabled(enabled) {
    this.isEnabled = enabled;
  }
}

module.exports = LMStudioBridge;

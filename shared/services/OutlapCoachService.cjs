/**
 * OutlapCoachService - The Track Whisper's Out-Lap Guidance System
 * 
 * "Every session has an out-lap, and the out-lap has a purpose."
 * 
 * This service monitors the out-lap phase and delivers context-aware coaching:
 * - Practice: Warm tires, warm brakes, relearn track, rebuild rhythm
 * - Qualifying: Bring tires to peak temp without overheating
 * - Race: Stabilize temps, defend without fighting, prepare for race pace
 * 
 * Architecture:
 * - Listens for pit exit events from SessionEngine
 * - Monitors tire & brake temps via telemetry frames
 * - Uses LM Studio to generate dynamic, non-repetitive briefings
 * - Falls back to canned phrases if LLM unavailable
 * - Emits 'voice:speak' events for ElevenLabs TTS
 * - Hands off to corner coaching when temps are ready
 */

const backendEmitter = require('./backendEmitter.cjs');

// Hard mute for legacy coaching while Pit Chief is under development
const PIT_CHIEF_ONLY = process.env.PIT_CHIEF_ONLY === '1' || process.env.PIT_CHIEF_ONLY === 'true';

// Temperature thresholds (Celsius) - compound-agnostic defaults
const TEMP_THRESHOLDS = {
  tireCold: 60,      // Below this = definitely cold
  tireWarm: 75,      // Above this = starting to work
  tireOptimal: 85,   // Above this = in the window
  tireHot: 105,      // Above this = risk of blistering
  brakeCold: 200,    // Below this = cold brakes
  brakeWarm: 350,    // Above this = brakes working
  brakeHot: 650      // Above this = risk of fade
};

// LLM Prompt Templates for dynamic generation
const LLM_PROMPTS = {
  pitExit: `You are the Track Whisper, a calm and experienced racing engineer speaking directly to a driver who just exited the pit lane.

CONTEXT:
- Driver name: {driverName}
- Session type: {sessionType}
- Track: {trackName}
- Tire temperatures: LF {tireLF}°C, RF {tireRF}°C, LR {tireLR}°C, RR {tireRR}°C
- Brake temperatures: LF {brakeLF}°C, RF {brakeRF}°C, LR {brakeLR}°C, RR {brakeRR}°C
- Weather: {weather}
- Stint lap: {stintLap}

TASK: Generate a short, natural out-lap briefing (1-2 sentences max).

GUIDELINES:
- Tone: Calm, confident, professional track-day instructor
- Focus on what the driver needs to know RIGHT NOW
- For practice: emphasize building rhythm and warming tires gently
- For qualifying: emphasize controlled heat buildup, don't spike temps
- For race: emphasize defending position while bringing tires in
- Be specific to the data when relevant (e.g., if tires are very cold, mention it)
- NEVER repeat the exact same phrase twice
- Keep it conversational, not robotic

Generate ONLY the briefing text, nothing else:`,

  midLap: `You are the Track Whisper checking in with a driver mid-way through their out-lap.

CONTEXT:
- Driver name: {driverName}
- Session type: {sessionType}
- Current tire temps: LF {tireLF}°C, RF {tireRF}°C, LR {tireLR}°C, RR {tireRR}°C
- Target temp: {targetTemp}°C
- Progress: Tires are {tempStatus}

TASK: Generate a brief mid-lap encouragement (1 sentence max).

GUIDELINES:
- Keep it short and supportive
- Reference the temperature progress if relevant
- Maintain the calm, professional tone
- NEVER repeat previous phrasing

Generate ONLY the briefing text, nothing else:`,

  ready: `You are the Track Whisper telling a driver their tires are now ready for a push lap.

CONTEXT:
- Driver name: {driverName}
- Session type: {sessionType}
- Current tire temps: LF {tireLF}°C, RF {tireRF}°C, LR {tireLR}°C, RR {tireRR}°C
- Tire status: In the optimal window

TASK: Generate a brief "you're ready" message (1 sentence max).

GUIDELINES:
- Be encouraging but not over-the-top
- For qualifying: convey the importance of this moment
- For practice: keep it relaxed
- For race: acknowledge the competitive context
- NEVER repeat previous phrasing

Generate ONLY the briefing text, nothing else:`
};

// Fallback messages when LLM is unavailable
const FALLBACK_MESSAGES = {
  practice: {
    pitExit: [
      "Alright, let's not forget to bring these tires up to temp. Take it easy on the out-lap.",
      "Out we go. Warm the tires and brakes gently. Feel the grip come in.",
      "Fresh rubber. Let's build some heat before we push."
    ],
    midLap: [
      "Good, keep building that temperature. Feel the grip increasing.",
      "Tires are coming up. Stay smooth through the corners."
    ],
    ready: [
      "Tires are in the window. Remember what we discussed. Do your best.",
      "Temperature's good. You're ready when you are.",
      "Grip is there. Time to put in a proper lap."
    ]
  },
  quali: {
    pitExit: [
      "Qualifying lap coming up. Warm them, don't cook them. Build energy evenly.",
      "This lap sets the tone. Bring the tires in gradually.",
      "Out lap for quali. Controlled heat, no scrubbing."
    ],
    midLap: [
      "Good progression. Keep the heat building evenly across all four.",
      "Looking good. Save the big inputs for the push lap."
    ],
    ready: [
      "Tires are peaked. This is your moment. Send it.",
      "In the window. Full commitment on the next one.",
      "You're ready. Everything you've got."
    ]
  },
  race: {
    pitExit: [
      "Keep it calm. Bring the tires in before you push. Don't let anyone through easily, but don't fight yet.",
      "Cold rubber after the stop. Protect your position but protect those tires more.",
      "Pit exit. New tires need heat. Defend smart, not hard."
    ],
    midLap: [
      "Tires coming up. Hold your line, let the grip build.",
      "Almost there. Keep defending without locking up."
    ],
    ready: [
      "Tires are ready. Now you can push if you need to.",
      "Grip is in. Race mode enabled.",
      "Good to go. Make your moves count."
    ]
  }
};

class OutlapCoachService {
  constructor() {
    this.isActive = false;
    this.currentSessionType = 'practice';
    this.pitExitHandled = false;
    this.midLapPromptSent = false;
    this.readyPromptSent = false;
    this.lastTireTemps = { LF: 0, RF: 0, LR: 0, RR: 0 };
    this.lastBrakeTemps = { LF: 0, RF: 0, LR: 0, RR: 0 };
    this.outllapStartTime = null;
    this.driverName = 'Driver';
    this.trackName = 'Unknown Track';
    this.weather = 'Clear';
    this.stintLap = 1;
    
    // LLM Configuration
    this.llmEnabled = true;
    this.llmBaseUrl = 'http://localhost:1234';
    this.llmModel = null; // Will use default model
    this.llmTimeout = 5000; // 5 second timeout for LLM calls
    
    // Master Voice Toggle (default silent when PIT_CHIEF_ONLY is enabled)
    this.voiceEnabled = PIT_CHIEF_ONLY ? false : true;

    // 🎙️ PIT CHIEF OVERRIDE
    // When Pit Chief (The Organ Grinder) is active, OutlapCoach stays silent
    // Pit Chief handles pit exit with conditional logic (only speaks if relevant)
    // Default to TRUE - Pit Chief is the master system. OutlapCoach only speaks
    // when Pit Chief is explicitly disabled.
    this.pitChiefActive = true;
    
    // Track recent phrases to avoid repetition even in fallback mode
    this.recentPhrases = [];
    this.maxRecentPhrases = 10;
    
    this._setupListeners();
    console.log('[OutlapCoach] 🏎️ Track Whisper Out-Lap System initialized (LLM-enhanced)');
  }
  
  /**
   * Enable/disable Pit Chief override
   * When Pit Chief is active, OutlapCoach yields all pit exit messaging
   */
  setPitChiefOverride(active) {
    this.pitChiefActive = active;
    console.log(`[OutlapCoach] Pit Chief override: ${active ? 'ACTIVE (OutlapCoach silent)' : 'INACTIVE (OutlapCoach speaking)'}`);
  }

  _setupListeners() {
    if (PIT_CHIEF_ONLY) {
      console.log('[OutlapCoach] PIT_CHIEF_ONLY enabled - skipping legacy outlap coaching listeners');
      return;
    }

    // Listen for coaching toggles
    backendEmitter.on('coaching:update_state', (data) => {
      this.voiceEnabled = !!data.enabled;
      console.log(`[OutlapCoach] State updated: ${this.voiceEnabled ? 'ENABLED' : 'DISABLED'}`);
    });

    backendEmitter.on('coaching:update_pitchief', (data) => {
      this.setPitChiefOverride(!!data.enabled);
    });

    // Listen for pit exit from SessionEngine
    backendEmitter.on('observer:link-established', (data) => {
      this._onPitExit(data);
    });

    // Listen for pit entry (reset state)
    backendEmitter.on('observer:link-severed', () => {
      this._onPitEntry();
    });

    // Listen for lap completion (reset for next outlap)
    backendEmitter.on('telemetry:lapComplete', () => {
      this._onLapComplete();
    });

    // Listen for session type changes
    backendEmitter.on('session:info_update', (info) => {
      if (info.sessionType) {
        this.currentSessionType = this._normalizeSessionType(info.sessionType);
      }
    });
  }

  /**
   * Configure LLM settings
   */
  configureLLM(config = {}) {
    if (config.apiUrl) {
      // Strip any trailing path to get clean base URL
      this.llmBaseUrl = config.apiUrl.replace(/\/(api\/)?v1.*$/, '').replace(/\/$/, '');
    }
    if (config.model) this.llmModel = config.model;
    if (typeof config.enabled === 'boolean') this.llmEnabled = config.enabled;
    if (config.timeout) this.llmTimeout = config.timeout;
    console.log(`[OutlapCoach] LLM configured: ${this.llmEnabled ? 'enabled' : 'disabled'} @ ${this.llmBaseUrl}`);
  }

  /**
   * Called on every telemetry frame during an active outlap
   */
  processFrame(frame, ctx) {
    // 🎙️ PIT CHIEF OVERRIDE: If Pit Chief is active, stay silent
    // Pit Chief handles all coaching without waiting for tyre temps
    if (this.pitChiefActive) return;
    
    // Check Master Voice Toggle
    if (!this.isActive || !this.voiceEnabled) return;

    // Extract tire temps
    this.lastTireTemps = this._extractTireTemps(frame);
    this.lastBrakeTemps = this._extractBrakeTemps(frame);

    // Update driver name from context
    if (ctx?.driver?.preferredName) {
      this.driverName = ctx.driver.preferredName;
    } else if (ctx?.driver?.name) {
      this.driverName = ctx.driver.name.split(' ')[0]; // First name only
    }

    // Update session type from context
    if (ctx?.session?.sessionType) {
      this.currentSessionType = this._normalizeSessionType(ctx.session.sessionType);
    }
    
    // Update track and weather from context
    if (ctx?.session?.trackName) {
      this.trackName = ctx.session.trackName;
    }
    
    if (ctx?.session?.weather?.trackTemp) {
      this.weather = `Track ${ctx.session.weather.trackTemp}°C, Air ${ctx.session.weather.airTemp || 'N/A'}°C`;
    }
    
    if (ctx?.stint?.stintLaps) {
      this.stintLap = ctx.stint.stintLaps;
    }

    // Ready prompt when temps reach optimal
    if (!this.readyPromptSent) {
      const avgTireTemp = this._getAverageTireTemp();
      if (avgTireTemp >= TEMP_THRESHOLDS.tireOptimal) {
        this._deliverReadyPrompt();
      }
    }
  }

  /**
   * Handle pit exit - start of outlap coaching
   */
  _onPitExit(data) {
    // 🎙️ PIT CHIEF OVERRIDE: If Pit Chief is active, stay silent
    // Pit Chief handles pit exit with conditional logic
    if (this.pitChiefActive) {
      console.log(`[OutlapCoach] 🤫 Pit exit - Pit Chief handling (OutlapCoach silent)`);
      return;
    }

    // Check Master Voice Toggle
    if (!this.voiceEnabled) {
      console.log('[OutlapCoach] 🔇 Pit exit detected but Voice Coaching is DISABLED');
      return;
    }
    
    this.isActive = true;
    this.pitExitHandled = false;
    this.midLapPromptSent = false;
    this.readyPromptSent = false;
    this.outllapStartTime = Date.now();

    // Small delay to let driver settle after pit release
    setTimeout(() => {
      if (this.isActive && !this.pitExitHandled && !this.pitChiefActive) {
        this._deliverPitExitPrompt();
        this.pitExitHandled = true;
      }
    }, 2000); // 2 second delay after pit exit

    console.log(`[OutlapCoach] 🚦 Out-lap coaching activated (${this.currentSessionType})`);
  }

  /**
   * Handle pit entry - end coaching
   */
  _onPitEntry() {
    this.isActive = false;
    this.pitExitHandled = false;
    this.midLapPromptSent = false;
    this.readyPromptSent = false;
    console.log('[OutlapCoach] 🔌 Out-lap coaching deactivated (pit entry)');
  }

  /**
   * Handle lap completion - end outlap phase
   */
  _onLapComplete() {
    if (this.isActive) {
      this.isActive = false;
      console.log('[OutlapCoach] 🏁 Out-lap completed - handing off to corner coaching');
    }
  }

  /**
   * Deliver the pit exit coaching message
   */
  async _deliverPitExitPrompt() {
    // 🎙️ PIT CHIEF OVERRIDE
    if (this.pitChiefActive) return;
    
    const context = this._buildContext();
    const message = await this._generateMessage('pitExit', context);
    
    this._speak(message, 'pitExit');
    console.log(`[OutlapCoach] 🗣️ Pit exit prompt (${this.currentSessionType}): "${message}"`);
  }

  /**
   * Deliver mid-lap encouragement
   */
  async _deliverMidLapPrompt() {
    // 🎙️ PIT CHIEF OVERRIDE
    if (this.pitChiefActive) return;
    
    const context = this._buildContext();
    context.tempStatus = this._describeTempStatus();
    context.targetTemp = TEMP_THRESHOLDS.tireOptimal;
    
    const message = await this._generateMessage('midLap', context);
    
    this._speak(message, 'midLap');
    this.midLapPromptSent = true;
    console.log(`[OutlapCoach] 🗣️ Mid-lap prompt: "${message}"`);
  }

  /**
   * Deliver the "you're ready" prompt when temps are in window
   */
  async _deliverReadyPrompt() {
    // 🎙️ PIT CHIEF OVERRIDE
    if (this.pitChiefActive) return;
    
    const context = this._buildContext();
    const message = await this._generateMessage('ready', context);
    
    this._speak(message, 'ready');
    this.readyPromptSent = true;
    this.isActive = false; // Hand off to regular coaching
    
    console.log(`[OutlapCoach] 🗣️ Ready prompt: "${message}" | Temps: ${this._getAverageTireTemp().toFixed(1)}°C`);
    
    // Emit event for other systems to know outlap is complete
    backendEmitter.emit('outlap:complete', {
      sessionType: this.currentSessionType,
      tireTemps: this.lastTireTemps,
      duration: Date.now() - this.outllapStartTime
    });
  }

  /**
   * Build context object for LLM prompt
   */
  _buildContext() {
    return {
      driverName: this.driverName,
      sessionType: this.currentSessionType,
      trackName: this.trackName,
      tireLF: Math.round(this.lastTireTemps.LF),
      tireRF: Math.round(this.lastTireTemps.RF),
      tireLR: Math.round(this.lastTireTemps.LR),
      tireRR: Math.round(this.lastTireTemps.RR),
      brakeLF: Math.round(this.lastBrakeTemps.LF),
      brakeRF: Math.round(this.lastBrakeTemps.RF),
      brakeLR: Math.round(this.lastBrakeTemps.LR),
      brakeRR: Math.round(this.lastBrakeTemps.RR),
      weather: this.weather,
      stintLap: this.stintLap
    };
  }

  /**
   * Generate message using LLM or fallback to canned phrases
   */
  async _generateMessage(phase, context) {
    // Try LLM first if enabled
    if (this.llmEnabled) {
      try {
        const llmMessage = await this._callLLM(phase, context);
        if (llmMessage && llmMessage.length > 5) {
          this._trackPhrase(llmMessage);
          return llmMessage;
        }
      } catch (err) {
        console.warn(`[OutlapCoach] LLM unavailable, using fallback: ${err.message}`);
      }
    }

    // Fallback to canned phrases
    return this._getFallbackMessage(phase);
  }

  /**
   * Call LM Studio API to generate dynamic message
   */
  async _callLLM(phase, context) {
    const promptTemplate = LLM_PROMPTS[phase];
    if (!promptTemplate) {
      throw new Error(`No prompt template for phase: ${phase}`);
    }

    // Fill in the template with context
    let prompt = promptTemplate;
    for (const [key, value] of Object.entries(context)) {
      prompt = prompt.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    }

    // Add instruction to avoid recent phrases
    if (this.recentPhrases.length > 0) {
      prompt += `\n\nAVOID these recent phrases:\n${this.recentPhrases.slice(-5).map(p => `- "${p}"`).join('\n')}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.llmTimeout);

    // Try LM Studio native API first, then OpenAI-compatible fallback
    const endpoints = [
      `${this.llmBaseUrl}/api/v1/chat`,
      `${this.llmBaseUrl}/v1/chat/completions`
    ];

    let response;
    let lastError;

    for (const endpoint of endpoints) {
      try {
        response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: this.llmModel,
            messages: [
              { role: 'user', content: prompt }
            ],
            max_tokens: 250,
            temperature: 0.7,
            stream: false
          })
        });
        if (response.ok) break;
      } catch (e) {
        lastError = e;
      }
    }

    clearTimeout(timeoutId);

    if (!response || !response.ok) {
      throw lastError || new Error(`LLM API error: ${response?.status || 'no response'}`);
    }

    const data = await response.json();
    const message = data.choices?.[0]?.message?.content?.trim();

    if (!message) {
      throw new Error('Empty response from LLM');
    }

    // Clean up any quotes or extra formatting
    return message.replace(/^["']|["']$/g, '').trim();
  }

  /**
   * Get fallback message from canned phrases
   */
  _getFallbackMessage(phase) {
    const messages = FALLBACK_MESSAGES[this.currentSessionType]?.[phase] || 
                     FALLBACK_MESSAGES.practice[phase];
    
    // Try to pick one we haven't used recently
    const available = messages.filter(m => !this.recentPhrases.includes(m));
    const pool = available.length > 0 ? available : messages;
    
    const message = this._randomChoice(pool);
    this._trackPhrase(message);
    return message;
  }

  /**
   * Track recent phrases to avoid repetition
   */
  _trackPhrase(phrase) {
    this.recentPhrases.push(phrase);
    if (this.recentPhrases.length > this.maxRecentPhrases) {
      this.recentPhrases.shift();
    }
  }

  /**
   * Describe current tire temperature status
   */
  _describeTempStatus() {
    const avg = this._getAverageTireTemp();
    if (avg < TEMP_THRESHOLDS.tireCold) return 'very cold';
    if (avg < TEMP_THRESHOLDS.tireWarm) return 'warming up';
    if (avg < TEMP_THRESHOLDS.tireOptimal) return 'almost there';
    return 'in the window';
  }

  /**
   * Emit voice event for TTS
   */
  _speak(text, phase) {
    backendEmitter.emit('voice:speak', {
      text,
      priority: phase === 'pitExit' ? 'high' : 'normal',
      source: 'outlap-coach',
      phase,
      sessionType: this.currentSessionType
    });
  }

  /**
   * Extract tire temps from frame
   */
  _extractTireTemps(frame) {
    // Try Sovereign structure
    if (frame?.tires?.LF?.tempSurface) {
      return {
        LF: frame.tires.LF.tempSurface,
        RF: frame.tires.RF.tempSurface,
        LR: frame.tires.LR.tempSurface,
        RR: frame.tires.RR.tempSurface
      };
    }
    // Legacy/Direct N-API
    if (frame?.LFtempCL) {
      return {
        LF: frame.LFtempCL,
        RF: frame.RFtempCL,
        LR: frame.LRtempCL,
        RR: frame.RRtempCL
      };
    }
    // Try raw telemetry
    if (frame?.raw) {
      return {
        LF: frame.raw.LFtempCL || frame.raw.LFtempM || 0,
        RF: frame.raw.RFtempCL || frame.raw.RFtempM || 0,
        LR: frame.raw.LRtempCL || frame.raw.LRtempM || 0,
        RR: frame.raw.RRtempCL || frame.raw.RRtempM || 0
      };
    }
    return this.lastTireTemps;
  }

  /**
   * Extract brake temps from frame
   */
  _extractBrakeTemps(frame) {
    // Try Sovereign structure
    if (frame?.brakes?.LF?.temp) {
      return {
        LF: frame.brakes.LF.temp,
        RF: frame.brakes.RF.temp,
        LR: frame.brakes.LR.temp,
        RR: frame.brakes.RR.temp
      };
    }
    // Try raw telemetry - iRacing uses BrakeTempFL etc
    if (frame?.raw) {
      return {
        LF: frame.raw.BrakeTempFL || frame.raw.LFbrakeTemp || 0,
        RF: frame.raw.BrakeTempFR || frame.raw.RFbrakeTemp || 0,
        LR: frame.raw.BrakeTempRL || frame.raw.LRbrakeTemp || 0,
        RR: frame.raw.BrakeTempRR || frame.raw.RRbrakeTemp || 0
      };
    }
    return this.lastBrakeTemps;
  }

  /**
   * Get average tire temperature
   */
  _getAverageTireTemp() {
    const temps = this.lastTireTemps;
    return (temps.LF + temps.RF + temps.LR + temps.RR) / 4;
  }

  /**
   * Get average brake temperature
   */
  _getAverageBrakeTemp() {
    const temps = this.lastBrakeTemps;
    return (temps.LF + temps.RF + temps.LR + temps.RR) / 4;
  }

  /**
   * Normalize session type string
   */
  _normalizeSessionType(type) {
    if (!type) return 'practice';
    const lower = type.toLowerCase();
    if (lower.includes('qual')) return 'quali';
    if (lower.includes('race')) return 'race';
    if (lower.includes('warm')) return 'practice';
    if (lower.includes('test')) return 'practice';
    return 'practice';
  }

  /**
   * Random choice from array
   */
  _randomChoice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /**
   * Get current coaching state (for diagnostics)
   */
  getState() {
    return {
      isActive: this.isActive,
      sessionType: this.currentSessionType,
      trackName: this.trackName,
      driverName: this.driverName,
      tireTemps: this.lastTireTemps,
      brakeTemps: this.lastBrakeTemps,
      avgTireTemp: this._getAverageTireTemp(),
      avgBrakeTemp: this._getAverageBrakeTemp(),
      tempStatus: this._describeTempStatus(),
      prompts: {
        pitExit: this.pitExitHandled,
        midLap: this.midLapPromptSent,
        ready: this.readyPromptSent
      },
      llm: {
        enabled: this.llmEnabled,
        baseUrl: this.llmBaseUrl,
        model: this.llmModel
      },
      recentPhrases: this.recentPhrases.slice(-5)
    };
  }

  /**
   * Manually set temperature thresholds (for tuning)
   */
  setThresholds(thresholds) {
    Object.assign(TEMP_THRESHOLDS, thresholds);
    console.log('[OutlapCoach] Temperature thresholds updated:', TEMP_THRESHOLDS);
  }

  /**
   * Clear recent phrases (for testing)
   */
  clearRecentPhrases() {
    this.recentPhrases = [];
    console.log('[OutlapCoach] Recent phrases cleared');
  }
}

// Singleton
module.exports = new OutlapCoachService();

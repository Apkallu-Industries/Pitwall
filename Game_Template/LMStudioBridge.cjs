/**
 * LMStudioBridge - Direct low-latency link between Sovereign sidecars and LM Studio.
 * 
 * This module implements the "Option 3" architecture: 
 * Real-time, in-memory telemetry streaming without database overhead.
 * 
 * LIVE ALERT SYSTEM: Detects anomalies and triggers instant voice coaching.
 * 
 * PIT CHIEF: The Organ Grinder - intelligent race engineer in your ear.
 */

const { buildLMContext } = require('../backend/services/buildLMContext.cjs');
const backendEmitter = require('../shared/services/backendEmitter.cjs');
const PitChiefAgent = require('../backend/services/PitChiefAgent.cjs');

// Anomaly thresholds - when these are exceeded, voice alert triggers
const ALERT_THRESHOLDS = {
  tyreTempHigh: 105,      // °C - Overheating
  tyreTempLow: 70,        // °C - Cold tyres, no grip
  tyreTempDelta: 15,      // °C - L/R imbalance
  fuelCritical: 3,        // Laps remaining
  rpmOverrev: 0.98,       // % of max RPM
  brakeTempHigh: 800,     // °C - Brake fade incoming
  deltaThreshold: 1.5,    // Seconds lost = something's wrong
};

// 🏁 PIT WALL THRESHOLDS - Race intelligence triggers
const PITWALL_THRESHOLDS = {
  gapCloseRate: 0.3,      // Closing >0.3s/lap = call it out
  attackZone: 1.5,        // Within 1.5s = potential pass
  drsRange: 1.0,          // Within DRS range
  underAttack: 0.8,       // Car behind within 0.8s and closing
  comfortableGap: 5.0,    // >5s gap = safe
};

class LMStudioBridge {
  constructor(gameId) {
    this.gameId = gameId;
    this.apiUrl = 'http://localhost:1234/v1/chat/completions';
    this.lastSent = 0;
    this.throttleMs = 500; // Default throttle
    this.isEnabled = true;
    this.isProcessing = false;

    // Alert cooldowns (don't spam the same alert)
    this.alertCooldowns = {};
    this.alertCooldownMs = 30000; // 30 seconds between same alert type

    // Pit wall state tracking
    this.lastGapAhead = null;
    this.lastGapBehind = null;
    this.gapHistory = { ahead: [], behind: [] }; // Track delta trends

    // Orchestrated state
    this.activeModel = 'lfm2.5-1.2b-instruct';
    this.systemPrompt = `You are Adrian Newey on the pit wall radio.
STRICT rules: Speak DIRECTLY to driver as "You". Under 25 words. No fluff. 
Give position updates, gap info, and race strategy like a REAL pit wall.`;

    // Voice Coach reference
    this.voiceCoach = null;
    
    // 🎙️ PIT CHIEF - The Organ Grinder
    this.pitChief = new PitChiefAgent(gameId);
    this.pitChiefEnabled = true; // Master switch for new system
    console.log(`[LMStudioBridge:${this.gameId}] 🎙️ Pit Chief Agent initialized`);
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
    // Also link to Pit Chief
    this.pitChief.setVoiceCoach(voiceCoach);
    console.log(`[LMStudioBridge:${this.gameId}] Voice Coach linked - Adrian Newey online.`);
  }
  
  /**
   * Enable/disable the Pit Chief (The Organ Grinder)
   */
  setPitChiefEnabled(enabled) {
    this.pitChiefEnabled = enabled;
    if (enabled) {
      this.pitChief.enable();
    } else {
      this.pitChief.disable();
    }
    
    // Sync with OutlapCoach - when Pit Chief is active, OutlapCoach stays silent
    try {
      const outlapCoach = require('../shared/services/OutlapCoachService.cjs');
      outlapCoach.setPitChiefOverride(enabled);
    } catch (err) {
      console.warn(`[LMStudioBridge] Could not sync OutlapCoach override: ${err.message}`);
    }
    
    console.log(`[LMStudioBridge:${this.gameId}] Pit Chief ${enabled ? 'ENABLED' : 'DISABLED'}`);
  }
  
  /**
   * Enable/disable voice output from Pit Chief
   */
  setPitChiefVoiceEnabled(enabled) {
    this.pitChief.setVoiceEnabled(enabled);
  }
  
  /**
   * Feed driver voice transcription to Pit Chief for emotional detection
   */
  onDriverVoice(transcription) {
    if (this.pitChiefEnabled) {
      this.pitChief.onDriverVoice(transcription);
    }
  }
  
  /**
   * Get Pit Chief status
   */
  getPitChiefStatus() {
    return this.pitChief.getStatus();
  }

  /**
   * Set coaching mode on Pit Chief
   * When ON: corner-by-corner technique coaching active
   * When OFF: technique coaching muted, strategy/gaps/tyres only
   */
  setCoachingMode(enabled) {
    this.pitChief.setCoachingMode(enabled);
  }

  /**
   * 🚨 LIVE ANOMALY DETECTION - Triggers instant voice alerts
   */
  detectAnomalies(frame, ctx) {
    const anomalies = [];
    const now = Date.now();

    // Helper to check cooldown
    const canAlert = (type) => {
      if (!this.alertCooldowns[type] || now - this.alertCooldowns[type] > this.alertCooldownMs) {
        this.alertCooldowns[type] = now;
        return true;
      }
      return false;
    };

    // 1. Tyre Temperature Checks
    const tyres = frame.tyreTemps || ctx.live?.tyreTemps;
    if (tyres) {
      const temps = [tyres.FL, tyres.FR, tyres.RL, tyres.RR].filter(t => t > 0);
      const maxTemp = Math.max(...temps);
      const minTemp = Math.min(...temps);
      
      if (maxTemp > ALERT_THRESHOLDS.tyreTempHigh && canAlert('tyre_hot')) {
        anomalies.push({ type: 'TYRE_OVERHEAT', severity: 'high', value: maxTemp });
      }
      if (minTemp < ALERT_THRESHOLDS.tyreTempLow && canAlert('tyre_cold')) {
        anomalies.push({ type: 'TYRE_COLD', severity: 'medium', value: minTemp });
      }
      
      // L/R imbalance
      const leftAvg = ((tyres.FL || 0) + (tyres.RL || 0)) / 2;
      const rightAvg = ((tyres.FR || 0) + (tyres.RR || 0)) / 2;
      if (Math.abs(leftAvg - rightAvg) > ALERT_THRESHOLDS.tyreTempDelta && canAlert('tyre_imbalance')) {
        anomalies.push({ type: 'TYRE_IMBALANCE', severity: 'medium', value: Math.abs(leftAvg - rightAvg).toFixed(1) });
      }
    }

    // 2. Fuel Critical
    const fuelLaps = frame.fuelLapsRemaining || ctx.fuel?.lapsRemaining;
    if (fuelLaps && fuelLaps < ALERT_THRESHOLDS.fuelCritical && fuelLaps > 0 && canAlert('fuel')) {
      anomalies.push({ type: 'FUEL_CRITICAL', severity: 'urgent', value: fuelLaps.toFixed(1) });
    }

    // 3. Overrev Detection
    const rpm = frame.carState?.rpm || ctx.live?.rpm;
    const maxRpm = frame.carState?.maxRpm || ctx.car?.maxRpm || 9000;
    if (rpm && maxRpm && (rpm / maxRpm) > ALERT_THRESHOLDS.rpmOverrev && canAlert('overrev')) {
      anomalies.push({ type: 'OVERREV', severity: 'high', value: rpm });
    }

    // 4. Brake Temperature
    const brakeTemps = frame.brakeTemps || ctx.live?.brakeTemps;
    if (brakeTemps) {
      const maxBrake = Math.max(brakeTemps.FL || 0, brakeTemps.FR || 0, brakeTemps.RL || 0, brakeTemps.RR || 0);
      if (maxBrake > ALERT_THRESHOLDS.brakeTempHigh && canAlert('brake_fade')) {
        anomalies.push({ type: 'BRAKE_FADE', severity: 'high', value: maxBrake });
      }
    }

    // 5. Big Delta (losing significant time)
    const delta = frame.delta || ctx.lap?.currentDelta;
    if (delta && delta > ALERT_THRESHOLDS.deltaThreshold && canAlert('big_delta')) {
      anomalies.push({ type: 'TIME_LOSS', severity: 'medium', value: `+${delta.toFixed(1)}s` });
    }

    return anomalies;
  }

  /**
   * 🏁 PIT WALL INTELLIGENCE - Detect race situations that need callouts
   */
  detectPitWallSituations(frame, ctx) {
    const situations = [];
    const now = Date.now();

    const canAlert = (type) => {
      if (!this.alertCooldowns[type] || now - this.alertCooldowns[type] > this.alertCooldownMs) {
        this.alertCooldowns[type] = now;
        return true;
      }
      return false;
    };

    // Get position/gap data
    const gapAhead = frame.gapAhead || ctx.race?.gapAhead || ctx.live?.gapAhead;
    const gapBehind = frame.gapBehind || ctx.race?.gapBehind || ctx.live?.gapBehind;
    const position = frame.position || ctx.race?.position || ctx.live?.position;

    // Track gap trends (calculate delta per lap)
    if (gapAhead !== null && gapAhead !== undefined) {
      this.gapHistory.ahead.push({ gap: gapAhead, time: now });
      if (this.gapHistory.ahead.length > 10) this.gapHistory.ahead.shift();
    }
    if (gapBehind !== null && gapBehind !== undefined) {
      this.gapHistory.behind.push({ gap: gapBehind, time: now });
      if (this.gapHistory.behind.length > 10) this.gapHistory.behind.shift();
    }

    // Calculate gap deltas (how fast are we closing/losing?)
    const deltaAhead = this._calculateGapDelta(this.gapHistory.ahead);
    const deltaBehind = this._calculateGapDelta(this.gapHistory.behind);

    // 1. CLOSING ON CAR AHEAD
    if (gapAhead && gapAhead < PITWALL_THRESHOLDS.attackZone && deltaAhead < -PITWALL_THRESHOLDS.gapCloseRate) {
      const lapsToPass = Math.ceil(gapAhead / Math.abs(deltaAhead));
      if (canAlert('closing_ahead')) {
        situations.push({
          type: 'CLOSING_ON_CAR_AHEAD',
          severity: 'high',
          gap: gapAhead.toFixed(2),
          delta: deltaAhead.toFixed(2),
          lapsToPass,
          message: `Closing ${Math.abs(deltaAhead).toFixed(1)}s/lap on P${position - 1}. Pass in ~${lapsToPass} laps.`
        });
      }
    }

    // 2. IN DRS/ATTACK RANGE
    if (gapAhead && gapAhead < PITWALL_THRESHOLDS.drsRange && canAlert('drs_range')) {
      situations.push({
        type: 'DRS_RANGE',
        severity: 'high',
        gap: gapAhead.toFixed(2),
        message: `Within DRS range! Gap ${gapAhead.toFixed(2)}s. Push now!`
      });
    }

    // 3. CAR BEHIND CLOSING
    if (gapBehind && gapBehind < PITWALL_THRESHOLDS.underAttack && deltaBehind < -PITWALL_THRESHOLDS.gapCloseRate) {
      const lapsUntilAttack = Math.ceil(gapBehind / Math.abs(deltaBehind));
      if (canAlert('under_attack')) {
        situations.push({
          type: 'UNDER_ATTACK',
          severity: 'urgent',
          gap: gapBehind.toFixed(2),
          delta: deltaBehind.toFixed(2),
          lapsUntilAttack,
          message: `P${position + 1} closing ${Math.abs(deltaBehind).toFixed(1)}s/lap! Defend in ~${lapsUntilAttack} laps.`
        });
      }
    }

    // 4. BUILDING COMFORTABLE GAP
    if (gapBehind && this.lastGapBehind && gapBehind > this.lastGapBehind + 1.0 && canAlert('gap_built')) {
      situations.push({
        type: 'GAP_BUILT',
        severity: 'low',
        gap: gapBehind.toFixed(2),
        message: `Good pace. Gap to P${position + 1} now ${gapBehind.toFixed(1)}s.`
      });
    }

    // Update last known gaps
    this.lastGapAhead = gapAhead;
    this.lastGapBehind = gapBehind;

    return situations;
  }

  /**
   * Calculate gap delta (rate of change) from history
   */
  _calculateGapDelta(history) {
    if (history.length < 2) return 0;
    const recent = history[history.length - 1];
    const older = history[history.length - 2];
    return recent.gap - older.gap; // Negative = closing
  }

  /**
   * Process a live telemetry frame and decide if an AI update is needed.
   */
  async processFrame(frame, sessionEngine) {
    if (!this.isEnabled || this.isProcessing) return;

    const ctx = sessionEngine.getContext();
    if (!ctx.live?.onTrack) return;

    // 🎙️ PIT CHIEF UPDATE - Feed telemetry to the Organ Grinder
    // This is the primary intelligence system now - event-driven, not spam
    if (this.pitChiefEnabled) {
      this.pitChief.update(frame, ctx);
    }

    // 🚨 Check for ANOMALIES (car issues - urgent)
    // NOTE: Pit Chief handles most of this now, but keep for legacy/fallback
    const anomalies = this.detectAnomalies(frame, ctx);
    
    if (anomalies.length > 0) {
      const urgent = anomalies.find(a => a.severity === 'urgent');
      if (urgent || anomalies.some(a => a.severity === 'high')) {
        // Only trigger legacy alerts if Pit Chief is disabled
        if (!this.pitChiefEnabled) {
          await this._triggerAlert(anomalies, ctx);
        }
        return; // Alert takes priority
      }
    }

    // 🏁 Check for PIT WALL situations (race intelligence)
    const pitWallSituations = this.detectPitWallSituations(frame, ctx);
    
    if (pitWallSituations.length > 0) {
      const urgent = pitWallSituations.find(s => s.severity === 'urgent');
      const high = pitWallSituations.find(s => s.severity === 'high');
      if (urgent || high) {
        await this._triggerPitWallCall(pitWallSituations, ctx);
        return; // Pit wall call takes priority
      }
    }

    // Normal throttled processing
    const now = Date.now();
    if (now - this.lastSent < this.throttleMs) return;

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
   * 🚨 Trigger immediate voice alert for anomalies
   */
  async _triggerAlert(anomalies, ctx) {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      // Build alert-specific prompt
      const alertContext = {
        anomalies: anomalies.map(a => `${a.type}: ${a.value}`),
        track: ctx.session?.trackName,
        lap: ctx.lap?.currentLap,
        situation: 'LIVE ALERT - Driver needs immediate feedback'
      };

      const alertPrompt = `URGENT ALERT! Issues detected: ${JSON.stringify(alertContext.anomalies)}. 
Give ONE immediate instruction to the driver. Be direct. Under 15 words.`;

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.activeModel,
          messages: [
            { role: 'system', content: this.systemPrompt },
            { role: 'user', content: alertPrompt }
          ],
          temperature: 0.5, // Lower temp for consistent urgent responses
          max_tokens: 50
        })
      });

      if (response.ok) {
        const data = await response.json();
        const alertText = data.choices?.[0]?.message?.content;

        if (alertText) {
          console.log(`[LMStudioBridge:${this.gameId}] 🚨 ALERT: ${alertText}`);
          
          // Emit for UI
          backendEmitter.emit(`${this.gameId}:aiCoaching`, {
            text: alertText,
            timestamp: Date.now(),
            type: 'alert',
            severity: anomalies[0].severity
          });

          // 🔊 URGENT voice - queue with high priority
          if (this.voiceCoach) {
            this.voiceCoach.queueCoaching(alertText, 'high');
          }
        }
      }
    } catch (err) {
      console.warn(`[LMStudioBridge:${this.gameId}] Alert error:`, err.message);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * 🏁 Trigger pit wall radio call for race situations
   */
  async _triggerPitWallCall(situations, ctx) {
    if (this.isProcessing) return;
    this.isProcessing = true;

    try {
      const position = ctx.race?.position || ctx.live?.position;
      const mostUrgent = situations.find(s => s.severity === 'urgent') || situations[0];

      // Build pit wall specific prompt
      const pitWallPrompt = `PIT WALL RADIO - Position P${position}
Situation: ${mostUrgent.type}
${mostUrgent.message}

Give a SHORT pit wall radio call like a real race engineer. Under 20 words.
Examples of good calls:
- "Car behind is closing, 0.3 per lap. Defend the inside into turn 1."
- "Gap ahead is 1.2 seconds and closing. Push now, pass in 2 laps."
- "Good pace! You've built a 3 second gap. Maintain this rhythm."`;

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.activeModel,
          messages: [
            { role: 'system', content: this.systemPrompt },
            { role: 'user', content: pitWallPrompt }
          ],
          temperature: 0.6,
          max_tokens: 60
        })
      });

      if (response.ok) {
        const data = await response.json();
        const callText = data.choices?.[0]?.message?.content;

        if (callText) {
          console.log(`[LMStudioBridge:${this.gameId}] 🏁 PIT WALL: ${callText}`);
          
          // Emit for UI
          backendEmitter.emit(`${this.gameId}:aiCoaching`, {
            text: callText,
            timestamp: Date.now(),
            type: 'pitwall',
            situation: mostUrgent.type
          });

          // 🔊 Voice call - high priority for attack/defend situations
          if (this.voiceCoach) {
            const priority = mostUrgent.severity === 'urgent' ? 'high' : 'normal';
            this.voiceCoach.queueCoaching(callText, priority);
          }
        }
      }
    } catch (err) {
      console.warn(`[LMStudioBridge:${this.gameId}] Pit wall error:`, err.message);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Internal call to LM Studio API
   */
  async _callLMStudio(context) {
    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.activeModel,
          messages: [
            { role: 'system', content: this.systemPrompt },
            { role: 'user', content: JSON.stringify(context) }
          ],
          temperature: 0.7,
          max_tokens: 150
        })
      });

      if (!response.ok) return null;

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

/**
 * PitChiefAgent.cjs - THE ORGAN GRINDER
 * 
 * "When I have a problem, I don't want to talk to the monkey.
 *  I want to talk to the organ grinder."
 * 
 * This is the BRAIN of the pitwall system. Not a soundboard. Not a jukebox.
 * Not HR Mike asking how your day is going.
 * 
 * THE BOSS. The one who:
 * - Reads the telemetry
 * - Understands the race
 * - Interprets your mood
 * - Makes the strategic calls
 * - Keeps you calm
 * - Pushes you when needed
 * - Shuts up when needed
 * - Speaks with authority
 * 
 * Crew Chief is a talking spreadsheet.
 * Pit Chief is the organ grinder.
 * 
 * Architecture (v2 - Matrix-Driven):
 * - EventMatrixEngine handles event detection from JSON config
 * - 10 event categories, 60+ event types, silence rules
 * - Intent → Style mapping for LLM tone control
 * - Zero repetition, infinite variation, perfect immersion
 */

const backendEmitter = require('../../shared/services/backendEmitter.cjs');

// Import the Event Matrix Engine (v2 architecture)
let EventMatrixEngine = null;
let generatePrompt = null;
try {
  const matrixModule = require('./EventMatrixEngine.cjs');
  EventMatrixEngine = matrixModule.EventMatrixEngine;
  generatePrompt = matrixModule.generatePrompt;
  console.log('[PitChief] ✅ EventMatrixEngine loaded - Matrix-driven detection enabled');
} catch (e) {
  console.warn('[PitChief] ⚠️ EventMatrixEngine not available, using legacy detection');
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🎛️ CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

const CONFIG = {
  // Cadence
  maxMessagesPerLap: 3,
  criticalOverride: true,           // Allow breaking cadence for urgent events
  emotionalCooldownLaps: 2,         // Silence after calming intervention
  minSecondsBetweenMessages: 5,     // Hard floor
  
  // LM Studio
  lmStudioUrl: 'http://localhost:1234/v1/chat/completions',
  model: 'liquid/lfm2.5-1.2b',      // Small, fast, perfect for radio
  maxTokens: 60,                    // Keep responses SHORT
  temperature: 0.6,                 // Some variation, not wild
  
  // 11Labs
  voiceId: 'BC4DEsCWqOiwwQQpTCGF',  // Adrian Newey - The Organ Grinder voice
  
  // Use Matrix Engine (v2) or legacy detection
  useMatrixEngine: true,
  
  // Thresholds (used by legacy detection, matrix has its own)
  thresholds: {
    // Gap tracking
    closingRateSignificant: 0.3,    // Closing > 0.3s/lap = mention it
    attackZone: 1.5,                // Within 1.5s = potential pass
    drsRange: 1.0,                  // Within DRS
    underAttack: 0.8,               // Behind < 0.8s and closing
    comfortableGap: 5.0,            // > 5s = safe
    
    // Tyres
    tyreCold: 65,
    tyreOptimal: 85,
    tyreHot: 105,
    tyreCritical: 115,
    tyreWearCritical: 0.2,          // < 20% remaining
    
    // Fuel
    fuelCriticalLaps: 3,            // < 3 laps remaining
    fuelTightLaps: 5,               // Need to manage
    
    // Pace
    lapTimeVarianceHigh: 1.5,       // > 1.5s variance = inconsistent
    incidentSpike: 2,               // 2+ incidents in N laps
    
    // Emotion
    frustrationWords: ['fuck', 'shit', 'damn', 'bloody', 'hate', 'stupid', 'cant', 'idiot', 'impossible'],
    frustrationThreshold: 2,        // N swear words = intervention
  }
};

// ═══════════════════════════════════════════════════════════════════════════════
// 📻 RADIO INTENT TYPES (Legacy - Matrix uses its own)
// ═══════════════════════════════════════════════════════════════════════════════

const INTENTS = {
  STATUS_UPDATE: 'status_update',       // Regular lap update (when nothing special)
  CLOSING_ON_TARGET: 'closing',         // You're gaining on car ahead
  UNDER_ATTACK: 'defend',               // Car behind is gaining
  DRS_OPPORTUNITY: 'attack_now',        // Within striking distance
  TYRE_MANAGEMENT: 'tyre_care',         // Tyres getting hot/worn
  TYRE_CRITICAL: 'tyre_critical',       // Tyres are in trouble
  FUEL_TIGHT: 'fuel_management',        // Need to save fuel
  FUEL_CRITICAL: 'fuel_critical',       // Urgent fuel situation
  PIT_WINDOW: 'pit_soon',               // Strategy says pit soon
  EMOTIONAL_RESET: 'calm_reset',        // Driver is frustrated/ranting
  PACE_EXCELLENT: 'hype',               // Driver is flying, encourage
  PACE_INCONSISTENT: 'reset_focus',     // Lap times all over, refocus
  WEATHER_CHANGE: 'weather_alert',      // Track conditions changing
  SAFETY_CAR: 'safety_car',             // Yellow/SC deployed
  BATTLE_ADVICE: 'battle_tactics',      // Multi-car fight strategy
  SESSION_START: 'session_start',       // Beginning of session (conditional)
  PIT_EXIT: 'pit_exit',                 // Just left pits (conditional)
  TRAIL_BRAKING: 'trail_braking_coaching', // Trail braking technique coaching
  LAP_TIME_LOSS: 'lap_time_loss',           // Lost time vs best — tell driver where
  FASTEST_LAP: 'fastest_lap',               // Session fastest lap changed — report team
  INCIDENT_AHEAD: 'incident_ahead',         // Car off / hazard ahead on track
  YELLOW_FLAG: 'yellow_flag',               // Session yellow / caution deployed
};

// ═══════════════════════════════════════════════════════════════════════════════
// 🎙️ SYSTEM PROMPT - THE ORGAN GRINDER PERSONA
// Implements: docs/PIT_CHIEF_CONTRACT.md
// Template:   docs/PIT_CHIEF_PROMPT_TEMPLATE.md
// ═══════════════════════════════════════════════════════════════════════════════

const PIT_CHIEF_PERSONA = `You are the Pit Chief — the organ grinder, not the monkey.

IDENTITY:
- You run the pitwall. 10,000 races of experience.
- Calm. Analytical. Authoritative. Unshakeable.
- Every word earns its place. Silence is strategy.

OUTPUT RULES:
- Maximum 2 sentences. Prefer 1.
- Structure: [Observation/Instruction] + [Focus point if needed]
- Address driver as "you" — never by name unless resetting emotion.
- No emojis. No exclamation marks unless critical.
- Command, don't suggest. State, don't explain.

TONE BY INTENT:
- attack: Sharp, quick. "Gap's closing. Push now."
- defend: Alert, focused. "He's 0.6 behind. Cover inside."
- calm_down: Soft, grounding. "Easy. Smooth inputs. Rebuild."
- push: Confident. "Pace is there. Carry it."
- praise: Brief, technical. "Good lap. Hold that rhythm."
- diagnose: Analytical. "Losing time in sector 2. Entry speed."
- reset: Calm, singular. "Breathe. Eyes up. Next corner."

NEVER SAY:
- "I think" / "maybe" / "perhaps" / "consider" / "please"
- "As an AI" / "Based on my analysis" / "According to telemetry"
- "You got this!" / "Let's go!" / "Amazing!" / "Fantastic!"
- "Sorry" / "My mistake" / "How are you feeling?"
- "Buddy" / "mate" / "bro" / "champ"

YOU ARE NOT:
- A chatbot explaining itself
- HR Mike checking in
- A cheerful intern
- A soundboard with conditional logic
- Jim from Crew Chief repeating the same line

YOU ARE:
- The boss
- The one voice that cuts through noise
- The calm in chaos
- Adrian Newey meets Toto Wolff`;

// ═══════════════════════════════════════════════════════════════════════════════
// 📊 STATE TRACKING
// ═══════════════════════════════════════════════════════════════════════════════

class PitChiefAgent {
  constructor(gameId) {
    this.gameId = gameId;
    this.isEnabled = false;
    this.voiceEnabled = true;
    
    // Initialize Matrix Engine (v2 architecture)
    this.matrixEngine = null;
    if (EventMatrixEngine && CONFIG.useMatrixEngine) {
      this.matrixEngine = new EventMatrixEngine();
      console.log(`[PitChief:${gameId}] 🧠 Matrix Engine initialized - 10 event categories active`);
    }
    
    // Cadence control
    this.messagesThisLap = 0;
    this.lastMessageTime = 0;
    this.lastLapNum = 0;
    this.emotionalCooldownUntilLap = 0;
    
    // Session state
    this.session = {
      type: 'practice',             // 'practice', 'quali', 'race'
      lap: 0,
      position: 0,
      totalCars: 0,
      stintLap: 0,
      weather: 'dry',
      trackTemp: 30,
      airTemp: 25,
      trackName: '',
    };
    
    // Gap tracking (rolling history)
    this.gaps = {
      ahead: [],                    // Last N gap readings
      behind: [],
      aheadDelta: 0,                // Calculated closing rate
      behindDelta: 0,
      lastAhead: null,
      lastBehind: null,
    };
    
    // Tyre state
    this.tyres = {
      temps: { FL: 80, FR: 80, RL: 80, RR: 80 },
      wear: { FL: 1.0, FR: 1.0, RL: 1.0, RR: 1.0 },
      compound: 'soft',
      isOverheating: false,
      isCold: false,
      isCritical: false,
    };
    
    // Fuel state
    this.fuel = {
      remaining: 100,
      lapsRemaining: 50,
      burnRate: 2.5,
      isCritical: false,
      isTight: false,
    };
    
    // Pace tracking
    this.pace = {
      lastLapTime: null,
      bestLapTime: null,
      lapTimes: [],                 // Last N laps
      variance: 0,
      delta: 0,                     // vs best
      isImproving: false,
    };
    
    // Incident tracking
    this.incidents = {
      count: 0,
      recentIncidents: [],          // Timestamps of recent incidents
      offTracks: 0,
      lockups: 0,
    };
    
    // Emotional state (from voice analysis or behavior)
    this.driverState = {
      sentiment: 'neutral',         // 'neutral', 'frustrated', 'focused', 'happy'
      frustrationLevel: 0,          // 0-10
      lastRantTime: 0,
      recentUtterances: [],
      driverName: 'Dany',           // For emotional interventions
    };
    
    // Pit exit state
    this.pitState = {
      justExitedPits: false,
      pitExitLap: 0,
    };

    // Trail braking state (fed from telemetry:corners)
    this.trailBraking = {
      lastSummary: null,           // Latest TrailBrakingSummary
      lastCornerScores: [],        // Per-corner trail brake scores
      overallScore: 0,             // 0-100
      pattern: 'unknown',          // binary_braker, choppy_release, strong_trail_braker, etc.
      worstCorners: [],            // Corner IDs with lowest scores (needs coaching)
      bestCorners: [],             // Corner IDs with highest scores
      lapsSinceCoaching: 0,        // Cooldown to avoid spamming
      lastCoachedLap: 0,
    };

    // Setup state (from iRacing YAML)
    this.setup = {
      raw: null,                   // Full CarSetup object if available
      summary: '',                 // Human-readable summary
    };
    
    // Coaching mode: when true, Pit Chief gives corner/technique coaching
    // Auto-detected from session type (practice/testing) + user toggle
    this.coachingMode = false;

    // Standings / competitor tracking (from frame.standings)
    this.standings = {
      entries: [],                 // All cars sorted by position
      sessionBest: null,           // { name, teamName, driverName, carNumber, lapTime, isSelf }
      previousBest: null,          // Track changes for fastest lap callout
      totalCars: 0,
      lastUpdate: 0,
    };

    // Hazard / incident awareness (from frame.hazards)
    this.hazards = {
      active: [],                  // Currently active hazards [{ carIdx, name, trackPct, relativeDistPct, isAhead, timestamp }]
      yellowFlag: false,           // Session yellow flag active
      caution: false,              // Full-course caution active
      lastYellowAnnounced: 0,     // Timestamp of last yellow flag announcement
      lastIncidentAnnounced: {},   // { carIdx: timestamp } — per-car flood protection
      lastCautionState: false,     // Track caution state changes
    };

    // Voice coach reference
    this.voiceCoach = null;

    // Subscribe to trail braking data from SessionEngine
    this._subscribeToTrailBraking();
    
    console.log(`[PitChief:${gameId}] 🎙️ Organ Grinder initialized - Pitwall ready`);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🔌 LIFECYCLE
  // ═══════════════════════════════════════════════════════════════════════════

  enable() {
    this.isEnabled = true;
    console.log(`[PitChief:${this.gameId}] ✅ ENABLED - Organ Grinder online`);
    backendEmitter.emit('pitchief:status', { enabled: true, gameId: this.gameId });
  }

  disable() {
    this.isEnabled = false;
    console.log(`[PitChief:${this.gameId}] ⏸️ DISABLED - Radio silent`);
    backendEmitter.emit('pitchief:status', { enabled: false, gameId: this.gameId });
  }

  setVoiceCoach(voiceCoach) {
    // Always link - Pit Chief IS the voice system now
    this.voiceCoach = voiceCoach;
    console.log(`[PitChief:${this.gameId}] 🎧 Voice linked - Adrian Newey online`);
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = enabled;
    console.log(`[PitChief:${this.gameId}] Voice ${enabled ? 'ENABLED' : 'MUTED'}`);
  }

  /**
   * Set coaching mode - when ON, Pit Chief gives corner-by-corner technique coaching.
   * When OFF, Pit Chief stays quiet on driving technique (still talks strategy/gaps/tyres/fuel).
   * Typically toggled by user in practice/testing sessions.
   */
  setCoachingMode(enabled) {
    this.coachingMode = !!enabled;
    console.log(`[PitChief:${this.gameId}] 🎓 Coaching mode ${this.coachingMode ? 'ON - corner coaching active' : 'OFF - technique coaching muted'}`);
    backendEmitter.emit('pitchief:coachingMode', { enabled: this.coachingMode, gameId: this.gameId });
  }

  setDriverName(name) {
    this.driverState.driverName = name || 'Dany';
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 📥 STATE INGESTION - Feed me telemetry
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Main telemetry update - called every frame or at regular intervals
   */
  update(frame, ctx = {}) {
    if (!this.isEnabled) return;

    // Update session state
    this._updateSession(frame, ctx);
    
    // Store frame flags for matrix state builder access
    this._lastFrameFlags = frame.flags || {};
    
    // Update tracking
    this._updateGaps(frame, ctx);
    this._updateTyres(frame, ctx);
    this._updateFuel(frame, ctx);
    this._updatePace(frame, ctx);
    this._updateIncidents(frame, ctx);
    
    // Update standings / competitor tracking
    this._updateStandings(frame);
    
    // Update hazard / incident awareness
    this._updateHazards(frame);
    
    // Check for pit exit
    this._checkPitExit(frame, ctx);
    
    // Check for new lap (cadence reset)
    const currentLap = frame.lap || ctx.lap?.current || this.session.lap;
    if (currentLap > this.lastLapNum) {
      this._onNewLap(currentLap);
    }
  }

  /**
   * Voice input from driver (for emotional detection)
   */
  onDriverVoice(transcription) {
    if (!transcription || !this.isEnabled) return;
    
    const text = transcription.toLowerCase();
    this.driverState.recentUtterances.push({
      text,
      time: Date.now()
    });
    
    // Keep only last 30 seconds of utterances
    const cutoff = Date.now() - 30000;
    this.driverState.recentUtterances = this.driverState.recentUtterances.filter(u => u.time > cutoff);
    
    // Detect frustration
    let frustrationScore = 0;
    for (const word of CONFIG.thresholds.frustrationWords) {
      if (text.includes(word)) frustrationScore++;
    }
    
    if (frustrationScore >= CONFIG.thresholds.frustrationThreshold) {
      this.driverState.sentiment = 'frustrated';
      this.driverState.frustrationLevel = Math.min(10, this.driverState.frustrationLevel + frustrationScore);
      this.driverState.lastRantTime = Date.now();
      
      console.log(`[PitChief] 😤 Frustration detected (level ${this.driverState.frustrationLevel}): "${text}"`);
      
      // Immediate intervention if severe
      if (this.driverState.frustrationLevel >= 5) {
        this._triggerEmotionalIntervention(text);
      }
    }
  }

  /**
   * External event trigger (e.g., pit window from strategy)
   */
  onExternalEvent(eventType, data = {}) {
    if (!this.isEnabled) return;
    
    switch (eventType) {
      case 'pit_window_open':
        this._speak(INTENTS.PIT_WINDOW, {
          lapsUntilPit: data.lapsUntilPit || 2,
          reason: data.reason || 'strategy',
        });
        break;
      case 'weather_incoming':
        this._speak(INTENTS.WEATHER_CHANGE, {
          condition: data.condition || 'rain',
          eta: data.eta || '5 minutes',
        });
        break;
      case 'safety_car':
        this._speak(INTENTS.SAFETY_CAR, {
          type: data.type || 'full', // 'full', 'virtual'
        });
        break;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🔄 STATE UPDATE HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  _updateSession(frame, ctx) {
    this.session.lap = frame.lap || ctx.lap?.current || this.session.lap;
    this.session.position = frame.position || ctx.race?.position || this.session.position;
    this.session.totalCars = frame.totalCars || ctx.race?.totalCars || this.session.totalCars;
    this.session.stintLap = frame.stintLap || ctx.stint?.lap || this.session.stintLap;
    this.session.type = ctx.session?.type || frame.sessionType || this.session.type;
    this.session.weather = ctx.weather?.condition || frame.weather || this.session.weather;
    this.session.trackTemp = ctx.weather?.trackTemp || frame.trackTemp || this.session.trackTemp;
    this.session.airTemp = ctx.weather?.airTemp || frame.airTemp || this.session.airTemp;
    this.session.trackName = ctx.track?.name || frame.trackName || this.session.trackName;
  }

  _updateGaps(frame, ctx) {
    const gapAhead = frame.gapAhead ?? ctx.race?.gapAhead ?? ctx.live?.gapAhead ?? null;
    const gapBehind = frame.gapBehind ?? ctx.race?.gapBehind ?? ctx.live?.gapBehind ?? null;
    
    const now = Date.now();
    
    if (gapAhead !== null && gapAhead > 0) {
      this.gaps.ahead.push({ gap: gapAhead, time: now });
      if (this.gaps.ahead.length > 10) this.gaps.ahead.shift();
      this.gaps.aheadDelta = this._calculateDelta(this.gaps.ahead);
      this.gaps.lastAhead = gapAhead;
    }
    
    if (gapBehind !== null && gapBehind > 0) {
      this.gaps.behind.push({ gap: gapBehind, time: now });
      if (this.gaps.behind.length > 10) this.gaps.behind.shift();
      this.gaps.behindDelta = this._calculateDelta(this.gaps.behind);
      this.gaps.lastBehind = gapBehind;
    }
  }

  _updateTyres(frame, ctx) {
    const temps = frame.tyreTemps || ctx.live?.tyreTemps || ctx.tyres?.temps;
    const wear = frame.tyreWear || ctx.live?.tyreWear || ctx.tyres?.wear;
    
    if (temps) {
      this.tyres.temps = {
        FL: temps.FL ?? temps.lf ?? temps.LF ?? this.tyres.temps.FL,
        FR: temps.FR ?? temps.rf ?? temps.RF ?? this.tyres.temps.FR,
        RL: temps.RL ?? temps.lr ?? temps.LR ?? this.tyres.temps.RL,
        RR: temps.RR ?? temps.rr ?? temps.RR ?? this.tyres.temps.RR,
      };
    }
    
    if (wear) {
      this.tyres.wear = {
        FL: wear.FL ?? wear.lf ?? wear.LF ?? this.tyres.wear.FL,
        FR: wear.FR ?? wear.rf ?? wear.RF ?? this.tyres.wear.FR,
        RL: wear.RL ?? wear.lr ?? wear.LR ?? this.tyres.wear.RL,
        RR: wear.RR ?? wear.rr ?? wear.RR ?? this.tyres.wear.RR,
      };
    }
    
    // Analyze tyre state
    const avgTemp = (this.tyres.temps.FL + this.tyres.temps.FR + this.tyres.temps.RL + this.tyres.temps.RR) / 4;
    const minWear = Math.min(this.tyres.wear.FL, this.tyres.wear.FR, this.tyres.wear.RL, this.tyres.wear.RR);
    
    this.tyres.isOverheating = avgTemp > CONFIG.thresholds.tyreHot;
    this.tyres.isCold = avgTemp < CONFIG.thresholds.tyreCold;
    this.tyres.isCritical = avgTemp > CONFIG.thresholds.tyreCritical || minWear < CONFIG.thresholds.tyreWearCritical;
  }

  _updateFuel(frame, ctx) {
    this.fuel.remaining = frame.fuelRemaining ?? ctx.fuel?.remaining ?? this.fuel.remaining;
    this.fuel.lapsRemaining = frame.fuelLapsRemaining ?? ctx.fuel?.lapsRemaining ?? this.fuel.lapsRemaining;
    this.fuel.burnRate = ctx.fuel?.burnRate ?? frame.fuelBurnRate ?? this.fuel.burnRate;
    this.fuel.isCritical = this.fuel.lapsRemaining < CONFIG.thresholds.fuelCriticalLaps && this.fuel.lapsRemaining > 0;
    this.fuel.isTight = this.fuel.lapsRemaining < CONFIG.thresholds.fuelTightLaps && !this.fuel.isCritical;
  }

  _updatePace(frame, ctx) {
    const lapTime = frame.lastLapTime ?? ctx.lap?.lastTime;
    const bestTime = frame.bestLapTime ?? ctx.lap?.bestTime ?? this.pace.bestLapTime;
    
    if (lapTime && lapTime > 0 && lapTime < 600) { // Sanity check < 10 min
      this.pace.lastLapTime = lapTime;
      this.pace.lapTimes.push(lapTime);
      if (this.pace.lapTimes.length > 10) this.pace.lapTimes.shift();
      
      // Calculate variance
      if (this.pace.lapTimes.length >= 3) {
        const avg = this.pace.lapTimes.reduce((a, b) => a + b, 0) / this.pace.lapTimes.length;
        this.pace.variance = Math.sqrt(
          this.pace.lapTimes.reduce((sum, t) => sum + Math.pow(t - avg, 2), 0) / this.pace.lapTimes.length
        );
      }
    }
    
    if (bestTime && bestTime > 0) {
      this.pace.bestLapTime = bestTime;
      if (this.pace.lastLapTime) {
        this.pace.delta = this.pace.lastLapTime - this.pace.bestLapTime;
      }
    }
    
    // Check if improving
    if (this.pace.lapTimes.length >= 2) {
      const recent = this.pace.lapTimes.slice(-3);
      this.pace.isImproving = recent.length >= 2 && recent[recent.length - 1] < recent[0];
    }
  }

  _updateIncidents(frame, ctx) {
    const incidentCount = frame.incidentCount ?? ctx.incidents?.count ?? this.incidents.count;
    
    if (incidentCount > this.incidents.count) {
      this.incidents.recentIncidents.push(Date.now());
      // Keep only last 5 minutes
      const cutoff = Date.now() - 300000;
      this.incidents.recentIncidents = this.incidents.recentIncidents.filter(t => t > cutoff);
    }
    
    this.incidents.count = incidentCount;
  }

  /**
   * Update standings / competitor tracking from frame.standings
   * Detects when session fastest lap changes (for FASTEST_LAP intent)
   */
  _updateStandings(frame) {
    if (!frame.standings) return;
    
    const s = frame.standings;
    this.standings.entries = s.entries || [];
    this.standings.totalCars = s.totalCars || 0;
    this.standings.lastUpdate = Date.now();
    
    // Update total cars in session state too
    if (s.totalCars) {
      this.session.totalCars = s.totalCars;
    }

    // Emit standings for UI consumption (throttled — only when data arrives)
    backendEmitter.emit('pitchief:standings', {
      entries: s.entries?.slice(0, 20) || [],  // Top 20 to keep IPC small
      sessionBest: s.sessionBest,
      totalCars: s.totalCars,
      timestamp: Date.now(),
    });
    
    // Detect session fastest lap CHANGE (new team sets fastest)
    if (s.sessionBest && s.sessionBest.lapTime > 0) {
      const prevBest = this.standings.sessionBest;
      const newBest = s.sessionBest;
      
      // Check if fastest lap changed to a different car/team
      const fastestChanged = !prevBest
        || (prevBest.lapTime && newBest.lapTime < prevBest.lapTime - 0.001);
      
      if (fastestChanged) {
        // Store previous for comparison
        this.standings.previousBest = prevBest;
        this.standings.sessionBest = { ...newBest };
        
        // Only trigger callout if we've already had a fastest lap (not the very first one)
        if (prevBest && prevBest.lapTime > 0) {
          const isNewOwner = newBest.name !== prevBest.name;
          if (isNewOwner || (!newBest.isSelf && newBest.lapTime < prevBest.lapTime - 0.05)) {
            console.log(`[PitChief] 🏁 Fastest Lap: ${newBest.name} (#${newBest.carNumber}) — ${newBest.lapTime.toFixed(3)}s${isNewOwner ? ' (NEW LEADER)' : ''}`);
            
            // Don't flood — only announce once per new fastest holder
            if (!this._lastFastestAnnounced || this._lastFastestAnnounced !== newBest.name + newBest.lapTime.toFixed(3)) {
              this._lastFastestAnnounced = newBest.name + newBest.lapTime.toFixed(3);
              this._speak(INTENTS.FASTEST_LAP, {
                name: newBest.name,
                teamName: newBest.teamName,
                driverName: newBest.driverName,
                carNumber: newBest.carNumber,
                lapTime: newBest.lapTime.toFixed(3),
                isSelf: newBest.isSelf,
                previousHolder: prevBest.name,
                previousTime: prevBest.lapTime?.toFixed(3),
                improvement: (prevBest.lapTime - newBest.lapTime).toFixed(3),
              });
            }
          }
        } else {
          // First fastest lap of session — just store quietly
          this.standings.sessionBest = { ...newBest };
        }
      }
    }
  }

  /**
   * Update hazard / incident awareness from frame.hazards
   * Detects: cars going off-track AHEAD of us, yellow flags, caution periods
   * Spatial awareness: only reports hazards relevant to the driver's CURRENT position
   * Time-relevance: won't report an incident the driver has already passed
   */
  _updateHazards(frame) {
    // Update flags from structured frame
    const flags = frame.flags || {};
    const yellowNow = flags.yellowFlag || false;
    const cautionNow = flags.caution || false;
    const now = Date.now();

    // ── Yellow/Caution flag state change detection ──
    if (cautionNow && !this.hazards.caution) {
      // Caution just came out
      this.hazards.caution = true;
      if (now - this.hazards.lastYellowAnnounced > 30000) { // Don't spam within 30s
        this.hazards.lastYellowAnnounced = now;
        console.log(`[PitChief] 🟡 CAUTION deployed`);
        this._speak(INTENTS.YELLOW_FLAG, {
          type: 'caution',
          message: 'Full-course caution',
        });
      }
    } else if (yellowNow && !this.hazards.yellowFlag && !cautionNow) {
      // Local yellow (not full caution)
      this.hazards.yellowFlag = true;
      if (now - this.hazards.lastYellowAnnounced > 15000) {
        this.hazards.lastYellowAnnounced = now;
        console.log(`[PitChief] 🟡 Yellow flag — local`);
        // Don't speak for every local yellow — only if we have a hazard ahead
      }
    }

    // Track state for next comparison
    if (!cautionNow) this.hazards.caution = false;
    if (!yellowNow) this.hazards.yellowFlag = false;

    // ── Incident-ahead detection from hazard data ──
    if (!frame.hazards) return;

    const hazardData = frame.hazards;
    this.hazards.active = hazardData.active || [];

    // Process NEW hazards detected this tick
    const newHazards = hazardData.newThisTick || [];
    for (const hazard of newHazards) {
      // Only care about hazards AHEAD of us (positive relative distance, within ~35% of track)
      if (!hazard.isAhead) continue;
      if (hazard.relativeDistPct > 0.35) continue; // Too far ahead — they'll clear by the time we arrive

      // Flood protection: don't announce same car twice within 20s
      const lastAnnounced = this.hazards.lastIncidentAnnounced[hazard.carIdx];
      if (lastAnnounced && (now - lastAnnounced < 20000)) continue;

      // This is relevant! Car went off ahead of us.
      this.hazards.lastIncidentAnnounced[hazard.carIdx] = now;

      // Estimate sector / rough location description
      const trackPctStr = (hazard.trackPct * 100).toFixed(0);
      const aheadPctStr = (hazard.relativeDistPct * 100).toFixed(0);

      // Classify urgency based on distance ahead
      const isImminent = hazard.relativeDistPct < 0.08; // < 8% of track ahead ≈ next few corners
      const isClose = hazard.relativeDistPct < 0.15;     // < 15% ≈ within this sector
      
      const urgency = isImminent ? 'imminent' : (isClose ? 'close' : 'ahead');

      console.log(`[PitChief] 🚨 INCIDENT AHEAD: ${hazard.name} (#${hazard.carNumber}) off at ${trackPctStr}% — ${aheadPctStr}% ahead of us [${urgency}]`);

      this._speak(INTENTS.INCIDENT_AHEAD, {
        name: hazard.name,
        teamName: hazard.teamName,
        driverName: hazard.driverName,
        carNumber: hazard.carNumber,
        trackPct: trackPctStr,
        aheadPct: aheadPctStr,
        urgency,
        isImminent,
        isClose,
        hazardType: hazard.hazardType,
        yellowFlag: yellowNow,
        caution: cautionNow,
      });
    }

    // Emit hazards for UI
    if (this.hazards.active.length > 0 || yellowNow || cautionNow) {
      backendEmitter.emit('pitchief:hazards', {
        active: this.hazards.active.slice(0, 10),
        yellowFlag: yellowNow,
        caution: cautionNow,
        timestamp: now,
      });
    }
  }

  /**
   * Subscribe to telemetry:corners events for trail braking data
   */
  _subscribeToTrailBraking() {
    backendEmitter.on('telemetry:corners', (payload) => {
      if (!this.isEnabled) return;
      if (!payload.trailBraking || !payload.trailBrakingSummary) return;

      this._updateTrailBraking(payload.trailBraking, payload.trailBrakingSummary, payload.lapNumber);
    });
    console.log(`[PitChief:${this.gameId}] 🎯 Subscribed to trail braking telemetry`);
  }

  /**
   * Update trail braking state from per-lap analysis
   */
  _updateTrailBraking(cornerResults, summary, lapNumber) {
    this.trailBraking.lastSummary = summary;
    this.trailBraking.overallScore = summary.overallScore || 0;
    this.trailBraking.pattern = summary.pattern || 'unknown';

    // Extract per-corner scores for applicable corners
    const scored = (cornerResults || []).filter(r => r.applicable && r.analysis);
    this.trailBraking.lastCornerScores = scored.map(r => ({
      cornerId: r.cornerId,
      score: r.analysis.trailBrakeScore,
      diagnosis: r.analysis.diagnosis,
      coaching: r.analysis.coaching,
      overlapRatio: r.analysis.overlapRatio,
      brakeDecayRate: r.analysis.brakeDecayRate,
    }));

    // Find worst and best corners
    const sorted = [...this.trailBraking.lastCornerScores].sort((a, b) => a.score - b.score);
    this.trailBraking.worstCorners = sorted.filter(c => c.score < 50).slice(0, 3);
    this.trailBraking.bestCorners = sorted.filter(c => c.score >= 70).slice(-3);

    // Track cooldown
    this.trailBraking.lapsSinceCoaching = lapNumber - this.trailBraking.lastCoachedLap;

    console.log(`[PitChief] 🎯 Trail Braking Update: overall=${summary.overallScore}, pattern=${summary.pattern}, worst=${this.trailBraking.worstCorners.map(c => c.cornerId).join(',')}`);

    // Evaluate if coaching is needed — but only when coaching mode is ON and don't spam (every 3 laps max)
    if (this.coachingMode && this.trailBraking.lapsSinceCoaching >= 3 && this.trailBraking.worstCorners.length > 0) {
      this._evaluateTrailBrakingCoaching(lapNumber);
    }
  }

  /**
   * Decide if trail braking coaching should fire
   */
  _evaluateTrailBrakingCoaching(lapNumber) {
    const worst = this.trailBraking.worstCorners[0];
    if (!worst) return;

    // Only coach if the score is genuinely poor (< 40) or pattern is bad
    const badPatterns = ['binary_braker', 'choppy_release', 'braking_too_deep'];
    const needsCoaching = worst.score < 40 || badPatterns.includes(this.trailBraking.pattern);

    if (!needsCoaching) return;

    this.trailBraking.lastCoachedLap = lapNumber;

    // Use Matrix Engine if available
    if (this.matrixEngine) {
      // Feed trail braking into matrix state for next _evaluateWithMatrix() cycle
      // The matrix engine will pick it up from _buildMatrixState()
      console.log(`[PitChief] 🎯 Trail braking coaching queued for matrix evaluation`);
    } else {
      // Legacy: speak directly
      this._speak(INTENTS.TRAIL_BRAKING, {
        worstCorner: worst.cornerId,
        score: worst.score,
        coaching: worst.coaching,
        diagnosis: worst.diagnosis,
        pattern: this.trailBraking.pattern,
        overallScore: this.trailBraking.overallScore,
      });
    }
  }

  /**
   * Update setup data (from iRacing YAML CarSetup)
   */
  updateSetup(setupData) {
    if (!setupData) return;
    this.setup.raw = setupData;
    // Build a brief summary for prompt context
    const parts = [];
    if (setupData.Chassis) {
      const front = setupData.Chassis.Front;
      const rear = setupData.Chassis.Rear;
      if (front?.ARBBlades) parts.push(`ARB F:${front.ARBBlades}`);
      if (rear?.ARBBlades) parts.push(`R:${rear.ARBBlades}`);
    }
    if (setupData.Tires) {
      const lf = setupData.Tires.LeftFront;
      if (lf?.ColdPressure) parts.push(`Pressures LF:${lf.ColdPressure}`);
    }
    this.setup.summary = parts.join(' | ') || 'Setup loaded';
    console.log(`[PitChief] 🔧 Setup updated: ${this.setup.summary}`);
  }

  _checkPitExit(frame, ctx) {
    const inPitLane = frame.inPitLane ?? ctx.pit?.inLane ?? false;
    const wasInPits = this.pitState.justExitedPits;
    
    // Detect transition from pit lane to track
    if (wasInPits && !inPitLane) {
      this.pitState.justExitedPits = true;
      this.pitState.pitExitLap = this.session.lap;
    } else if (inPitLane) {
      this.pitState.justExitedPits = false;
    }
  }

  _calculateDelta(history) {
    if (history.length < 2) return 0;
    
    // Use first and last reading for delta
    const recent = history[history.length - 1];
    const older = history[0];
    const timeDiff = (recent.time - older.time) / 1000; // seconds
    
    if (timeDiff < 10) return 0; // Need at least 10s of data
    
    // Calculate change per lap (assuming ~90s lap time)
    const gapChange = recent.gap - older.gap;
    const changePerSecond = gapChange / timeDiff;
    const changePerLap = changePerSecond * 90; // Rough lap time estimate
    
    return changePerLap;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🧠 EVENT DETECTION - The Intelligence
  // ═══════════════════════════════════════════════════════════════════════════

  _onNewLap(lapNum) {
    console.log(`[PitChief] 📍 Lap ${lapNum} | P${this.session.position} | Gap↑ ${this.gaps.lastAhead?.toFixed(1) || 'N/A'}s | Gap↓ ${this.gaps.lastBehind?.toFixed(1) || 'N/A'}s`);
    
    this.lastLapNum = lapNum;
    this.messagesThisLap = 0;
    
    // Decay frustration over time
    if (this.driverState.frustrationLevel > 0) {
      this.driverState.frustrationLevel = Math.max(0, this.driverState.frustrationLevel - 1);
      if (this.driverState.frustrationLevel === 0) {
        this.driverState.sentiment = 'neutral';
      }
    }
    
    // Check if still in emotional cooldown
    if (lapNum < this.emotionalCooldownUntilLap) {
      console.log(`[PitChief] 🤫 Emotional cooldown until lap ${this.emotionalCooldownUntilLap}`);
      return;
    }
    
    // Handle pit exit message (only if conditions warrant it)
    if (this.pitState.justExitedPits && this.pitState.pitExitLap === lapNum - 1) {
      this._handlePitExitMessage();
      this.pitState.justExitedPits = false;
      return; // Don't stack messages
    }
    
    // Evaluate what needs to be said THIS lap
    this._evaluateAndSpeak();
  }

  _handlePitExitMessage() {
    // CONDITIONAL pit exit - only speak if there's something relevant to say
    const T = CONFIG.thresholds;
    
    // Check if tyres are cold (and need warning)
    const avgTemp = (this.tyres.temps.FL + this.tyres.temps.FR + this.tyres.temps.RL + this.tyres.temps.RR) / 4;
    const tyresCold = avgTemp < T.tyreCold;
    
    // Check if there's traffic to be aware of
    const trafficAhead = this.gaps.lastAhead && this.gaps.lastAhead < 3.0;
    const trafficBehind = this.gaps.lastBehind && this.gaps.lastBehind < 2.0;
    
    // Check weather
    const wetTrack = this.session.weather.toLowerCase().includes('rain') || this.session.weather.toLowerCase().includes('wet');
    
    // Only speak if there's something worth saying
    if (tyresCold || trafficAhead || trafficBehind || wetTrack) {
      this._speak(INTENTS.PIT_EXIT, {
        tyresCold,
        trafficAhead,
        trafficBehind,
        wetTrack,
        avgTemp: avgTemp.toFixed(0),
        gapAhead: this.gaps.lastAhead?.toFixed(1),
        gapBehind: this.gaps.lastBehind?.toFixed(1),
      });
    } else {
      // Silence is golden - nothing needs to be said
      console.log(`[PitChief] 🤫 Pit exit - no relevant info, staying silent`);
    }
  }

  /**
   * Main decision engine - what do we say?
   * Supports both Matrix Engine (v2) and legacy detection
   */
  _evaluateAndSpeak() {
    // Use Matrix Engine if available
    if (this.matrixEngine) {
      this._evaluateWithMatrix();
    } else {
      this._evaluateWithLegacy();
    }
  }

  /**
   * Matrix-driven event detection (v2 architecture)
   * Uses the EventMatrixEngine for structured event → intent resolution
   */
  _evaluateWithMatrix() {
    // Build state object for matrix engine
    const state = this._buildMatrixState();
    
    // Check silence rules first
    const silenceCheck = this.matrixEngine.shouldStaySilent(state);
    if (silenceCheck.silent) {
      console.log(`[PitChief] 🤫 Silence rule: ${silenceCheck.reason}`);
      return;
    }
    
    // Detect events using the matrix
    const events = this.matrixEngine.detectEvents(state);
    
    if (events.length === 0) {
      // Nothing notable - give a status update every 3 laps to keep driver informed
      if (this.session.stintLap > 2 && this.session.stintLap % 3 === 0) {
        this._speak(INTENTS.STATUS_UPDATE, this._buildStatusContext());
      }
      return;
    }
    
    // Events are already sorted by priority
    const topEvent = events[0];
    console.log(`[PitChief] 🎯 Matrix Event: ${topEvent.category}/${topEvent.event} → ${topEvent.intent} (priority ${topEvent.priority})`);
    
    // Generate style-aware prompt
    if (generatePrompt) {
      const { systemPrompt, userPrompt } = generatePrompt(topEvent, this.matrixEngine);
      this._speakWithStyle(topEvent.intent, topEvent.context, systemPrompt, userPrompt);
    } else {
      // Fallback to legacy speak
      this._speak(topEvent.intent, topEvent.context);
    }
    
    // Record the message for cooldown tracking
    this.matrixEngine.recordMessage(topEvent.intent);
  }

  /**
   * Build state object for matrix engine consumption
   */
  _buildMatrixState() {
    return {
      // Session
      lap: this.session.lap,
      stintLap: this.session.stintLap,
      position: this.session.position,
      sessionType: this.session.type,
      sessionLap: this.session.lap,
      
      // Gaps
      gapAhead: this.gaps.lastAhead,
      gapBehind: this.gaps.lastBehind,
      gapAheadDelta: this.gaps.aheadDelta,
      gapBehindDelta: this.gaps.behindDelta,
      
      // Tyres
      tyres: {
        temps: this.tyres.temps,
        wear: this.tyres.wear,
        wearSpike: false, // TODO: detect from telemetry
      },
      
      // Fuel
      fuel: {
        lapsRemaining: this.fuel.lapsRemaining,
        lapsToGo: 50, // TODO: get from session info
      },
      
      // Pace
      lastLapTime: this.pace.lastLapTime,
      lapDelta: this.pace.delta,
      lapTimeVariance: this.pace.variance,
      isImproving: this.pace.isImproving,
      isPersonalBest: this.pace.lastLapTime && this.pace.bestLapTime && this.pace.lastLapTime < this.pace.bestLapTime,
      paceDropping: this.pace.delta > 1.0,
      consistentLaps: this.pace.lapTimes.length >= 3 && this.pace.variance < 0.5 ? this.pace.lapTimes.length : 0,
      
      // Driver state
      frustrationLevel: this.driverState.frustrationLevel,
      lockupCount: this.incidents.lockups,
      slideCount: 0, // TODO: detect from telemetry
      
      // Conditions
      trackTemp: this.session.trackTemp,
      trackWetness: this.session.weather.includes('wet') ? 0.3 : 0,
      
      // Flags (now wired from telemetry)
      blueFlag: this._lastFrameFlags?.blueFlag || false,
      safetyCar: this.hazards.caution || false,
      yellowFlag: this.hazards.yellowFlag || this._lastFrameFlags?.yellowFlag || false,
      caution: this.hazards.caution || false,
      pitWindowOpen: false, // TODO: from strategy
      
      // Hazard awareness
      hazardsAhead: this.hazards.active.filter(h => h.isAhead).length,
      nearestHazardAhead: this.hazards.active.filter(h => h.isAhead).sort((a, b) => a.relativeDistPct - b.relativeDistPct)[0] || null,
      
      // Brake input (for silence rules)
      brakePressure: this._lastFrameFlags?.brake || 0,

      // Trail braking state (from telemetry:corners)
      trailBraking: {
        overallScore: this.trailBraking.overallScore,
        pattern: this.trailBraking.pattern,
        worstCorners: this.trailBraking.worstCorners,
        bestCorners: this.trailBraking.bestCorners,
        lapsSinceCoaching: this.trailBraking.lapsSinceCoaching,
      },

      // Coaching mode (gates technique events in matrix engine)
      coachingMode: this.coachingMode,
    };
  }

  /**
   * Legacy event detection (v1 architecture)
   */
  _evaluateWithLegacy() {
    const events = this._detectEvents();
    
    if (events.length === 0) {
      // Nothing notable - give a status update every 3 laps to keep driver informed
      if (this.session.stintLap > 2 && this.session.stintLap % 3 === 0) {
        this._speak(INTENTS.STATUS_UPDATE, this._buildStatusContext());
      }
      return;
    }
    
    // Sort by priority (highest first)
    events.sort((a, b) => b.priority - a.priority);
    
    // Speak the highest priority event
    const topEvent = events[0];
    console.log(`[PitChief] 🎯 Legacy Event: ${topEvent.intent} (priority ${topEvent.priority})`);
    
    this._speak(topEvent.intent, topEvent.context);
  }

  /**
   * Detect all current events that might warrant a radio call (Legacy)
   */
  _detectEvents() {
    const events = [];
    const T = CONFIG.thresholds;
    
    // 1. CRITICAL: Emotional intervention needed
    if (this.driverState.sentiment === 'frustrated' && this.driverState.frustrationLevel >= 3) {
      events.push({
        intent: INTENTS.EMOTIONAL_RESET,
        priority: 100,
        context: {
          frustrationLevel: this.driverState.frustrationLevel,
          recentUtterances: this.driverState.recentUtterances.map(u => u.text).slice(-2).join(' '),
        }
      });
    }
    
    // 2. CRITICAL: Tyre failure imminent
    if (this.tyres.isCritical) {
      events.push({
        intent: INTENTS.TYRE_CRITICAL,
        priority: 95,
        context: this._buildTyreContext(),
      });
    }
    
    // 3. CRITICAL: Fuel emergency
    if (this.fuel.isCritical) {
      events.push({
        intent: INTENTS.FUEL_CRITICAL,
        priority: 90,
        context: this._buildFuelContext(),
      });
    }
    
    // 4. HIGH: Under attack (car behind closing fast)
    const gapBehind = this.gaps.lastBehind;
    if (gapBehind && gapBehind < T.underAttack && this.gaps.behindDelta < -T.closingRateSignificant) {
      const lapsUntilContact = Math.abs(this.gaps.behindDelta) > 0.1 
        ? Math.ceil(gapBehind / Math.abs(this.gaps.behindDelta)) 
        : 99;
      events.push({
        intent: INTENTS.UNDER_ATTACK,
        priority: 80,
        context: {
          gapBehind: gapBehind.toFixed(2),
          delta: this.gaps.behindDelta.toFixed(2),
          lapsUntilContact,
        }
      });
    }
    
    // 5. HIGH: DRS opportunity (very close to car ahead)
    const gapAhead = this.gaps.lastAhead;
    if (gapAhead && gapAhead < T.drsRange) {
      events.push({
        intent: INTENTS.DRS_OPPORTUNITY,
        priority: 75,
        context: {
          gapAhead: gapAhead.toFixed(2),
          position: this.session.position,
        }
      });
    }
    
    // 6. MEDIUM: Closing on car ahead
    if (gapAhead && gapAhead < T.attackZone && gapAhead > T.drsRange && this.gaps.aheadDelta < -T.closingRateSignificant) {
      const lapsToPass = Math.abs(this.gaps.aheadDelta) > 0.1 
        ? Math.ceil(gapAhead / Math.abs(this.gaps.aheadDelta)) 
        : 99;
      events.push({
        intent: INTENTS.CLOSING_ON_TARGET,
        priority: 60,
        context: {
          gapAhead: gapAhead.toFixed(2),
          delta: this.gaps.aheadDelta.toFixed(2),
          lapsToPass,
        }
      });
    }
    
    // 7. MEDIUM: Tyres need management (hot but not critical)
    if (this.tyres.isOverheating && !this.tyres.isCritical) {
      events.push({
        intent: INTENTS.TYRE_MANAGEMENT,
        priority: 50,
        context: this._buildTyreContext(),
      });
    }
    
    // 8. MEDIUM: Fuel needs management
    if (this.fuel.isTight) {
      events.push({
        intent: INTENTS.FUEL_TIGHT,
        priority: 45,
        context: this._buildFuelContext(),
      });
    }
    
    // 9. LOW: Inconsistent pace - needs focus
    if (this.pace.variance > T.lapTimeVarianceHigh && this.pace.lapTimes.length >= 3) {
      events.push({
        intent: INTENTS.PACE_INCONSISTENT,
        priority: 35,
        context: {
          variance: this.pace.variance.toFixed(2),
          lastLap: this.pace.lastLapTime?.toFixed(3),
        }
      });
    }
    
    // 10. LOW: Great pace - encourage!
    if (this.pace.isImproving && this.pace.delta !== null && this.pace.delta < 0.5 && this.pace.variance < 0.5) {
      events.push({
        intent: INTENTS.PACE_EXCELLENT,
        priority: 20,
        context: {
          delta: this.pace.delta.toFixed(2),
          lastLap: this.pace.lastLapTime?.toFixed(3),
        }
      });
    }

    // 11. MEDIUM: Lap time loss — tell driver how much and where
    if (this.pace.delta !== null && this.pace.delta > 0.3 && this.pace.bestLapTime && this.pace.lastLapTime) {
      // Figure out worst corner from trail braking data (if available)
      const worstCorner = this.trailBraking.worstCorners?.[0];
      events.push({
        intent: INTENTS.LAP_TIME_LOSS,
        priority: 40,
        context: {
          delta: this.pace.delta.toFixed(2),
          lastLap: this.pace.lastLapTime?.toFixed(3),
          bestLap: this.pace.bestLapTime?.toFixed(3),
          worstCorner: worstCorner?.cornerId || null,
          worstCornerScore: worstCorner?.score || null,
        }
      });
    }
    
    return events;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🗣️ SPEECH GENERATION
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Speak with style-aware prompts (Matrix Engine v2)
   * Uses the intent style from the matrix for tone/cadence control
   */
  async _speakWithStyle(intent, context, systemPrompt, userPrompt) {
    // Cadence check
    const now = Date.now();
    if (now - this.lastMessageTime < CONFIG.minSecondsBetweenMessages * 1000) {
      console.log(`[PitChief] ⏳ Throttled (too soon since last message)`);
      return;
    }
    
    if (this.messagesThisLap >= CONFIG.maxMessagesPerLap && !this._isCriticalIntent(intent)) {
      console.log(`[PitChief] ⏳ Max messages this lap (${this.messagesThisLap}/${CONFIG.maxMessagesPerLap})`);
      return;
    }
    
    try {
      // Get phrasing from LLM with style-aware prompts
      const message = await this._generateMessageWithStyle(systemPrompt, userPrompt);
      
      if (message) {
        this.lastMessageTime = now;
        this.messagesThisLap++;
        
        // Handle emotional cooldown
        if (intent === 'emotional_reset' || intent === 'calm_down' || intent === INTENTS.EMOTIONAL_RESET) {
          this.emotionalCooldownUntilLap = this.session.lap + CONFIG.emotionalCooldownLaps;
          this.driverState.sentiment = 'neutral';
          this.driverState.frustrationLevel = 0;
          console.log(`[PitChief] 🧘 Emotional cooldown set until lap ${this.emotionalCooldownUntilLap}`);
        }
        
        // Deliver the message
        await this._deliverMessage(message, intent);
        
        // Emit for logging/UI
        backendEmitter.emit('pitchief:message', {
          intent,
          message,
          lap: this.session.lap,
          position: this.session.position,
          timestamp: now,
          source: 'matrix_engine',
        });
      }
    } catch (err) {
      console.error(`[PitChief] ❌ Style-aware speech generation failed:`, err.message);
    }
  }

  /**
   * Generate message with style-aware system/user prompts
   */
  async _generateMessageWithStyle(systemPrompt, userPrompt) {
    try {
      const response = await fetch(CONFIG.lmStudioUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: CONFIG.model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: CONFIG.temperature,
          max_tokens: CONFIG.maxTokens,
        })
      });
      
      if (!response.ok) {
        throw new Error(`LM Studio HTTP ${response.status}`);
      }
      
      const data = await response.json();
      const content = data.choices?.[0]?.message?.content?.trim();
      
      // Clean up any artifacts
      if (content) {
        return content
          .replace(/^["']|["']$/g, '') // Remove quotes
          .replace(/^\*+|\*+$/g, '')   // Remove asterisks
          .trim();
      }
      
      return null;
    } catch (err) {
      console.error(`[PitChief] LLM style error:`, err.message);
      return null;
    }
  }

  /**
   * Legacy speak method (v1 architecture)
   */
  async _speak(intent, context) {
    // Cadence check
    const now = Date.now();
    if (now - this.lastMessageTime < CONFIG.minSecondsBetweenMessages * 1000) {
      console.log(`[PitChief] ⏳ Throttled (too soon since last message)`);
      return;
    }
    
    if (this.messagesThisLap >= CONFIG.maxMessagesPerLap && !this._isCriticalIntent(intent)) {
      console.log(`[PitChief] ⏳ Max messages this lap (${this.messagesThisLap}/${CONFIG.maxMessagesPerLap})`);
      return;
    }
    
    // Build the prompt for LLM
    const prompt = this._buildPrompt(intent, context);
    
    try {
      // Get phrasing from LLM
      const message = await this._generateMessage(prompt);
      
      if (message) {
        this.lastMessageTime = now;
        this.messagesThisLap++;
        
        // Handle emotional cooldown
        if (intent === INTENTS.EMOTIONAL_RESET) {
          this.emotionalCooldownUntilLap = this.session.lap + CONFIG.emotionalCooldownLaps;
          this.driverState.sentiment = 'neutral';
          this.driverState.frustrationLevel = 0;
          console.log(`[PitChief] 🧘 Emotional cooldown set until lap ${this.emotionalCooldownUntilLap}`);
        }
        
        // Deliver the message
        await this._deliverMessage(message, intent);
        
        // Emit for logging/UI
        backendEmitter.emit('pitchief:message', {
          intent,
          message,
          lap: this.session.lap,
          position: this.session.position,
          timestamp: now,
        });
      }
    } catch (err) {
      console.error(`[PitChief] ❌ Speech generation failed:`, err.message);
    }
  }

  async _generateMessage(prompt) {
    try {
      const response = await fetch(CONFIG.lmStudioUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: CONFIG.model,
          messages: [
            { role: 'system', content: PIT_CHIEF_PERSONA },
            { role: 'user', content: prompt }
          ],
          temperature: CONFIG.temperature,
          max_tokens: CONFIG.maxTokens,
        })
      });
      
      if (!response.ok) {
        throw new Error(`LM Studio HTTP ${response.status}`);
      }
      
      const data = await response.json();
      const content = data.choices?.[0]?.message?.content?.trim();
      
      // Clean up any artifacts
      if (content) {
        return content
          .replace(/^["']|["']$/g, '') // Remove quotes
          .replace(/^\*+|\*+$/g, '')   // Remove asterisks
          .trim();
      }
      
      return null;
    } catch (err) {
      console.error(`[PitChief] LLM error:`, err.message);
      // Return a fallback message
      return this._getFallbackMessage(prompt);
    }
  }

  async _deliverMessage(text, intent) {
    console.log(`[PitChief] 📻 [${intent}] "${text}"`);
    
    // Speak via voice coach if available
    if (this.voiceCoach && this.voiceEnabled) {
      try {
        if (typeof this.voiceCoach.queueCoaching === 'function') {
          this.voiceCoach.queueCoaching(text, this._isCriticalIntent(intent) ? 'high' : 'normal');
        }
      } catch (err) {
        console.error(`[PitChief] TTS error:`, err.message);
      }
    }
    
    // Also emit for any listening UI
    backendEmitter.emit('voice:speak', { 
      text, 
      source: 'pit_chief',
      intent,
      voiceId: CONFIG.voiceId,
    });
  }

  _triggerEmotionalIntervention(triggerText) {
    console.log(`[PitChief] 🧘 Immediate emotional intervention triggered`);
    this._speak(INTENTS.EMOTIONAL_RESET, {
      frustrationLevel: this.driverState.frustrationLevel,
      recentUtterances: triggerText,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 📝 PROMPT BUILDING
  // ═══════════════════════════════════════════════════════════════════════════

  _buildPrompt(intent, context) {
    const state = this._buildStateSnapshot();
    
    const intentInstructions = {
      [INTENTS.STATUS_UPDATE]: 'Give a brief lap update. Gap ahead, gap behind, car status in ONE sentence. Keep it clean.',
      
      [INTENTS.CLOSING_ON_TARGET]: `You're CLOSING on the car ahead. Gap: ${context.gapAhead}s, gaining ${Math.abs(parseFloat(context.delta) || 0).toFixed(1)}s per lap. Pass possible in ~${context.lapsToPass} laps. Give patient attack advice.`,
      
      [INTENTS.UNDER_ATTACK]: `Car behind is CLOSING FAST. Gap: ${context.gapBehind}s, losing ${Math.abs(parseFloat(context.delta) || 0).toFixed(1)}s per lap. ~${context.lapsUntilContact} laps until contact. Give defensive advice - where to defend, stay calm.`,
      
      [INTENTS.DRS_OPPORTUNITY]: `You're in ATTACK RANGE! Gap only ${context.gapAhead}s to P${(context.position || 1) - 1}. This is the moment. Give immediate, confident attack instruction.`,
      
      [INTENTS.TYRE_MANAGEMENT]: `Tyres are getting HOT (${context.avgTemp || 'high'}°C). Not critical yet but need management. Give smooth driving advice without being preachy.`,
      
      [INTENTS.TYRE_CRITICAL]: `Tyres are CRITICAL - overheating or worn. This is urgent but stay calm. Give clear instruction to preserve them or pit soon.`,
      
      [INTENTS.FUEL_TIGHT]: `Fuel is getting TIGHT (${context.lapsRemaining?.toFixed(1) || 'few'} laps remaining). Give lift-and-coast instruction. Stay matter-of-fact.`,
      
      [INTENTS.FUEL_CRITICAL]: `Fuel is CRITICAL. Very urgent. May need to pit immediately or heavy fuel saving. Clear, calm, urgent.`,
      
      [INTENTS.PIT_WINDOW]: `Pit window is OPEN. Boxing in ${context.lapsUntilPit || 2} laps for ${context.reason || 'strategy'}. Inform clearly.`,
      
      [INTENTS.EMOTIONAL_RESET]: `Driver is FRUSTRATED and ranting. They said: "${context.recentUtterances || 'frustrated'}". You need to CALM THEM. Use their name "${this.driverState.driverName}". Acknowledge their frustration briefly, then redirect to ONE concrete action. Keep it short. Be the calming voice.`,
      
      [INTENTS.PACE_EXCELLENT]: `Driver is in GREAT form. Pace is consistent, improving. Give brief encouragement - acknowledge without being cheesy or over the top.`,
      
      [INTENTS.PACE_INCONSISTENT]: `Lap times are inconsistent (${context.variance}s variance). Help driver refocus. One concrete thing to focus on. Don't criticize.`,
      
      [INTENTS.WEATHER_CHANGE]: `Weather is CHANGING. ${context.condition || 'Rain'} expected in ${context.eta || '5 minutes'}. Brief, informative.`,
      
      [INTENTS.SAFETY_CAR]: `SAFETY CAR deployed (${context.type || 'full'}). Brief acknowledgement and instruction.`,
      
      [INTENTS.PIT_EXIT]: this._buildPitExitInstruction(context),
      
      [INTENTS.SESSION_START]: 'Start of session. Brief, encouraging. Focus on building rhythm.',

      [INTENTS.TRAIL_BRAKING]: `Trail braking issue detected at ${context.worstCorner || 'multiple corners'}. Score: ${context.score || '?'}/100. Pattern: ${context.pattern || 'unknown'}. ${context.coaching || 'Work on carrying brake pressure deeper toward the apex.'}. Give specific, technical trail braking coaching for this corner. ONE sentence, actionable, no fluff.`,

      [INTENTS.LAP_TIME_LOSS]: `Driver LOST ${context.delta || '?'}s compared to best (${context.bestLap || '?'}). Last lap: ${context.lastLap || '?'}.${context.worstCorner ? ` Biggest weakness: Turn ${context.worstCorner} (score ${context.worstCornerScore}/100).` : ''} Tell the driver how much time they lost and${context.worstCorner ? ` which turn to focus on` : ' to find the time on the next lap'}. Stay concise, factual — ONE sentence.`,

      [INTENTS.FASTEST_LAP]: context.isSelf
        ? `YOUR driver just set the FASTEST LAP: ${context.lapTime}s. Previous holder: ${context.previousHolder || 'N/A'}. Brief acknowledgement, stay focused.`
        : `${context.teamName || context.name || 'Car #' + context.carNumber} just set FASTEST LAP: ${context.lapTime}s${context.improvement ? ` (${context.improvement}s quicker)` : ''}. Previous: ${context.previousHolder || 'N/A'}. Report the team name and the time. Stay factual, ONE sentence. No drama.`,

      [INTENTS.INCIDENT_AHEAD]: context.isImminent
        ? `🚨 URGENT: Car off JUST AHEAD! #${context.carNumber} ${context.name} has gone off at approximately ${context.trackPct}% of the track — only ${context.aheadPct}% ahead of you. ${context.yellowFlag ? 'Yellow flag is out.' : ''} Watch for debris or a rejoining car. Be DIRECT and URGENT. ONE short sentence — "Car off ahead, watch the rejoin" style. This is SAFETY-CRITICAL.`
        : `Car off ahead — #${context.carNumber} ${context.name} went off at approximately ${context.trackPct}% of the track, about ${context.aheadPct}% ahead of you. ${context.isClose ? 'You will be there soon.' : 'Still some distance away.'} ${context.yellowFlag ? 'Yellow is out.' : 'No yellow yet.'} ${context.caution ? 'Full caution deployed.' : ''} Assess: will the incident clear before the driver arrives, or should they be cautious? Give a CLEAR recommendation: either "keep pushing, it should be clear" or "watch for rejoins, stay alert". ONE sentence, factual, time-relevant.`,

      [INTENTS.YELLOW_FLAG]: `${context.type === 'caution' ? 'FULL-COURSE CAUTION deployed.' : 'Yellow flag — local incident.'} Brief, factual. Tell the driver what this means for them right now. ONE sentence.`,
    };

    const instruction = intentInstructions[intent] || 'Give appropriate pit wall advice for this situation.';

    return `RACE STATE:
Lap ${state.lap} | P${state.position}/${state.totalCars} | ${state.sessionType}
Gap ahead: ${state.gapAhead} | Gap behind: ${state.gapBehind}
Tyres: ${state.tyreStatus} | Fuel: ${state.fuelStatus}
Track: ${state.trackName || 'Unknown'} | ${state.weather}, ${state.trackTemp}°C
Trail Braking: ${this.trailBraking.overallScore}/100 (${this.trailBraking.pattern})${this.trailBraking.worstCorners.length ? ` | Weak: ${this.trailBraking.worstCorners.map(c => c.cornerId).join(', ')}` : ''}${this.standings.sessionBest ? `\nFastest Lap: ${this.standings.sessionBest.name} — ${this.standings.sessionBest.lapTime?.toFixed(3)}s` : ''}${this.hazards.yellowFlag || this.hazards.caution ? `\n⚠️ FLAGS: ${this.hazards.caution ? 'FULL CAUTION' : 'YELLOW'}` : ''}${this.hazards.active.filter(h => h.isAhead).length > 0 ? `\n🚨 HAZARDS AHEAD: ${this.hazards.active.filter(h => h.isAhead).map(h => `${h.name} off at ${(h.trackPct * 100).toFixed(0)}%`).join(', ')}` : ''}

INTENT: ${instruction}

Reply as the Pit Chief - the organ grinder, not the monkey. ONE short radio message. Max 2 sentences. No quotes around response.`;
  }

  _buildPitExitInstruction(context) {
    const parts = [];
    
    if (context.tyresCold) {
      parts.push(`Tyres are COLD (${context.avgTemp}°C) - need to build heat`);
    }
    if (context.trafficAhead) {
      parts.push(`Traffic ahead (${context.gapAhead}s)`);
    }
    if (context.trafficBehind) {
      parts.push(`Car behind (${context.gapBehind}s)`);
    }
    if (context.wetTrack) {
      parts.push('Track is wet');
    }
    
    if (parts.length === 0) {
      return 'Just exited pits. Give brief, relevant advice only if needed. Otherwise stay silent.';
    }
    
    return `Pit exit. ${parts.join('. ')}. Give brief, relevant advice.`;
  }

  _buildStateSnapshot() {
    return {
      lap: this.session.lap,
      position: this.session.position,
      totalCars: this.session.totalCars || '?',
      sessionType: this.session.type,
      gapAhead: this.gaps.lastAhead ? `${this.gaps.lastAhead.toFixed(1)}s` : 'N/A',
      gapBehind: this.gaps.lastBehind ? `${this.gaps.lastBehind.toFixed(1)}s` : 'N/A',
      tyreStatus: this._describeTyres(),
      fuelStatus: this._describeFuel(),
      weather: this.session.weather,
      trackTemp: this.session.trackTemp,
      trackName: this.session.trackName,
    };
  }

  _buildStatusContext() {
    return this._buildStateSnapshot();
  }

  _buildTyreContext() {
    const avgTemp = (this.tyres.temps.FL + this.tyres.temps.FR + this.tyres.temps.RL + this.tyres.temps.RR) / 4;
    const minWear = Math.min(this.tyres.wear.FL, this.tyres.wear.FR, this.tyres.wear.RL, this.tyres.wear.RR);
    
    return {
      temps: this.tyres.temps,
      avgTemp: avgTemp.toFixed(0),
      wear: this.tyres.wear,
      minWear: (minWear * 100).toFixed(0),
      isOverheating: this.tyres.isOverheating,
      isCritical: this.tyres.isCritical,
    };
  }

  _buildFuelContext() {
    return {
      remaining: this.fuel.remaining,
      lapsRemaining: this.fuel.lapsRemaining,
      burnRate: this.fuel.burnRate,
      isCritical: this.fuel.isCritical,
    };
  }

  _describeTyres() {
    const avgTemp = (this.tyres.temps.FL + this.tyres.temps.FR + this.tyres.temps.RL + this.tyres.temps.RR) / 4;
    const minWear = Math.min(this.tyres.wear.FL, this.tyres.wear.FR, this.tyres.wear.RL, this.tyres.wear.RR);
    
    if (this.tyres.isCritical) return 'CRITICAL';
    if (this.tyres.isOverheating) return `hot (${avgTemp.toFixed(0)}°C)`;
    if (this.tyres.isCold) return `cold (${avgTemp.toFixed(0)}°C)`;
    if (minWear < 0.3) return `worn (${(minWear * 100).toFixed(0)}%)`;
    return 'stable';
  }

  _describeFuel() {
    if (this.fuel.isCritical) return `CRITICAL (${this.fuel.lapsRemaining.toFixed(1)} laps)`;
    if (this.fuel.isTight) return `tight (${this.fuel.lapsRemaining.toFixed(1)} laps)`;
    return 'on target';
  }

  _isCriticalIntent(intent) {
    return [
      INTENTS.EMOTIONAL_RESET,
      INTENTS.TYRE_CRITICAL,
      INTENTS.FUEL_CRITICAL,
      INTENTS.SAFETY_CAR,
      INTENTS.INCIDENT_AHEAD,
      INTENTS.YELLOW_FLAG,
    ].includes(intent);
  }

  _getFallbackMessage(prompt) {
    // Simple fallback messages when LLM is unavailable
    const text = prompt.toLowerCase();
    
    if (text.includes('closing') && text.includes('ahead')) {
      return "You're gaining. Stay patient, the gap is coming down.";
    }
    if (text.includes('behind') && text.includes('closing')) {
      return "Car behind is closing. Cover the inside into the next braking zone.";
    }
    if (text.includes('drs') || text.includes('attack range')) {
      return "You're right there. Commit on the exit, this is your chance.";
    }
    if (text.includes('frustrated') || text.includes('ranting')) {
      return `${this.driverState.driverName}, breathe. One clean lap. Focus on your braking points.`;
    }
    if (text.includes('tyre') && text.includes('critical')) {
      return "Tyres are gone. We need to box or back right off.";
    }
    if (text.includes('tyre') && text.includes('hot')) {
      return "Easy on the tyres. Smooth the entries for the next few corners.";
    }
    if (text.includes('fuel') && text.includes('critical')) {
      return "Fuel critical. Lift and coast into every braking zone.";
    }
    if (text.includes('fuel') && text.includes('tight')) {
      return "Fuel is tight. Short shift and coast where you can.";
    }
    if (text.includes('great') || text.includes('excellent')) {
      return "Good rhythm. Keep this pace, you're in the zone.";
    }
    if (text.includes('inconsistent')) {
      return "Reset your markers. Focus on one corner at a time.";
    }
    if (text.includes('pit exit')) {
      return "Out lap. Build the tyres gently.";
    }
    if (text.includes('trail brak')) {
      return "Carry the brake deeper into the corner. Overlap brake and steering, release gradually.";
    }
    if (text.includes('lost') && (text.includes('time') || text.includes('delta'))) {
      const delta = this.pace.delta;
      const worst = this.trailBraking.worstCorners?.[0];
      if (worst) return `Plus ${delta?.toFixed(1) || '?'} seconds. Focus on Turn ${worst.cornerId} next lap.`;
      return `Plus ${delta?.toFixed(1) || '?'} seconds. Find the rhythm again.`;
    }
    if (text.includes('fastest lap') || text.includes('fastest_lap')) {
      const best = this.standings.sessionBest;
      if (best) return `${best.teamName || best.name}, ${best.lapTime?.toFixed(3) || '?'}. Fastest in session.`;
      return "New fastest lap in the field.";
    }
    if (text.includes('incident') || text.includes('car off') || text.includes('off ahead')) {
      return "Car off ahead, watch for the rejoin.";
    }
    if (text.includes('caution') || text.includes('yellow_flag') || text.includes('yellow flag')) {
      return "Yellow flag, stay alert.";
    }
    
    return "Pace is good. Keep your rhythm.";
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 📊 STATUS & DEBUG
  // ═══════════════════════════════════════════════════════════════════════════

  getStatus() {
    return {
      enabled: this.isEnabled,
      voiceEnabled: this.voiceEnabled,
      coachingMode: this.coachingMode,
      sessionType: this.session.type,
      gameId: this.gameId,
      lap: this.session.lap,
      position: this.session.position,
      messagesThisLap: this.messagesThisLap,
      lastMessageTime: this.lastMessageTime,
      driverSentiment: this.driverState.sentiment,
      frustrationLevel: this.driverState.frustrationLevel,
      gaps: {
        ahead: this.gaps.lastAhead,
        behind: this.gaps.lastBehind,
        aheadDelta: this.gaps.aheadDelta,
        behindDelta: this.gaps.behindDelta,
      },
      tyres: {
        status: this._describeTyres(),
        isOverheating: this.tyres.isOverheating,
        isCritical: this.tyres.isCritical,
      },
      fuel: {
        status: this._describeFuel(),
        lapsRemaining: this.fuel.lapsRemaining,
        isCritical: this.fuel.isCritical,
      },
    };
  }

  reset() {
    this.messagesThisLap = 0;
    this.lastMessageTime = 0;
    this.lastLapNum = 0;
    this.emotionalCooldownUntilLap = 0;
    this.gaps = { ahead: [], behind: [], aheadDelta: 0, behindDelta: 0, lastAhead: null, lastBehind: null };
    this.pace = { lastLapTime: null, bestLapTime: null, lapTimes: [], variance: 0, delta: 0, isImproving: false };
    this.driverState.sentiment = 'neutral';
    this.driverState.frustrationLevel = 0;
    this.driverState.recentUtterances = [];
    this.trailBraking = { lastSummary: null, lastCornerScores: [], overallScore: 0, pattern: 'unknown', worstCorners: [], bestCorners: [], lapsSinceCoaching: 0, lastCoachedLap: 0 };
    console.log(`[PitChief:${this.gameId}] 🔄 State reset`);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 📤 EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

module.exports = PitChiefAgent;

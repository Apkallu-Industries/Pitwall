/**
 * EventMatrixEngine.cjs - Event Detection & Intent Resolution
 * 
 * This engine uses the pit-chief-matrix.json to:
 * 1. Detect events from telemetry
 * 2. Resolve events to intents
 * 3. Apply silence rules
 * 4. Generate style-aware prompts for the LLM
 * 
 * "Racing is chaotic, but the types of chaos are predictable."
 * "When I have a problem, I want the organ grinder, not the monkey."
 */

const path = require('path');
const fs = require('fs');

// ═══════════════════════════════════════════════════════════════════════════════
// 📥 MATRIX LOADING
// ═══════════════════════════════════════════════════════════════════════════════

let MATRIX = null;

function loadMatrix() {
  if (MATRIX) return MATRIX;
  
  const matrixPaths = [
    path.join(__dirname, '../../shared/config/pit-chief-matrix.json'),
    path.join(__dirname, '../../../shared/config/pit-chief-matrix.json'),
    path.join(process.cwd(), 'shared/config/pit-chief-matrix.json'),
  ];
  
  for (const p of matrixPaths) {
    try {
      if (fs.existsSync(p)) {
        MATRIX = JSON.parse(fs.readFileSync(p, 'utf8'));
        console.log(`[EventMatrix] ✅ Loaded matrix from ${p}`);
        return MATRIX;
      }
    } catch (e) {
      console.warn(`[EventMatrix] ⚠️ Failed to load from ${p}:`, e.message);
    }
  }
  
  console.error('[EventMatrix] ❌ Could not load pit-chief-matrix.json');
  return null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🧠 EVENT DETECTION ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

class EventMatrixEngine {
  constructor() {
    this.matrix = loadMatrix();
    this.lastMessageTime = 0;
    this.emotionalCooldownUntil = 0;
    this.recentIntents = [];  // Track last N intents to avoid repetition
    this.maxRecentIntents = 5;
  }

  /**
   * Detect all active events from the current state
   * @param {Object} state - Current telemetry state
   * @returns {Array} Array of detected events with intents and priorities
   */
  detectEvents(state) {
    if (!this.matrix) return [];
    
    const events = [];
    
    // Driver State Events
    events.push(...this._detectDriverStateEvents(state));
    
    // Tyre Events
    events.push(...this._detectTyreEvents(state));
    
    // Fuel & Strategy Events
    events.push(...this._detectFuelEvents(state));
    
    // Gap & Traffic Events
    events.push(...this._detectGapEvents(state));
    
    // Lap Time & Pace Events
    events.push(...this._detectPaceEvents(state));
    
    // Track & Weather Events
    events.push(...this._detectWeatherEvents(state));
    
    // Session Type Events
    events.push(...this._detectSessionEvents(state));
    
    // Car Condition Events
    events.push(...this._detectCarConditionEvents(state));
    
    // Driving Technique Events (trail braking, corner technique)
    events.push(...this._detectDrivingTechniqueEvents(state));
    
    // Critical Events
    events.push(...this._detectCriticalEvents(state));
    
    // Sort by priority (highest first)
    events.sort((a, b) => b.priority - a.priority);
    
    return events;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🔇 SILENCE RULES ENGINE
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Check if we should stay silent
   * @param {Object} state - Current state
   * @returns {Object} { silent: boolean, reason: string }
   */
  shouldStaySilent(state) {
    if (!this.matrix?.silenceRules) return { silent: false, reason: null };
    
    const rules = this.matrix.silenceRules.rules;
    
    // Rule: Cooldown active
    const cooldownRule = rules.find(r => r.id === 'cooldown_active');
    if (cooldownRule) {
      const cooldownMs = cooldownRule.cooldownMs || 15000;
      if (Date.now() - this.lastMessageTime < cooldownMs) {
        return { silent: true, reason: 'cooldown_active' };
      }
    }
    
    // Rule: High focus corner (in braking zone)
    if (state.brakePressure && state.brakePressure > 0.7) {
      return { silent: true, reason: 'braking_zone' };
    }
    
    // Rule: Mid-battle (gap < 1s)
    if (state.gapAhead && state.gapAhead < 1.0) {
      return { silent: true, reason: 'mid_battle' };
    }
    if (state.gapBehind && state.gapBehind < 1.0) {
      return { silent: true, reason: 'mid_battle' };
    }
    
    // Rule: Emotional cooldown
    if (Date.now() < this.emotionalCooldownUntil) {
      return { silent: true, reason: 'emotional_cooldown' };
    }
    
    // Rule: Mid-overtake
    if (state.isOvertaking) {
      return { silent: true, reason: 'mid_overtake' };
    }
    
    return { silent: false, reason: null };
  }

  /**
   * Record that a message was sent
   */
  recordMessage(intent) {
    this.lastMessageTime = Date.now();
    this.recentIntents.push(intent);
    if (this.recentIntents.length > this.maxRecentIntents) {
      this.recentIntents.shift();
    }
    
    // Set emotional cooldown if it was an emotional reset
    if (intent === 'emotional_reset' || intent === 'calm_down') {
      this.emotionalCooldownUntil = Date.now() + 60000; // 1 minute silence after emotional intervention
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🎨 INTENT STYLE RESOLUTION
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Get the style for an intent
   * @param {string} intent - The intent name
   * @returns {Object} Style object with tone, cadence, mood, maxWords
   */
  getIntentStyle(intent) {
    if (!this.matrix?.intentStyles?.styles) {
      return { tone: 'neutral', cadence: 'steady', mood: 'calm', maxWords: 15 };
    }
    
    return this.matrix.intentStyles.styles[intent] || {
      tone: 'neutral',
      cadence: 'steady',
      mood: 'calm',
      maxWords: 15
    };
  }

  /**
   * Get the engineer persona
   * @returns {Object} Persona traits
   */
  getPersona() {
    return this.matrix?.engineerPersona || {
      name: 'Race Engineer',
      style: 'Professional F1 engineer',
      traits: ['concise', 'calm', 'technical'],
      forbiddenPhrases: []
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 🔧 EVENT DETECTORS
  // ═══════════════════════════════════════════════════════════════════════════

  _detectDriverStateEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.driverState;
    if (!category) return events;
    
    // Overdriving: lockups, slides, big deltas
    if (state.lockupCount > 2 || state.slideCount > 2 || (state.lapDelta && state.lapDelta > 2.0)) {
      const evt = category.events.overdriving;
      events.push({
        category: 'driverState',
        event: 'overdriving',
        intent: evt.intent,
        priority: evt.priority,
        context: {
          lockups: state.lockupCount,
          slides: state.slideCount,
          delta: state.lapDelta
        }
      });
    }
    
    // Frustration / Tilt
    if (state.frustrationLevel && state.frustrationLevel >= 5) {
      const evt = category.events.tilt;
      events.push({
        category: 'driverState',
        event: 'tilt',
        intent: evt.intent,
        priority: evt.priority,
        context: { frustrationLevel: state.frustrationLevel }
      });
    }
    
    // Fatigue: long stint, rising mistakes
    if (state.stintLap && state.stintLap > 20 && state.incidentRate && state.incidentRate > 0.1) {
      const evt = category.events.fatigue;
      events.push({
        category: 'driverState',
        event: 'fatigue',
        intent: evt.intent,
        priority: evt.priority,
        context: { stintLap: state.stintLap }
      });
    }
    
    // Lost concentration: no cars in sight, dropping pace
    if (state.gapAhead > 10 && state.gapBehind > 10 && state.paceDropping) {
      const evt = category.events.lost_concentration;
      events.push({
        category: 'driverState',
        event: 'lost_concentration',
        intent: evt.intent,
        priority: evt.priority,
        context: {}
      });
    }
    
    // Focused: improving deltas
    if (state.isImproving && state.consistentLaps >= 3) {
      const evt = category.events.focused;
      events.push({
        category: 'driverState',
        event: 'focused',
        intent: evt.intent,
        priority: evt.priority,
        context: {}
      });
    }
    
    return events;
  }

  _detectTyreEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.tyres;
    if (!category || !state.tyres) return events;
    
    const temps = state.tyres.temps || {};
    const avgTemp = (temps.FL + temps.FR + temps.RL + temps.RR) / 4;
    const frontAvg = (temps.FL + temps.FR) / 2;
    const rearAvg = (temps.RL + temps.RR) / 2;
    
    // Cold tyres
    const coldThreshold = category.events.cold_tyres?.thresholds?.front || 70;
    if (avgTemp < coldThreshold) {
      events.push({
        category: 'tyres',
        event: 'cold_tyres',
        intent: category.events.cold_tyres.intent,
        priority: category.events.cold_tyres.priority,
        context: { avgTemp: avgTemp.toFixed(0) }
      });
    }
    
    // Hot tyres
    const hotThreshold = category.events.hot_tyres?.thresholds?.front || 110;
    if (avgTemp > hotThreshold) {
      events.push({
        category: 'tyres',
        event: 'hot_tyres',
        intent: category.events.hot_tyres.intent,
        priority: category.events.hot_tyres.priority,
        context: { avgTemp: avgTemp.toFixed(0) }
      });
    }
    
    // Rear overheating
    if (rearAvg > frontAvg + 8) {
      events.push({
        category: 'tyres',
        event: 'rear_overheating',
        intent: category.events.rear_overheating.intent,
        priority: category.events.rear_overheating.priority,
        context: { rearTemp: rearAvg.toFixed(0), frontTemp: frontAvg.toFixed(0) }
      });
    }
    
    // Front overheating
    if (frontAvg > rearAvg + 8) {
      events.push({
        category: 'tyres',
        event: 'front_overheating',
        intent: category.events.front_overheating.intent,
        priority: category.events.front_overheating.priority,
        context: { frontTemp: frontAvg.toFixed(0), rearTemp: rearAvg.toFixed(0) }
      });
    }
    
    // Optimal window
    if (avgTemp >= 80 && avgTemp <= 100) {
      events.push({
        category: 'tyres',
        event: 'optimal_window',
        intent: category.events.optimal_window.intent,
        priority: category.events.optimal_window.priority,
        context: {}
      });
    }
    
    // Wear spike
    if (state.tyres.wearSpike) {
      events.push({
        category: 'tyres',
        event: 'wear_spike',
        intent: category.events.wear_spike.intent,
        priority: category.events.wear_spike.priority,
        context: { corner: state.tyres.wearSpikeCorner }
      });
    }
    
    return events;
  }

  _detectFuelEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.fuelStrategy;
    if (!category || !state.fuel) return events;
    
    const { lapsRemaining, lapsToGo } = state.fuel;
    
    // Fuel critical
    if (lapsRemaining < lapsToGo - 1 && lapsRemaining > 0) {
      events.push({
        category: 'fuelStrategy',
        event: 'fuel_critical',
        intent: category.events.fuel_critical.intent,
        priority: category.events.fuel_critical.priority,
        context: { lapsRemaining, deficit: (lapsToGo - lapsRemaining).toFixed(1) }
      });
    }
    // Fuel tight
    else if (lapsRemaining < lapsToGo && lapsRemaining >= lapsToGo - 1) {
      events.push({
        category: 'fuelStrategy',
        event: 'fuel_tight',
        intent: category.events.fuel_tight.intent,
        priority: category.events.fuel_tight.priority,
        context: { lapsRemaining }
      });
    }
    // Fuel safe (can push)
    else if (lapsRemaining > lapsToGo + 2) {
      events.push({
        category: 'fuelStrategy',
        event: 'fuel_safe',
        intent: category.events.fuel_safe.intent,
        priority: category.events.fuel_safe.priority,
        context: { surplus: (lapsRemaining - lapsToGo).toFixed(1) }
      });
    }
    
    // Pit window
    if (state.pitWindowOpen) {
      events.push({
        category: 'fuelStrategy',
        event: 'pit_window_open',
        intent: category.events.pit_window_open.intent,
        priority: category.events.pit_window_open.priority,
        context: { lapsUntilPit: state.lapsUntilOptimalPit }
      });
    }
    
    // Undercut opportunity
    if (state.carAheadPitted) {
      events.push({
        category: 'fuelStrategy',
        event: 'undercut_opportunity',
        intent: category.events.undercut_opportunity.intent,
        priority: category.events.undercut_opportunity.priority,
        context: {}
      });
    }
    
    // Safety car
    if (state.safetyCar) {
      events.push({
        category: 'fuelStrategy',
        event: 'safety_car',
        intent: category.events.safety_car.intent,
        priority: category.events.safety_car.priority,
        context: { type: state.safetyCarType }
      });
    }
    
    return events;
  }

  _detectGapEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.gapTraffic;
    if (!category) return events;
    
    const { gapAhead, gapBehind, gapAheadDelta, gapBehindDelta } = state;
    
    // Closing on car ahead
    if (gapAhead && gapAhead < 5 && gapAheadDelta && gapAheadDelta < -0.3) {
      events.push({
        category: 'gapTraffic',
        event: 'closing_on_ahead',
        intent: category.events.closing_on_ahead.intent,
        priority: category.events.closing_on_ahead.priority,
        context: { gap: gapAhead.toFixed(1), closing: Math.abs(gapAheadDelta).toFixed(1) }
      });
    }
    
    // Being closed on
    if (gapBehind && gapBehind < 5 && gapBehindDelta && gapBehindDelta < -0.3) {
      events.push({
        category: 'gapTraffic',
        event: 'being_closed_on',
        intent: category.events.being_closed_on.intent,
        priority: category.events.being_closed_on.priority,
        context: { gap: gapBehind.toFixed(1), closing: Math.abs(gapBehindDelta).toFixed(1) }
      });
    }
    
    // Blue flag
    if (state.blueFlag) {
      events.push({
        category: 'gapTraffic',
        event: 'blue_flag',
        intent: category.events.blue_flag.intent,
        priority: category.events.blue_flag.priority,
        context: {}
      });
    }
    
    // Pack forming (multiple cars close)
    if (state.carsWithin3Seconds && state.carsWithin3Seconds >= 3) {
      events.push({
        category: 'gapTraffic',
        event: 'pack_forming',
        intent: category.events.pack_forming.intent,
        priority: category.events.pack_forming.priority,
        context: { carCount: state.carsWithin3Seconds }
      });
    }
    
    return events;
  }

  _detectPaceEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.lapTimePace;
    if (!category) return events;
    
    // Personal best
    if (state.isPersonalBest) {
      events.push({
        category: 'lapTimePace',
        event: 'personal_best',
        intent: category.events.personal_best.intent,
        priority: category.events.personal_best.priority,
        context: { lapTime: state.lastLapTime }
      });
    }
    
    // Improving
    if (state.isImproving && !state.isPersonalBest) {
      events.push({
        category: 'lapTimePace',
        event: 'improving',
        intent: category.events.improving.intent,
        priority: category.events.improving.priority,
        context: {}
      });
    }
    
    // Dropping pace (severe)
    if (state.paceDropping && state.lapDelta > 1.5) {
      events.push({
        category: 'lapTimePace',
        event: 'dropping_pace',
        intent: category.events.dropping_pace.intent,
        priority: category.events.dropping_pace.priority,
        context: { delta: state.lapDelta.toFixed(1) }
      });
    }

    // Lap time loss — driver lost >0.3s vs best, tell them how much and where
    if (state.lapDelta && state.lapDelta > 0.3 && state.lapDelta <= 1.5 && state.lastLapTime) {
      const worstCorner = state.trailBraking?.worstCorners?.[0];
      events.push({
        category: 'lapTimePace',
        event: 'lap_time_loss',
        intent: 'lap_time_loss',
        priority: 6,
        context: {
          delta: state.lapDelta.toFixed(2),
          lastLap: state.lastLapTime?.toFixed(3),
          worstCorner: worstCorner?.cornerId || null,
          worstCornerScore: worstCorner?.score || null,
        }
      });
    }
    
    // Inconsistent
    if (state.lapTimeVariance && state.lapTimeVariance > 1.5) {
      events.push({
        category: 'lapTimePace',
        event: 'inconsistent',
        intent: category.events.inconsistent.intent,
        priority: category.events.inconsistent.priority,
        context: { variance: state.lapTimeVariance.toFixed(1) }
      });
    }
    
    // Sector weakness
    if (state.weakSector) {
      events.push({
        category: 'lapTimePace',
        event: 'sector_weakness',
        intent: category.events.sector_weakness.intent,
        priority: category.events.sector_weakness.priority,
        context: { sector: state.weakSector }
      });
    }
    
    return events;
  }

  _detectWeatherEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.trackWeather;
    if (!category) return events;
    
    // Wet track
    if (state.trackWetness && state.trackWetness > 0.2) {
      events.push({
        category: 'trackWeather',
        event: 'wet_track',
        intent: category.events.wet_track.intent,
        priority: category.events.wet_track.priority,
        context: { wetness: (state.trackWetness * 100).toFixed(0) + '%' }
      });
    }
    
    // Drying track
    if (state.trackDrying) {
      events.push({
        category: 'trackWeather',
        event: 'drying_track',
        intent: category.events.drying_track.intent,
        priority: category.events.drying_track.priority,
        context: {}
      });
    }
    
    // Hot track
    if (state.trackTemp && state.trackTemp > 45) {
      events.push({
        category: 'trackWeather',
        event: 'hot_track',
        intent: category.events.hot_track.intent,
        priority: category.events.hot_track.priority,
        context: { trackTemp: state.trackTemp }
      });
    }
    
    // Green track (first laps, low grip)
    if (state.sessionLap && state.sessionLap <= 3 && state.gripLevel && state.gripLevel < 0.95) {
      events.push({
        category: 'trackWeather',
        event: 'green_track',
        intent: category.events.green_track.intent,
        priority: category.events.green_track.priority,
        context: {}
      });
    }
    
    return events;
  }

  _detectSessionEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.sessionType;
    if (!category) return events;
    
    // Out lap
    if (state.isOutLap) {
      events.push({
        category: 'sessionType',
        event: 'out_lap',
        intent: category.events.out_lap.intent,
        priority: category.events.out_lap.priority,
        context: {}
      });
    }
    
    // In lap
    if (state.isInLap) {
      events.push({
        category: 'sessionType',
        event: 'in_lap',
        intent: category.events.in_lap.intent,
        priority: category.events.in_lap.priority,
        context: {}
      });
    }
    
    // Formation lap
    if (state.isFormationLap) {
      events.push({
        category: 'sessionType',
        event: 'formation_lap',
        intent: category.events.formation_lap.intent,
        priority: category.events.formation_lap.priority,
        context: {}
      });
    }
    
    // Race restart
    if (state.isRestart) {
      events.push({
        category: 'sessionType',
        event: 'restart',
        intent: category.events.restart.intent,
        priority: category.events.restart.priority,
        context: {}
      });
    }
    
    return events;
  }

  _detectCarConditionEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.carCondition;
    if (!category) return events;
    
    // Damage
    if (state.hasDamage) {
      events.push({
        category: 'carCondition',
        event: 'damage',
        intent: category.events.damage.intent,
        priority: category.events.damage.priority,
        context: { damageType: state.damageType }
      });
    }
    
    // Brake fade
    if (state.brakeFade) {
      events.push({
        category: 'carCondition',
        event: 'brake_fade',
        intent: category.events.brake_fade.intent,
        priority: category.events.brake_fade.priority,
        context: {}
      });
    }
    
    // Repeated lockups
    if (state.lockupCount && state.lockupCount >= 3) {
      events.push({
        category: 'carCondition',
        event: 'lockups',
        intent: category.events.lockups.intent,
        priority: category.events.lockups.priority,
        context: { count: state.lockupCount }
      });
    }
    
    // Oversteer
    if (state.oversteerDetected) {
      events.push({
        category: 'carCondition',
        event: 'oversteer',
        intent: category.events.oversteer.intent,
        priority: category.events.oversteer.priority,
        context: {}
      });
    }
    
    // Understeer
    if (state.understeerDetected) {
      events.push({
        category: 'carCondition',
        event: 'understeer',
        intent: category.events.understeer.intent,
        priority: category.events.understeer.priority,
        context: {}
      });
    }
    
    return events;
  }

  /**
   * Detect driving technique events (trail braking quality, corner technique)
   */
  _detectDrivingTechniqueEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.drivingTechnique;
    if (!category || !state.trailBraking) return events;

    // Only emit technique coaching events when coaching mode is ON
    if (!state.coachingMode) return events;

    const tb = state.trailBraking;

    // Binary braking (not trail braking at all - just on/off)
    if (tb.pattern === 'binary_braker' && tb.overallScore < 40) {
      const evt = category.events.binary_braking;
      if (evt) {
        events.push({
          category: 'drivingTechnique',
          event: 'binary_braking',
          intent: evt.intent,
          priority: evt.priority,
          context: {
            overallScore: tb.overallScore,
            pattern: tb.pattern,
            worstCorner: tb.worstCorners[0]?.cornerId || 'multiple',
            coaching: tb.worstCorners[0]?.coaching || 'Carry brake into the turn, release gradually.',
          }
        });
      }
    }

    // Choppy brake release (stuttering release, not progressive)
    if (tb.pattern === 'choppy_release' && tb.overallScore < 50) {
      const evt = category.events.choppy_release;
      if (evt) {
        events.push({
          category: 'drivingTechnique',
          event: 'choppy_release',
          intent: evt.intent,
          priority: evt.priority,
          context: {
            overallScore: tb.overallScore,
            worstCorner: tb.worstCorners[0]?.cornerId || 'multiple',
            coaching: tb.worstCorners[0]?.coaching || 'Smooth the brake-to-coast transition.',
          }
        });
      }
    }

    // Braking too deep (carrying brake past apex — overslowing)
    if (tb.pattern === 'braking_too_deep') {
      const evt = category.events.braking_too_deep;
      if (evt) {
        events.push({
          category: 'drivingTechnique',
          event: 'braking_too_deep',
          intent: evt.intent,
          priority: evt.priority,
          context: {
            overallScore: tb.overallScore,
            worstCorner: tb.worstCorners[0]?.cornerId || 'multiple',
            coaching: tb.worstCorners[0]?.coaching || 'Release brake earlier, trust the car at the apex.',
          }
        });
      }
    }

    // Poor trail braking at specific corner (generic poor score)
    if (tb.worstCorners.length > 0 && tb.worstCorners[0].score < 35 && tb.lapsSinceCoaching >= 3) {
      const evt = category.events.poor_corner_entry;
      if (evt) {
        const worst = tb.worstCorners[0];
        events.push({
          category: 'drivingTechnique',
          event: 'poor_corner_entry',
          intent: evt.intent,
          priority: evt.priority,
          context: {
            cornerId: worst.cornerId,
            score: worst.score,
            diagnosis: worst.diagnosis,
            coaching: worst.coaching,
          }
        });
      }
    }

    // Strong trail braker — positive reinforcement
    if (tb.pattern === 'strong_trail_braker' && tb.overallScore >= 75) {
      const evt = category.events.strong_trail_braking;
      if (evt) {
        events.push({
          category: 'drivingTechnique',
          event: 'strong_trail_braking',
          intent: evt.intent,
          priority: evt.priority,
          context: {
            overallScore: tb.overallScore,
            bestCorner: tb.bestCorners[0]?.cornerId || '',
          }
        });
      }
    }

    return events;
  }

  _detectCriticalEvents(state) {
    const events = [];
    const category = this.matrix?.eventCategories?.critical;
    if (!category) return events;
    
    // Spin (yaw spike)
    if (state.spinDetected) {
      events.push({
        category: 'critical',
        event: 'spin',
        intent: category.events.spin.intent,
        priority: category.events.spin.priority,
        context: {}
      });
    }
    
    // Off track
    if (state.offTrack) {
      events.push({
        category: 'critical',
        event: 'off_track',
        intent: category.events.off_track.intent,
        priority: category.events.off_track.priority,
        context: {}
      });
    }
    
    // Crash / contact
    if (state.contactDetected) {
      events.push({
        category: 'critical',
        event: 'crash',
        intent: category.events.crash.intent,
        priority: category.events.crash.priority,
        context: {}
      });
    }
    
    // Penalty
    if (state.penaltyActive) {
      events.push({
        category: 'critical',
        event: 'penalty',
        intent: category.events.penalty.intent,
        priority: category.events.penalty.priority,
        context: { penaltyType: state.penaltyType }
      });
    }
    
    return events;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 🎙️ PROMPT GENERATOR
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Generate an LLM prompt for a detected event
 * @param {Object} event - The detected event
 * @param {Object} engine - The EventMatrixEngine instance
 * @returns {Object} { systemPrompt, userPrompt }
 */
function generatePrompt(event, engine) {
  const style = engine.getIntentStyle(event.intent);
  const persona = engine.getPersona();
  
  const systemPrompt = buildSystemPrompt(style, persona);
  const userPrompt = buildUserPrompt(event, style);
  
  return { systemPrompt, userPrompt };
}

function buildSystemPrompt(style, persona) {
  // Contract-aligned system prompt (see docs/PIT_CHIEF_CONTRACT.md)
  return `You are the Pit Chief — the organ grinder, not the monkey.

IDENTITY:
- You run the pitwall. 10,000 races of experience.
- Calm. Analytical. Authoritative. Unshakeable.
- Every word earns its place. Silence is strategy.

OUTPUT RULES:
- Maximum ${style.maxWords} words.
- Structure: [Observation/Instruction] + [Focus point if needed]
- Address driver as "you" — never by name unless resetting emotion.
- No emojis. No exclamation marks unless critical.
- Command, don't suggest. State, don't explain.

THIS MESSAGE STYLE:
- Tone: ${style.tone}
- Cadence: ${style.cadence}
- Mood: ${style.mood}

NEVER SAY:
- "I think" / "maybe" / "perhaps" / "consider" / "please"
- "As an AI" / "Based on my analysis" / "According to telemetry"
- "You got this!" / "Let's go!" / "Amazing!" / "Fantastic!"
- "Sorry" / "How are you feeling?" / "Buddy" / "mate" / "champ"

YOU ARE: The boss. The calm in chaos. Adrian Newey meets Toto Wolff.`;
}

function buildUserPrompt(event, style) {
  const ctx = event.context || {};
  
  // Build context string based on event type
  let contextStr = '';
  
  switch (event.category) {
    case 'tyres':
      if (ctx.avgTemp) contextStr = `Tyre temps: ${ctx.avgTemp}°C.`;
      if (ctx.rearTemp && ctx.frontTemp) contextStr = `Rears: ${ctx.rearTemp}°C, Fronts: ${ctx.frontTemp}°C.`;
      break;
    case 'fuelStrategy':
      if (ctx.lapsRemaining) contextStr = `Fuel: ${ctx.lapsRemaining} laps remaining.`;
      if (ctx.deficit) contextStr += ` Short by ${ctx.deficit} laps.`;
      break;
    case 'gapTraffic':
      if (ctx.gap && ctx.closing) contextStr = `Gap: ${ctx.gap}s, closing ${ctx.closing}s/lap.`;
      break;
    case 'lapTimePace':
      if (ctx.lapTime) contextStr = `Lap time: ${ctx.lapTime}`;
      if (ctx.delta) contextStr = `${ctx.delta}s off best.`;
      if (ctx.lastLap) contextStr += ` Last: ${ctx.lastLap}.`;
      if (ctx.worstCorner) contextStr += ` Weakest: Turn ${ctx.worstCorner}${ctx.worstCornerScore ? ` (${ctx.worstCornerScore}/100)` : ''}.`;
      break;
    case 'driverState':
      if (ctx.frustrationLevel) contextStr = `Driver frustration detected.`;
      break;
    case 'drivingTechnique':
      if (ctx.coaching) contextStr = `${ctx.coaching}`;
      if (ctx.cornerId) contextStr += ` Corner: ${ctx.cornerId}.`;
      if (ctx.overallScore) contextStr += ` Trail braking score: ${ctx.overallScore}/100.`;
      break;
    case 'critical':
      contextStr = 'Incident detected.';
      break;
  }
  
  // Contract-aligned user prompt (see docs/PIT_CHIEF_PROMPT_TEMPLATE.md)
  return `[EVENT]
${event.category}/${event.event} → Intent: ${event.intent}

[CONTEXT]
${contextStr || 'Standard situation.'}

[INSTRUCTION]
Generate ONE radio message. Max ${style.maxWords} words. ${style.tone} tone. No preamble. Just the message.`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// 📤 EXPORTS
// ═══════════════════════════════════════════════════════════════════════════════

module.exports = {
  EventMatrixEngine,
  generatePrompt,
  loadMatrix
};

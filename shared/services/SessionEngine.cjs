/**
 * SessionEngine - Centralized context management for the Cathedral
 * 
 * Owns the logic, uses the context. This is the only place that updates
 * IRacingSessionContext. The iracing-adapter.js calls SessionEngine methods.
 * 
 * Responsibilities:
 * - Accept raw telemetry frames from iracing-adapter.js
 * - Detect lap start/end, session changes, incidents
 * - Maintain lap ring buffer and best lap tracking
 * - Emit throttled events for UI consumption
 */

const IRacingSessionContext = require('./IRacingSessionContext.cjs');
const LapScorer = require('./LapScorer.cjs');
const styleClassifier = require('./DrivingStyleClassifier.cjs');
const racecraftClassifier = require('./RacecraftClassifier.cjs');
const persistenceService = require('./PersistenceService.cjs');
const HardwareTier = require('./HardwareTier.cjs');
const ffbMonitor = require('./FFBMonitor.cjs');
const driverSkillEngine = require('./DriverSkillEngine.cjs');
const progressionEngine = require('./ProgressionEngine.cjs');
const NarrativeEngine = require('./NarrativeEngine.cjs');
const trainingPlanGenerator = require('./TrainingPlanGenerator.cjs');
const historicalArchiver = require('./HistoricalArchiver.cjs');
const EventEmitter = require('events');
const backendEmitter = require('./backendEmitter.cjs');

// Max laps to keep in ring buffer
const MAX_LAP_HISTORY = 10;

class SessionEngine extends EventEmitter {
  constructor() {
    super();

    // Lap detection state
    this._previousLapNum = null;
    this._previousLapDistPct = 0;
    this._lapStartTime = null;
    this._currentSessionId = null;
    this._currentLapFrames = []; // Buffer for the current lap
    this._lastProcessedSector = undefined;
    this._currentLapSectors = [];
    this.observerActive = false; // "Silent Observer" state link
    this._initialized = false; // Prevent false state transitions on first frame

    // Triple-Intake Persistent State
    this._lastAuxData = {};
    this._lastHardwareData = null;

    // Throttle timers
    this._lastFrameEmit = 0;
    this._lastContextEmit = 0;

    // Throttle settings (ms)
    this.FRAME_EMIT_RATE = 33;    // ~30Hz for live gauges
    this.CONTEXT_EMIT_RATE = 200; // 5Hz for session context

    // 🧠 Racing Intelligence (Heuristics)
    this.heuristics = require('./cathedral_heuristics.json');

    console.log('[SessionEngine] Initialized');

    // Gen 2: Listen for playbook matches to update context
    backendEmitter.on('analysis:playbookMatched', (playbook) => {
      const ctx = IRacingSessionContext;
      ctx.driver.playbook = playbook;
    });

    // Phase 12: Load hardware identity into context
    this._loadRigProfile();
  }

  async _loadRigProfile() {
    try {
      const profile = await HardwareTier.getHardwareProfile();
      IRacingSessionContext.rigProfile = {
        rigId: profile.rigId,
        rank: profile.rank,
        pcTier: profile.pcTier,
        gearTier: profile.gearTier,
        confidence: profile.confidence
      };
      console.log(`[SessionEngine] 🔱 Rig Profile Loaded: ${profile.rank} (Gear Tier ${profile.gearTier})`);
    } catch (e) {
      console.error('[SessionEngine] Error finalizing skill profile:', e.message);
    }
  }

  /**
   * Calculate evolution and generate a training plan
   */
  async _updateProgressionPlan(ctx, snapshot) {
    if (!snapshot) return;

    try {
      const driverId = ctx.driver.driverId.toString();

      // 1. Analyze longitudinal growth
      const evolution = await progressionEngine.analyzeEvolution(driverId);

      // 2. Generate training plan
      const plan = trainingPlanGenerator.generatePlan(snapshot, 'perfectionist');

      if (evolution || plan) {
        const update = {
          evolution,
          plan,
          timestamp: new Date().toISOString()
        };

        this.emit('driver:progressionUpdate', update);
        backendEmitter.emit('driver:progressionUpdate', update);
        // Generate a narrative for the driver based on this progression payload
        NarrativeEngine.generateAndStore(ctx.driver.driverId.toString(), null, update).catch(e => console.error('[SessionEngine] Narrative error:', e.message));

        console.log(`[SessionEngine] Progression Calculated: ${evolution ? 'Delta Found' : 'First Run'} | Plan: ${plan?.summary}`);
      }
    } catch (e) {
      console.error('[SessionEngine] Error updating progression plan:', e.message);
    }
  }

  /**
   * Main entry point - called by iracing-adapter.js on every poll (~60Hz)
   * @param {Object} frame - Raw telemetry frame from shared memory
   * @param {Object} hardwareOverlay - Optional hardware overlay from Moza adapter
   */
  updateFromTelemetry(frame, hardwareOverlay = null) {
    if (!frame) return;

    const now = Date.now();
    const ctx = IRacingSessionContext;

    // --- TRIPLE-INTAKE: Handle Source Prioritization ---
    const source = frame.meta?.source || 'game';

    // 1. If SimHub (Auxiliary), update cache and return (or continue if delta needed)
    if (source === 'simhub') {
      this._lastAuxData = {
        delta: frame.live?.delta,
        timing: frame.timing,
        meta: frame.meta
      };
      // Update context delta immediately if SimHub is the primary provider of "bullshit"
      if (this._lastAuxData.delta !== undefined) {
        ctx.live.delta = this._lastAuxData.delta;
      }
      // Don't process a full "game frame" logic for SimHub-only packets
      // to avoid double-counting laps or frames.
      return;
    }

    // 2. Merge Hardware and SimHub into the Primary (Game) frame
    if (hardwareOverlay) {
      this._lastHardwareData = hardwareOverlay;
    }

    if (this._lastHardwareData) {
      frame = this._mergeHardwareOverlay(frame, this._lastHardwareData);
    }

    if (this._lastAuxData) {
      frame = this._mergeAuxOverlay(frame, this._lastAuxData);
    }

    // --- 🟥 REPLAY FIREWALL (Cathedral Protection) ---
    // If this is a replay frame, skip all live session logic
    if (frame.flags?.isReplay) {
      // Optional: maintain separate replay context for visualization
      // For now, we simply return to prevent replay pollution
      return;
    }

    // --- UPDATE SESSION LABELS (Cathedral Standard) ---
    if (frame.session) {
      ctx.session.trackName = frame.session.trackName || ctx.session.trackName;
      ctx.session.carName = frame.session.carName || ctx.session.carName;
      ctx.driver.driverId = frame.session.driverId || ctx.driver.driverId;
      ctx.driver.name = frame.session.driverName || ctx.driver.name;
    }

    // Buffer frame for analysis
    this._currentLapFrames.push(frame);

    // --- UPDATE LIVE TELEMETRY ---
    this._updateLive(frame, ctx);
    this._detectSectorCompletion(frame, ctx);

    // --- LAP DETECTION ---
    this._detectLapCompletion(frame, ctx, now);

    // --- UPDATE STINT ---
    this._updateStint(frame, ctx);

    // --- UPDATE FLAGS ---
    this._updateFlags(frame, ctx);

    // --- UPDATE METADATA ---
    ctx.meta.lastUpdated = now;

    // --- FFB ANALYSIS ---
    this._analyzeFFB(frame, ctx);

    // --- EMIT THROTTLED EVENTS ---
    this._emitThrottledFrame(now);
    this._emitThrottledContext(now);
  }

  /**
   * Merge hardware overlay into game frame (Dual-Intake)
   */
  _mergeHardwareOverlay(frame, hardware) {
    return {
      ...frame,
      hardware: {
        source: hardware.source,
        steeringAngle: hardware.steeringAngle,
        steeringVelocity: hardware.steeringVelocity,
        steeringAcceleration: hardware.steeringAcceleration,
        throttleRaw: hardware.throttleRaw,
        brakeRaw: hardware.brakeRaw,
        clutchRaw: hardware.clutchRaw,
        gear: hardware.gear
      },
      inputDelta: this._calculateInputDelta(frame, hardware)
    };
  }

  /**
   * Merge SimHub auxiliary data into game frame
   */
  _mergeAuxOverlay(frame, aux) {
    if (!aux) return frame;

    return {
      ...frame,
      live: {
        ...frame.live,
        delta: aux.delta !== undefined ? aux.delta : frame.live?.delta
      },
      aux: {
        source: 'simhub',
        timing: aux.timing,
        meta: aux.meta
      }
    };
  }

  /**
   * Calculate input delta between game and hardware
   */
  _calculateInputDelta(frame, hardware) {
    const delta = {};
    const car = frame.carState || {};

    if (car.throttle != null && hardware.throttleRaw != null) {
      delta.throttle = Math.abs(car.throttle - hardware.throttleRaw);
    }
    if (car.brake != null && hardware.brakeRaw != null) {
      delta.brake = Math.abs(car.brake - hardware.brakeRaw);
    }
    if (car.gear != null && hardware.gear != null) {
      delta.gear = car.gear !== hardware.gear;
    }

    return delta;
  }

  /**
   * Update session info from YAML parse
   * Called when iRacing session info changes (new session, car/track change)
   */
  updateSessionInfo(sessionInfo) {
    if (!sessionInfo) return;

    const ctx = IRacingSessionContext;
    const newSessionId = sessionInfo.SessionID || sessionInfo.SubSessionID || `${Date.now()}`;

    // Detect session change
    if (this._currentSessionId && this._currentSessionId !== newSessionId) {
      this._onSessionChange(newSessionId, ctx);
    }
    this._currentSessionId = newSessionId;

    // Phase 13: Reset FFB monitor on session change
    ffbMonitor.reset();

    // Update session block (support both uppercase and lowercase field names)
    ctx.session.sessionId = newSessionId;
    ctx.session.trackId = sessionInfo.TrackID || sessionInfo.trackId || ctx.session.trackId;
    ctx.session.trackName = sessionInfo.TrackName || sessionInfo.trackName || ctx.session.trackName;
    ctx.session.trackLength = sessionInfo.TrackLength || sessionInfo.trackLength || ctx.session.trackLength;
    ctx.session.carId = sessionInfo.CarID || sessionInfo.carId || ctx.session.carId;
    ctx.session.carName = sessionInfo.CarName || sessionInfo.carName || ctx.session.carName;
    ctx.session.carClass = sessionInfo.CarClassShortName || sessionInfo.carClass || ctx.session.carClass;
    ctx.session.sessionType = sessionInfo.SessionType || sessionInfo.sessionType || ctx.session.sessionType;

    // Weather if available
    if (sessionInfo.WeatherInfo) {
      ctx.session.weather.trackTemp = sessionInfo.WeatherInfo.TrackTemp || null;
      ctx.session.weather.airTemp = sessionInfo.WeatherInfo.AirTemp || null;
    }

    this.emit('session:info', { sessionId: newSessionId, sessionInfo });
    console.log(`[SessionEngine] Session: ${ctx.session.trackName} | ${ctx.session.carName}`);
  }

  _analyzeFFB(frame, ctx) {
    const rigProfile = ctx.rigProfile;
    const result = ffbMonitor.analyzeFrame(frame, rigProfile);

    if (result && result.isClipping) {
      this.emit('telemetry:ffb:clipping', result);
      backendEmitter.emit('telemetry:ffb:clipping', result);
    }
  }

  /**
   * Set driver profile (from iRacing OAuth or API)
   */
  async setDriverProfile(profile) {
    const ctx = IRacingSessionContext;
    const custId = profile.custId || profile.iRacingId || null;

    ctx.driver.driverId = custId;
    ctx.driver.name = profile.name || profile.displayName || null;
    ctx.driver.iRating = profile.iRating || profile.primaryIRating || null;
    ctx.driver.license = profile.license || null;
    ctx.driver.safetyRating = profile.safetyRating || null;

    if (custId) {
      console.log(`[SessionEngine] Loading historical profile for ${custId}...`);
      const historicalProfile = await persistenceService.getProfile(custId.toString());
      if (historicalProfile) {
        ctx.driver.history = {
          avgOverallScore: Math.round(historicalProfile.stats.avgOverallScore),
          bestOverallScore: Math.round(historicalProfile.stats.bestOverallScore),
          totalLaps: historicalProfile.stats.totalLaps,
          archetype: historicalProfile.style.archetype
        };
        console.log(`[SessionEngine] Loaded ${historicalProfile.stats.totalLaps} laps of memory for ${ctx.driver.name}.`);
      }
    }

    this.emit('driver:updated', ctx.driver);
  }

  /**
   * Set driver identity (preferred name & gender)
   */
  setDriverIdentity(identity = {}) {
    const ctx = IRacingSessionContext;
    if (identity.driverName) ctx.driver.preferredName = identity.driverName;
    if (identity.gender) ctx.driver.gender = identity.gender;
    console.log(`[SessionEngine] 🪪 Driver Identity Updated: ${ctx.driver.preferredName} (${ctx.driver.gender})`);
  }

  /**
   * Set coaching mode
   */
  setCoachingMode(mode) {
    if (['full', 'targeted', 'minimal'].includes(mode)) {
      IRacingSessionContext.driver.coachingMode = mode;
      this.emit('coaching:mode', mode);
    }
  }

  /**
   * Update analysis results (called by analysis engine)
   */
  updateAnalysis(lapNumber, analysisResult) {
    const ctx = IRacingSessionContext;

    // Find the lap in history and attach analysis
    const lap = ctx.lap.lastNLaps.find(l => l.lapNumber === lapNumber);
    if (lap) {
      lap.drivingScore = analysisResult.score || null;
      lap.classification = analysisResult.classification || null;
      lap.aiSummary = analysisResult.summary || null;
    }

    // Also update lastCompletedLap if it matches
    if (ctx.lap.lastCompletedLap && ctx.lap.lastCompletedLap.lapNumber === lapNumber) {
      ctx.lap.lastCompletedLap.drivingScore = analysisResult.score || null;
      ctx.lap.lastCompletedLap.classification = analysisResult.classification || null;
      ctx.lap.lastCompletedLap.aiSummary = analysisResult.summary || null;
    }

    this.emit('analysis:updated', { lapNumber, result: analysisResult });
  }

  /**
   * Get current context snapshot (for IPC handle)
   */
  getContext() {
    return JSON.parse(JSON.stringify(IRacingSessionContext));
  }

  /**
   * Reset on disconnect
   */
  reset() {
    const ctx = IRacingSessionContext;
    ctx.live.speed = 0;
    ctx.live.onTrack = false;
    this._previousLapNum = null;
    this._currentLapFrames = [];
    this.emit('session:reset');
    this._initialized = false;
    console.log('[SessionEngine] Reset');
  }

  // ================================================
  // PRIVATE METHODS
  // ================================================

  _updateLive(frame, ctx) {
    const car = frame.carState || {};
    const pos = frame.position || {};
    const flags = frame.flags || {};

    ctx.live.speed = car.speedKph || 0;
    ctx.live.gear = car.gear || 0;
    ctx.live.rpm = car.rpm || 0;
    ctx.live.throttle = car.throttle || 0;
    ctx.live.brake = car.brake || 0;
    ctx.live.clutch = car.clutch || 0;
    ctx.live.steering = car.steeringAngle || 0;
    ctx.live.lapDistPct = pos.lapDistPct || 0;
    const wasInPits = ctx.live.inPits;
    ctx.live.onTrack = flags.onTrack ?? false;
    ctx.live.inPits = flags.isInPit ?? false;
    ctx.live.isReplay = flags.isReplay ?? false;
    ctx.signals = frame.signals || {};

    // --- GEN 2: OBSERVER LINK ---

    // Guard: Don't trigger events on the very first frame sync
    if (!this._initialized) {
      this._initialized = true;
      return;
    }

    // Detect Pit Exit (Transition from true -> false)
    if (wasInPits && !ctx.live.inPits) {
      this.observerActive = true;
      console.log('[SessionEngine] 👁️ Observer Link Established (Pit Exit)');
      // 🔇 Emit event for VoiceCoach to handle (not direct voice:speak to avoid duplicates)
      backendEmitter.emit('observer:link-established', {
        message: "I'll keep an eye on the telemetry, you focus on getting us clean data."
      });
    }

    // Detect Pit Entry (Transition from false -> true)
    if (!wasInPits && ctx.live.inPits) {
      this.observerActive = false;
      console.log('[SessionEngine] 🔌 Observer Link Severed (Pit Entry)');
      backendEmitter.emit('observer:link-severed');
    }

    // Delta to best (if available from iRacing)
    if (frame.timing && typeof frame.timing.lapDeltaToOptimalLap === 'number') {
      ctx.live.delta = frame.timing.lapDeltaToOptimalLap;
    }

    if (frame.timestampSim) {
      ctx.session.simTime = frame.timestampSim;
    }

    // Simple Apex Tracking (Peak steering angle above 30 degrees)
    const steer = Math.abs(ctx.live.steering);
    if (steer > 0.5 && (!ctx.session.lastApexDistPct || Math.abs(ctx.live.lapDistPct - ctx.session.lastApexDistPct) > 0.1)) {
      ctx.session.lastApexDistPct = ctx.live.lapDistPct;
    }

    // Gen 2 Phase 10: Racecraft Context Tracking
    if (frame.racecraft && frame.racecraft.combat.inTraffic) {
      ctx.lap.combatBuffer.push(frame);
    }
  }

  _detectLapCompletion(frame, ctx, now) {
    const pos = frame.position || {};
    const newLapNum = pos.lap;

    if (typeof newLapNum !== 'number') return;

    // Update current lap info
    ctx.lap.currentLap = newLapNum;

    // Get current lap time from iRacing
    if (frame.timing && typeof frame.timing.currentLapTime === 'number') {
      ctx.lap.currentLapTime = frame.timing.currentLapTime * 1000; // convert to ms
    }

    // Detect lap completion: lap number increased
    if (this._previousLapNum !== null && newLapNum > this._previousLapNum) {
      // Additional check: make sure laps are sequential (handle race restarts)
      if (newLapNum === this._previousLapNum + 1) {
        this._onLapComplete(this._previousLapNum, frame, ctx, now);
      }
    }

    this._previousLapNum = newLapNum;
    this._previousLapDistPct = ctx.live.lapDistPct;
  }

  _detectSectorCompletion(frame, ctx) {
    const timing = frame.timing || {};
    const signals = frame.signals || {};

    // Some sims use frame.timing.currentSector (0-indexed), others frame.signals.sector
    const currentSector = timing.currentSector !== undefined ? timing.currentSector : signals.sector;

    if (this._lastProcessedSector !== undefined && currentSector !== this._lastProcessedSector) {
      const sectorIndex = this._lastProcessedSector;
      const lastSectorTime = (timing.lastSectorTime || signals.lastSectorTime || 0) * 1000;

      if (lastSectorTime > 0 && sectorIndex >= 0) {
        this._onSectorComplete(sectorIndex, lastSectorTime, ctx);
      }
    }
    this._lastProcessedSector = currentSector;
  }

  _onSectorComplete(index, time, ctx) {
    this._currentLapSectors[index] = time;

    const isPurple = !ctx.lap.bestSectors[index] || time < ctx.lap.bestSectors[index];
    if (isPurple) {
      ctx.lap.bestSectors[index] = time;
    }

    const sectorData = {
      sectorIndex: index,
      sectorTime: time,
      isPurple,
      isPersonalBest: isPurple || time < (this._getReferenceSector(index, ctx) || Infinity)
    };

    console.log(`[SessionEngine] Sector ${index + 1} Complete: ${(time / 1000).toFixed(3)}s ${isPurple ? '💜' : ''}`);
    backendEmitter.emit('telemetry:sectorCompleted', sectorData);
  }

  _getReferenceSector(index, ctx) {
    // Return best sector from best lap if available
    if (ctx.lap.bestLap && ctx.lap.bestLap.sectors) {
      return ctx.lap.bestLap.sectors[index];
    }
    return null;
  }

  _onLapComplete(lapNumber, frame, ctx, now) {
    // Get lap time from iRacing's LastLapTime if available
    let lapTime = null;
    if (frame.timing && typeof frame.timing.lastLapTime === 'number') {
      lapTime = frame.timing.lastLapTime * 1000; // convert to ms
    } else {
      lapTime = ctx.lap.currentLapTime;
    }

    // Calculate driving scores with hardware context
    const drivingScore = LapScorer.scoreLap(this._currentLapFrames, ctx, ctx.rigProfile);

    // Build LapSummary
    const lapSummary = {
      lapNumber,
      lapTime,
      sectors: [...this._currentLapSectors],
      incidents: ctx.flags.incidentsThisLap || 0,
      fuelUsed: this._calculateFuelUsed(ctx),
      tyreSet: ctx.stint.tyreSet,
      timestamp: now,
      drivingScore: drivingScore,
      ffbHealth: ffbMonitor.getLapSummary(),
      ffbAdvice: ffbMonitor.getAdvice(ctx.rigProfile)
    };

    // Classify driving style
    const styleResult = styleClassifier.classify(this._currentLapFrames, drivingScore);
    if (styleResult && styleResult.style !== 'unknown') {
      ctx.driver.style = styleResult;
      console.log(`[SessionEngine] Driver Style Classified: ${styleResult.style} (${styleResult.confidence * 100}% confidence)`);
    }

    // Persistent archival
    if (ctx.driver.driverId) {
      persistenceService.saveLapSummary(ctx.driver.driverId.toString(), lapSummary);

      // Gen 2 Phase 10: Racecraft Classification
      const racecraftResult = racecraftClassifier.classify(ctx.lap.combatBuffer);
      ctx.driver.racecraftState = {
        ...racecraftResult,
        pressure: (ctx.lap.combatBuffer.length > 0) ? ctx.lap.combatBuffer[ctx.lap.combatBuffer.length - 1].racecraft.pressure : 'low'
      };


      if (styleResult && styleResult.style !== 'unknown') {
        persistenceService.updateStyle(ctx.driver.driverId.toString(), styleResult);

        // Improvement Delta detection
        const history = ctx.driver.history;
        if (history && history.totalLaps > 5) {
          const currentRelScore = lapSummary.drivingScore?.overall || 0;
          const delta = currentRelScore - history.avgOverallScore;

          if (delta > 5) {
            console.log(`[SessionEngine] Improvement Detected! Delta: +${delta.toFixed(1)}`);
            this.emit('driver:improvement', {
              type: 'overall_score',
              delta,
              current: currentRelScore,
              average: history.avgOverallScore
            });
          }
        }
      }
    }

    // Update last completed lap
    ctx.lap.lastCompletedLap = lapSummary;
    ctx.lap.totalLapsComplete++;
    ctx.meta.lastLapCompleteTime = now;

    // Add to ring buffer
    ctx.lap.lastNLaps.unshift(lapSummary);
    if (ctx.lap.lastNLaps.length > MAX_LAP_HISTORY) {
      ctx.lap.lastNLaps.pop();
    }

    // Update best lap if this is faster (and valid)
    if (lapTime && lapTime > 10000) { // Ignore sub-10s laps as invalid
      if (!ctx.lap.bestLap || lapTime < ctx.lap.bestLap.lapTime) {
        ctx.lap.bestLap = { ...lapSummary };
        console.log(`[SessionEngine] 🏆 New best lap: ${(lapTime / 1000).toFixed(3)}s`);
      }
    }

    // Reset incidents counter for next lap
    ctx.flags.incidentsThisLap = 0;

    // Update stint laps
    ctx.stint.stintLaps++;

    // Reset frame buffer and FFB for next lap
    ctx.lap.combatBuffer = [];
    this._currentLapFrames = [];
    this._currentLapSectors = [];
    this._lastProcessedSector = undefined;
    ffbMonitor.reset();

    // Emit lap complete event
    this.emit('lap:complete', lapSummary);
    backendEmitter.emit('telemetry:lapCompleted', lapSummary);

    // 🏛️ HISTORICAL ARCHIVER: Store full semantic record
    historicalArchiver.handleLapCompleted({
      sessionId: ctx.session.sessionId,
      source: frame.source || 'unknown',
      driverId: ctx.driver.driverId,
      driverName: ctx.driver.name,
      session: {
        trackName: ctx.session.trackName,
        carName: ctx.session.carName,
        driverId: ctx.driver.driverId,
        driverName: ctx.driver.name
      },
      lapNumber,
      lapTime,
      drivingScore,
      timestamp: now,
      frames: this._currentLapFrames, // Full signal buffer
      flags: frame.flags
    }).catch(err => {
      console.error('[SessionEngine] Failed to archive lap:', err.message);
    });

    console.log(`[SessionEngine] ✅ Lap ${lapNumber} complete: ${(lapTime / 1000).toFixed(3)}s | Score: ${drivingScore.overall}`);

    // Update skill profile per lap for live HUD feedback
    this._finalizeSkillProfile(ctx);

    // --- 🛞 Cathedral Strategy: Tire Pressure Deviation ---
    this._trackTirePressures(this._currentLapFrames, ctx);
  }

  _trackTirePressures(frames, ctx) {
    if (!frames || frames.length === 0) return;

    // Filter frames where the car is actually moving and on track
    const validFrames = frames.filter(f => f.carState?.speedKph > 50 && f.flags?.onTrack);
    if (validFrames.length === 0) return;

    const aggregate = { LF: 0, RF: 0, LR: 0, RR: 0 };
    validFrames.forEach(f => {
      if (f.signals?.tirePressures) {
        aggregate.LF += f.signals.tirePressures[0] || 0;
        aggregate.RF += f.signals.tirePressures[1] || 0;
        aggregate.LR += f.signals.tirePressures[2] || 0;
        aggregate.RR += f.signals.tirePressures[3] || 0;
      }
    });

    const count = validFrames.length;
    const avgHot = {
      LF: aggregate.LF / count,
      RF: aggregate.RF / count,
      LR: aggregate.LR / count,
      RR: aggregate.RR / count
    };

    // Store in context for the Resolver to pick up
    ctx.stint.avgHotPressures = avgHot;

    // Calculate deviation if ideals are known (placeholder ideals for now)
    const idealHot = 2.0; // Bar (Example)
    ctx.stint.pressureDeviations = {
      LF: idealHot - avgHot.LF,
      RF: idealHot - avgHot.RF,
      LR: idealHot - avgHot.LR,
      RR: idealHot - avgHot.RR
    };
  }

  _onSessionChange(newSessionId, ctx) {
    console.log(`[SessionEngine] Session change: ${this._currentSessionId} -> ${newSessionId}`);

    this._finalizeSkillProfile(ctx);

    // Reset context to blank state for new session
    ctx.reset();

    // Re-applysessionId (as it was just cleared by reset)
    ctx.session.sessionId = newSessionId;

    this._previousLapNum = null;
    this._lapStartTime = null;
    this._currentLapFrames = [];

    this.emit('session:change', newSessionId);
  }

  _updateStint(frame, ctx) {
    // Update fuel level
    if (frame.raw && typeof frame.raw.fuel === 'number') {
      ctx.stint.fuelNow = frame.raw.fuel;

      // Set initial fuel if not set
      if (ctx.stint.fuelStart === null && ctx.stint.fuelNow > 0) {
        ctx.stint.fuelStart = ctx.stint.fuelNow;
      }
    }

    // --- ⛽ Cathedral Strategy: Fuel Refill Formula ---
    if (ctx.stint.fuelStart !== null && ctx.stint.fuelNow !== null && ctx.lap.totalLapsComplete > 0) {
      const lapsDone = ctx.stint.stintLaps || 1;
      const fuelUsed = ctx.stint.fuelStart - ctx.stint.fuelNow;
      const avgConsumption = fuelUsed / lapsDone;

      const remainingLaps = ctx.lap.remainingSessionLaps || 0;
      const safetyLaps = this.heuristics.SessionEngine.Fuel.SafetyLapsDefault;

      const fuelNeeded = (remainingLaps + safetyLaps) * avgConsumption;
      ctx.stint.fuelRefillTarget = Math.max(0, fuelNeeded - ctx.stint.fuelNow);
    }
  }

  _updateFlags(frame, ctx) {
    // Track incidents if iRacing provides them
    if (frame.raw && typeof frame.raw.incidentCount === 'number') {
      const newCount = frame.raw.incidentCount;
      if (newCount > ctx.flags.incidentCount) {
        ctx.flags.incidentsThisLap += (newCount - ctx.flags.incidentCount);
      }
      ctx.flags.incidentCount = newCount;
    }

    // Session flags (if available)
    if (frame.flags) {
      // These would need to be read from iRacing flag variables
      // For now, leave as false until we add those reads
    }
  }

  _calculateFuelUsed(ctx) {
    if (ctx.stint.fuelStart !== null && ctx.stint.fuelNow !== null) {
      return Math.max(0, ctx.stint.fuelStart - ctx.stint.fuelNow);
    }
    return null;
  }

  _emitThrottledFrame(now) {
    if (now - this._lastFrameEmit >= this.FRAME_EMIT_RATE) {
      // Emit minimal payload for UI gauges
      this.emit('telemetry:frame', {
        speed: IRacingSessionContext.live.speed,
        gear: IRacingSessionContext.live.gear,
        rpm: IRacingSessionContext.live.rpm,
        throttle: IRacingSessionContext.live.throttle,
        brake: IRacingSessionContext.live.brake,
        clutch: IRacingSessionContext.live.clutch,
        steering: IRacingSessionContext.live.steering,
        lapDistPct: IRacingSessionContext.live.lapDistPct,
        delta: IRacingSessionContext.live.delta,
        onTrack: IRacingSessionContext.live.onTrack,
        inPits: IRacingSessionContext.live.inPits,
        currentLap: IRacingSessionContext.lap.currentLap,
        currentLapTime: IRacingSessionContext.lap.currentLapTime,
      });
      this._lastFrameEmit = now;
    }
  }

  _emitThrottledContext(now) {
    if (now - this._lastContextEmit >= this.CONTEXT_EMIT_RATE) {
      this.emit('session:context', this.getContext());
      this._lastContextEmit = now;
    }
  }

  /**
   * Finalize skill profile for the stint/session
   */
  _finalizeSkillProfile(ctx) {
    if (!ctx || !ctx.lap?.lastNLaps || ctx.lap.lastNLaps.length < 1) return;

    try {
      const input = {
        driverId: ctx.driver.driverId.toString(),
        rigId: ctx.rigProfile?.rigId,
        laps: ctx.lap.lastNLaps,
        rigContext: {
          gearTier: ctx.rigProfile?.gearTier,
          pcTier: ctx.rigProfile?.pcTier,
          torqueNm: ctx.rigProfile?.wheelbase?.torqueNm,
          pedalTech: ctx.rigProfile?.pedals?.tech
        }
      };

      const snapshot = driverSkillEngine.calculateSkillProfile(input);
      if (snapshot) {
        snapshot.sessionLaps = ctx.lap.totalLapsComplete;
        ctx.driver.skillProfile = snapshot; // Sync to context
        persistenceService.saveSkillSnapshot(ctx.driver.driverId.toString(), snapshot);

        // Phase 15: Progression & Training
        this._updateProgressionPlan(ctx, snapshot);

        this.emit('driver:skillUpdated', snapshot);
        backendEmitter.emit('driver:skillUpdated', snapshot);

        console.log(`[SessionEngine] Skill Profile Finalized: ${snapshot.archetype} (${snapshot.confidence.toFixed(0)}% confidence)`);
      }
    } catch (e) {
      console.error('[SessionEngine] Error finalizing skill profile:', e.message);
    }
  }

  /**
   * Calculate evolution and generate a training plan
   */
  async _updateProgressionPlan(ctx, snapshot) {
    if (!snapshot) return;

    try {
      const driverId = ctx.driver.driverId.toString();

      // 1. Analyze longitudinal growth
      const evolution = await progressionEngine.analyzeEvolution(driverId);

      // 2. Generate training plan
      const plan = trainingPlanGenerator.generatePlan(snapshot, 'perfectionist');

      // 3. Check for milestones
      const unlockedMilestones = progressionEngine.checkMilestones(snapshot, ctx);

      if (evolution || plan || unlockedMilestones.length > 0) {
        const update = {
          evolution,
          plan,
          unlockedMilestones,
          timestamp: new Date().toISOString()
        };

        this.emit('driver:progressionUpdate', update);
        backendEmitter.emit('driver:progressionUpdate', update);

        console.log(`[SessionEngine] Progression Calculated: ${evolution ? 'Delta Found' : 'First Run'} | Plan: ${plan?.summary}`);
      }
    } catch (e) {
      console.error('[SessionEngine] Error updating progression plan:', e.message);
    }
  }
}

// Singleton instance
const sessionEngine = new SessionEngine();

module.exports = sessionEngine;

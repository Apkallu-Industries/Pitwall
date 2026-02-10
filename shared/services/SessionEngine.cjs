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
const legendEngine = require('./LegendEngine.cjs');
const cornerPerformanceService = require('./CornerPerformanceService.cjs');
const weatherAdvisoryService = require('./WeatherAdvisoryService.cjs');
const gripModelService = require('./GripModelService.cjs');
const CornerAnalyzer = require('./CornerAnalyzer.cjs');
const { emitCornerDiagnostics } = require('./CornerDiagnostics.cjs');
const outlapCoachService = require('./OutlapCoachService.cjs');
const { analyzeTrailBrakingForLap, summarizeTrailBraking } = require('./TrailBrakingAnalyzer.cjs');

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
    this._currentLapSectors = [0, 0, 0];
    this._sectorSplitTimes = [0, 0]; // Fallback splits using lapDistPct thresholds
    this._lastLapTimeSeen = null;
    this._lastCompletedLapNumber = null; // Guard against double-fire lap completion
    this._previousLapElapsedMs = 0; // Saved elapsed time from previous lap (for S3 fallback)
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

    // Session-to-Score Pipeline: Idle detection
    this._lastTelemetryTime = 0;
    this._idleCheckInterval = null;
    this._sessionScoreSaved = false;
    this.IDLE_THRESHOLD_MS = 30000; // 30 seconds of no telemetry = session end

    // Corner intelligence (per track map)
    this._cornerBests = {};

    // 🧠 Racing Intelligence (Heuristics)
    this.heuristics = require('./cathedral_heuristics.json');

    console.log('[SessionEngine] Initialized');

    // Gen 3: Sovereign Corner Performance
    cornerPerformanceService.on('corner_performance', async (data) => {
      console.log(`[SessionEngine] 🏎️  Corner Scored: ${data.cornerId} | Score: ${data.score.overall}`);

      // Emit to UI/Backend
      this.emit('corner:performance', data);
      backendEmitter.emit('corner:performance', data);

      // Persist to Cathedral
      try {
        const col = await persistenceService.getCollection('cathedral_corner_performance');
        if (col) {
          // Add driverId/sessionId context if missing from service event
          const enriched = {
            ...data,
            driverId: IRacingSessionContext.driver.driverId,
            sessionId: this._currentSessionId,
            createdAt: new Date()
          };
          await col.insertOne(enriched);
        }
      } catch (e) {
        console.warn('[SessionEngine] Failed to persist corner score:', e.message);
      }

      // Gen 5: Update Grip Model
      gripModelService.processCorner(data);
    });

    // Gen 2: Listen for playbook matches to update context
    backendEmitter.on('analysis:playbookMatched', (playbook) => {
      const ctx = IRacingSessionContext;
      ctx.driver.playbook = playbook;
    });

    // Gen 4: Weather Advisory
    weatherAdvisoryService.on('weather:condition_change', (weather) => {
      // Update Context
      IRacingSessionContext.session.weather = weather;
      // Emit
      this.emit('weather:update', weather);
      backendEmitter.emit('weather:update', weather);
      console.log(`[SessionEngine] ☁️ Weather Update: Air ${weather.airTemp.toFixed(1)}°C | Track ${weather.trackTemp.toFixed(1)}°C`);

      // Gen 5: Update Grip Model
      gripModelService.updateWeather(weather);
    });

    // Gen 6: Listen for Grip Updates
    gripModelService.on('grip:global_update', (grip) => {
      IRacingSessionContext.session.grip = grip;
      backendEmitter.emit('session:grip_update', grip);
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
      this.emit('rig:profile', profile);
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

    // Verbose debug for ingress troubleshooting
    if (Math.random() < 0.01) { // Log 1% of frames to keep logs readable
      console.log(`[SessionEngine] Ingress: ${frame.source} | lap: ${frame.position?.lap} | pct: ${frame.position?.lapDistPct?.toFixed(2)} | speed: ${frame.carState?.speedKph}kph`);
    }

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
    // Guard: Only update if the frame actually contains valid identifiers
    if (frame.session) {
      const incomingTrack = frame.session.trackName || frame.session.TrackName;
      const incomingCar = frame.session.carName || frame.session.CarName || frame.session.vehicleName;
      const incomingTrackConfig = frame.session.trackConfig || frame.session.TrackConfigName || null;

      if (incomingTrack && incomingTrack !== 'Unknown') {
        const previousTrack = ctx.session.trackName;
        ctx.session.trackName = incomingTrack;
        
        // Propagate track configuration (e.g. "Grand Prix", "Combined", "Oval")
        if (incomingTrackConfig) {
          ctx.session.trackConfig = incomingTrackConfig;
        }
        
        // Emit track change event for RealTimeCoach rally co-pilot
        if (incomingTrack !== previousTrack || (incomingTrackConfig && incomingTrackConfig !== ctx.session.trackConfig)) {
          const trackConfigId = this._resolveTrackConfigId(incomingTrack, incomingTrackConfig, frame.session.trackId || frame.session.TrackID);
          ctx.session.trackConfigId = trackConfigId;
          backendEmitter.emit('session:track_changed', { 
            trackName: incomingTrack,
            trackConfig: incomingTrackConfig,
            trackConfigId,
            trackId: frame.session.trackId || frame.session.TrackID,
            previousTrack 
          });
          console.log(`[SessionEngine] Track changed: ${previousTrack || 'none'} → ${incomingTrack} [${incomingTrackConfig || 'default'}] (configId: ${trackConfigId})`);
        }
      }
      if (incomingCar && incomingCar !== 'Unknown') {
        ctx.session.carName = incomingCar;
      }

      ctx.driver.driverId = frame.session.driverId || ctx.driver.driverId;
      ctx.driver.name = frame.session.driverName || ctx.driver.name;
    }

    // Buffer frame for analysis
    this._currentLapFrames.push(frame);
    
    // Periodic diagnostic: Log frame buffer status every ~500 frames
    if (this._currentLapFrames.length % 500 === 0) {
      const sampleFrame = this._currentLapFrames[this._currentLapFrames.length - 1];
      console.log(`[SessionEngine] 📊 Frame buffer: ${this._currentLapFrames.length} frames | lap=${ctx.lap.currentLap} | lapDistPct=${(ctx.live.lapDistPct || 0).toFixed(3)} | track="${ctx.session.trackName}" | speedKph=${sampleFrame?.carState?.speedKph || 0}`);
    }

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

    // --- EMOTIONAL ANALYSIS (Legend Engine) ---
    legendEngine.processFrame(frame, ctx);
    ctx.driver.emotion = legendEngine.getState();

    // --- CORNER PERFORMANCE (Sovereign) ---
    // Only process if we have valid track/lap data
    if (ctx.session.trackName && ctx.lap.currentLap > 0) {
      cornerPerformanceService.processFrame(frame, ctx.session.trackName, ctx.lap.currentLap);
    }

    // --- OUT-LAP COACHING (Track Whisper) ---
    // Process frame for tire temp monitoring and coaching prompts
    outlapCoachService.processFrame(frame, ctx);

    // --- WEATHER ADVISORY (Sovereign) ---
    weatherAdvisoryService.processFrame(frame);

    // --- EMIT THROTTLED EVENTS ---
    this._emitThrottledFrame(now);
    this._emitThrottledContext(now);

    // --- SESSION-TO-SCORE PIPELINE: Update telemetry timestamp ---
    this._lastTelemetryTime = now;
    this._sessionScoreSaved = false; // Reset flag when receiving telemetry

    // Start idle check interval if not already running
    if (!this._idleCheckInterval) {
      this._idleCheckInterval = setInterval(() => {
        const idleTime = Date.now() - this._lastTelemetryTime;
        if (idleTime >= this.IDLE_THRESHOLD_MS && !this._sessionScoreSaved) {
          this._onSessionEnd();
        }
      }, 5000); // Check every 5 seconds
    }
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
   * Update session info from YAML parse or REST poll
   * Called when session info changes (new session, car/track change)
   */
  updateSessionInfo(sessionInfo) {
    if (!sessionInfo) return;
    const ctx = IRacingSessionContext;
    console.log(`[SessionEngine] 📡 Incoming Session Update: track=${sessionInfo.trackName}, car=${sessionInfo.carName}`);
    
    // Generate stable session ID - avoid Date.now() fallback which causes spurious resets
    let newSessionId = sessionInfo.SessionID || sessionInfo.SubSessionID || sessionInfo.sessionId;
    
    // If no proper session ID, create a stable one from track+car+sessionType
    // This prevents constant session resets during iRacing TEST mode
    if (!newSessionId || newSessionId === 'Unknown' || newSessionId === 0) {
      const track = (sessionInfo.trackName || 'unknown').toLowerCase().replace(/\s+/g, '_');
      const car = (sessionInfo.carName || 'unknown').toLowerCase().replace(/\s+/g, '_').slice(0, 20);
      const type = (sessionInfo.sessionType || 'test').toLowerCase();
      newSessionId = `ir_${track}_${car}_${type}`;
      // Only log once per unique generated ID
      if (this._lastGeneratedSessionId !== newSessionId) {
        console.log(`[SessionEngine] Generated stable session ID: ${newSessionId}`);
        this._lastGeneratedSessionId = newSessionId;
      }
    }

    // 🏷️ APPLY SESSION PREFIXES (Cathedral Standard)
    // Differentiate session sources in MongoDB based on unique signatures
    if (sessionInfo.WeekendInfo || sessionInfo.DriverInfo) {
      // iRacing Signature detected
      if (!newSessionId.toString().startsWith('ir_')) {
        newSessionId = `ir_${newSessionId}`;
      }
    } else if (sessionInfo.game === 'lmu' || (sessionInfo.trackName && !sessionInfo.WeekendInfo)) {
      // LMU/RF2 Signature (often already has string IDs, but ensure prefix if needed)
      // LMU actually often sends 'Practice' or descriptive strings, so we might generate a hash or use what's there.
      // For now, only iRacing was requested explicitly.
    }

    // Detect session change (only when actually changing to different track/car/type)
    if (this._currentSessionId && this._currentSessionId !== newSessionId) {
      this._onSessionChange(newSessionId, ctx);
    }
    this._currentSessionId = newSessionId;

    // Reset FFB monitor on session change
    ffbMonitor.reset();

    // Update session block (robust casing & normalization)
    ctx.session.sessionId = newSessionId;
    ctx.session.trackId = sessionInfo.TrackID || sessionInfo.trackId || ctx.session.trackId;

    // Track Config propagation (iRacing WeekendInfo.TrackConfigName)
    const rawTrackConfig = sessionInfo.TrackConfigName || sessionInfo.trackConfig || null;
    if (rawTrackConfig) {
      ctx.session.trackConfig = rawTrackConfig;
    }

    // Track Name normalization (LMU/rF2 specific)
    const rawTrackName = sessionInfo.TrackName || sessionInfo.trackName || sessionInfo.fullTrackName;
    if (rawTrackName && rawTrackName !== 'Unknown') {
      ctx.session.trackName = rawTrackName;
    }

    ctx.session.trackLength = sessionInfo.TrackLength || sessionInfo.trackLength || ctx.session.trackLength;
    ctx.session.carId = sessionInfo.CarID || sessionInfo.carId || ctx.session.carId;

    // Car Name normalization
    const rawCarName = sessionInfo.CarName || sessionInfo.carName || sessionInfo.vehicleName;
    if (rawCarName && rawCarName !== 'Unknown') {
      ctx.session.carName = rawCarName;
    }

    ctx.session.carClass = sessionInfo.CarClassShortName || sessionInfo.carClass || ctx.session.carClass;
    ctx.session.sessionType = sessionInfo.SessionType || sessionInfo.sessionType || ctx.session.sessionType;

    // Weather if available
    if (sessionInfo.WeatherInfo) {
      ctx.session.weather.trackTemp = sessionInfo.WeatherInfo.TrackTemp || null;
      ctx.session.weather.airTemp = sessionInfo.WeatherInfo.AirTemp || null;
    }

    this.emit('session:info', { sessionId: newSessionId, sessionInfo });
    console.log(`[SessionEngine] 🏺 Session Intelligence: ${ctx.session.trackName || 'Standalone'} | ${ctx.session.carName || 'Unlabeled Car'}`);

    // --- GEN 2: HISTORICAL AWARENESS ---
    // If we have a track and car, try to load our historical bests for reference
    if (ctx.session.trackName && ctx.session.carName) {
      this._loadHistoricalBenchmarks(ctx);
    }

    // Synchronize UI immediately on metadata change
    this._emitThrottledContext(Date.now());
  }

  async _loadHistoricalBenchmarks(ctx) {
    try {
      let driverId = ctx.driver.driverId?.toString();
      if (!driverId) return;

      // 🟥 CATHEDRAL PROTOCOL: iRacing sessions MUST use 'ir_' prefix for driver persistence
      if (ctx.session.source === 'iracing' && !driverId.startsWith('ir_')) {
        driverId = `ir_${driverId}`;
      }

      console.log(`[SessionEngine] 🔍 Looking for historical benchmarks: ${ctx.session.trackName} [${ctx.session.trackConfigId || 'no-config'}] | ${ctx.session.carName} for ${driverId}`);
      const personalBest = await persistenceService.getBestLap(driverId, ctx.session.trackName, ctx.session.carName, ctx.session.trackConfigId);

      if (personalBest) {
        console.log(`[SessionEngine] 🏆 Historical Benchmark Found: ${personalBest.lapTimeMs}ms (Lap ${personalBest.lapNumber})`);

        // Populate context with historical benchmark (UI will pick this up as Session Best until beaten)
        ctx.lap.bestLap = {
          lapNumber: personalBest.lapNumber,
          lapTime: personalBest.lapTimeMs,
          lapTimeSeconds: personalBest.lapTimeMs / 1000,
          isHistorical: true
        };

        if (personalBest.sectors) {
          ctx.lap.bestSectors = personalBest.sectors;
        }

        this._emitThrottledContext(Date.now());
      }
    } catch (e) {
      console.warn('[SessionEngine] Failed to load historical benchmarks:', e.message);
    }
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
      if (historicalProfile && historicalProfile.stats) {
        ctx.driver.history = {
          avgOverallScore: Math.round(historicalProfile.stats.avgOverallScore || 0),
          bestOverallScore: Math.round(historicalProfile.stats.bestOverallScore || 0),
          totalLaps: historicalProfile.stats.totalLaps || 0,
          archetype: (historicalProfile.style && historicalProfile.style.archetype) || 'unknown'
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

  /**
   * Normalize track name to a file-safe ID for corner map loading
   * "Autodromo Nazionale Monza" → "monza"
   * "Circuit de Spa-Francorchamps" → "spa"
   */
  _normalizeTrackId(trackName) {
    if (!trackName) return 'unknown';
    
    const name = trackName.toLowerCase();
    
    // Known track mappings
    if (name.includes('monza')) return 'monza';
    if (name.includes('spa')) return 'spa';
    if (name.includes('nurburgring') || name.includes('nürburgring')) return 'nurburgring';
    if (name.includes('silverstone')) return 'silverstone';
    if (name.includes('barcelona') || name.includes('catalunya')) return 'barcelona';
    if (name.includes('imola')) return 'imola';
    if (name.includes('brands hatch')) return 'brands_hatch';
    if (name.includes('zandvoort')) return 'zandvoort';
    if (name.includes('hungaroring')) return 'hungaroring';
    if (name.includes('paul ricard')) return 'paul_ricard';
    if (name.includes('suzuka')) return 'suzuka';
    if (name.includes('laguna seca')) return 'laguna_seca';
    if (name.includes('watkins glen')) return 'watkins_glen';
    if (name.includes('road america')) return 'road_america';
    if (name.includes('mount panorama') || name.includes('bathurst')) return 'bathurst';
    if (name.includes('kyalami')) return 'kyalami';
    if (name.includes('misano')) return 'misano';
    if (name.includes('donington')) return 'donington';
    if (name.includes('oulton park')) return 'oulton_park';
    if (name.includes('snetterton')) return 'snetterton';
    
    // Fallback: sanitize the name
    return name.replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  }

  /**
   * 🏛️ BULLETPROOF Track Config Resolution
   * 
   * Uses a 3-layer identification strategy to UNIQUELY identify track configurations:
   *   Layer 1: iRacing numeric TrackID (most reliable — each config has a unique number)
   *   Layer 2: TrackConfigName from WeekendInfo (e.g. "Grand Prix", "Combined")
   *   Layer 3: Track name heuristics + track length cross-reference (fallback)
   *
   * Returns a config-aware ID like "monza_combined" or "monza_gp" instead of just "monza"
   */
  _resolveTrackConfigId(trackName, trackConfig, trackId) {
    if (!trackName) return 'unknown';

    // ═══ LAYER 1: iRacing Numeric TrackID (Definitive) ═══
    // Each track configuration in iRacing has a UNIQUE numeric ID
    const IRACING_TRACK_ID_MAP = {
      // Monza
      239: 'monza_gp',                 // Autodromo Nazionale Monza - Grand Prix (3.6 mi)
      247: 'monza_combined',           // Autodromo Nazionale Monza - Combined (6.21 mi)
      248: 'monza_oval',               // Autodromo Nazionale Monza - Oval
      249: 'monza_junior',             // Autodromo Nazionale Monza - Junior
      // Nürburgring
      249: 'nurburgring_gp',
      250: 'nurburgring_nordschleife',
      // Spa
      119: 'spa_gp',
      120: 'spa_endurance',
      // Silverstone
      163: 'silverstone_gp',
      164: 'silverstone_international',
      165: 'silverstone_national',
      // Daytona
      191: 'daytona_road',
      192: 'daytona_oval',
      193: 'daytona_road_short',
    };

    const numericTrackId = parseInt(trackId, 10);
    if (numericTrackId && IRACING_TRACK_ID_MAP[numericTrackId]) {
      console.log(`[SessionEngine] 🎯 Track resolved via TrackID ${numericTrackId}: ${IRACING_TRACK_ID_MAP[numericTrackId]}`);
      return IRACING_TRACK_ID_MAP[numericTrackId];
    }

    // ═══ LAYER 2: TrackConfigName (Reliable when available) ═══
    if (trackConfig) {
      const baseId = this._normalizeTrackId(trackName);
      const configSuffix = trackConfig.toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');
      const configId = `${baseId}_${configSuffix}`;
      console.log(`[SessionEngine] 🎯 Track resolved via TrackConfigName: ${configId} (config="${trackConfig}")`);
      return configId;
    }

    // ═══ LAYER 3: Name Heuristics (Fallback) ═══
    const name = trackName.toLowerCase();

    // Monza: Check for "combined" or "oval" in the display name
    if (name.includes('monza')) {
      if (name.includes('combined'))  return 'monza_combined';
      if (name.includes('oval'))      return 'monza_oval';
      if (name.includes('junior'))    return 'monza_junior';
      return 'monza_gp'; // Default Monza = Grand Prix
    }

    // Nürburgring: Distinguish GP from Nordschleife
    if (name.includes('nurburgring') || name.includes('nürburgring')) {
      if (name.includes('nordschleife') || name.includes('north'))  return 'nurburgring_nordschleife';
      if (name.includes('combined'))                                 return 'nurburgring_combined';
      return 'nurburgring_gp';
    }

    // Spa
    if (name.includes('spa')) {
      if (name.includes('endurance')) return 'spa_endurance';
      return 'spa_gp';
    }

    // Silverstone
    if (name.includes('silverstone')) {
      if (name.includes('international')) return 'silverstone_international';
      if (name.includes('national'))      return 'silverstone_national';
      return 'silverstone_gp';
    }

    // Daytona
    if (name.includes('daytona')) {
      if (name.includes('oval'))  return 'daytona_oval';
      if (name.includes('short')) return 'daytona_road_short';
      return 'daytona_road';
    }

    // Generic fallback
    return this._normalizeTrackId(trackName);
  }

  /**
   * 🏛️ Get track-specific sector boundaries (lapDistPct thresholds)
   * 
   * Different track configs have DIFFERENT sector split points.
   * Monza GP has sectors at ~33%/~66% (roughly equal thirds).
   * Monza Combined is much longer with the oval — GP portion starts at ~44%.
   * 
   * Returns { s1Pct, s2Pct } — the lapDistPct where S1→S2 and S2→S3 transitions occur.
   */
  _getSectorBoundaries(ctx) {
    const configId = ctx.session.trackConfigId || this._resolveTrackConfigId(
      ctx.session.trackName, ctx.session.trackConfig, ctx.session.trackId
    );

    // ═══ TRACK-SPECIFIC SECTOR BOUNDARIES ═══
    // Based on iRacing's actual sector markers per configuration
    const SECTOR_BOUNDARIES = {
      // Monza Combined: Oval banks → Rettifilo → GP circuit → Parabolica
      // S1 = Oval banks + Rettifilo chicane (start → ~38% at exit of Curva Grande)
      // S2 = Lesmos + Ascari (~38% → ~72% at exit of Ascari)
      // S3 = Parabolica + main straight (~72% → finish)
      'monza_combined': { s1Pct: 0.38, s2Pct: 0.72 },

      // Monza GP: Standard 3-sector layout
      // S1 = Start/Finish → exit Lesmo 2 (~0% → ~34%)
      // S2 = Ascari → exit Parabolica (~34% → ~72%)
      // S3 = Parabolica exit → Start/Finish (~72% → 100%)
      'monza_gp': { s1Pct: 0.34, s2Pct: 0.72 },

      // Nürburgring Nordschleife: Massively unequal sectors
      'nurburgring_nordschleife': { s1Pct: 0.30, s2Pct: 0.65 },

      // Spa GP
      'spa_gp': { s1Pct: 0.33, s2Pct: 0.67 },
    };

    return SECTOR_BOUNDARIES[configId] || { s1Pct: 0.33, s2Pct: 0.66 }; // Default equal thirds
  }

  _updateLive(frame, ctx) {
    const car = frame.carState || {};
    const pos = frame.position || {};
    const flags = frame.flags || {};

    ctx.live.speed = car.speedKph || 0;
    ctx.live.gear = car.gear || 0;
    ctx.live.rpm = car.rpm || 0;
    ctx.live.throttle = (car.throttle || 0) * 100;
    ctx.live.brake = (car.brake || 0) * 100;
    ctx.live.clutch = (car.clutch || 0) * 100;
    ctx.live.steering = car.steeringAngle || 0;
    ctx.live.lapDistPct = pos.lapDistPct || 0;
    const wasInPits = ctx.live.inPits;
    ctx.live.onTrack = flags.onTrack ?? false;
    ctx.live.inPits = flags.isInPit ?? false;
    ctx.live.isReplay = flags.isReplay ?? false;
    ctx.signals = frame.signals || {};

    // Track if this lap started from pit exit (for outlap detection)
    if (!this._pitExitDetected) {
      this._pitExitDetected = false;
    }

    // --- GEN 2: OBSERVER LINK ---

    // Guard: Don't trigger events on the very first frame sync
    if (!this._initialized) {
      this._initialized = true;
      return;
    }

    // Detect Pit Exit (Transition from true -> false)
    if (wasInPits && !ctx.live.inPits) {
      this.observerActive = true;
      this._pitExitDetected = true; // Mark that we exited pits (for outlap detection)
      console.log('[SessionEngine] 👁️ Observer Link Established (Pit Exit) - Next lap marked as Outlap');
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
    if (frame.racecraft && frame.racecraft.combat && frame.racecraft.combat.inTraffic) {
      ctx.lap.combatBuffer.push(frame);
    }
  }

  _detectLapCompletion(frame, ctx, now) {
    const pos = frame.position || {};
    // Fallback to unified 'sample.laps' if 'position.lap' is missing (Standard Schema Compliance)
    const newLapNum = (pos.lap !== undefined) ? pos.lap : frame.sample?.laps;

    if (typeof newLapNum !== 'number') return;

    // Update current lap info
    ctx.lap.currentLap = newLapNum;

    // Debug: Log first lap detection after reset
    if (this._previousLapNum === null && newLapNum > 0) {
      console.log(`[SessionEngine] 🏁 FIRST LAP DETECTED after reset: Lap ${newLapNum} | frames in buffer: ${this._currentLapFrames.length} | lastLapTime: ${frame.timing?.lastLapTime || 'none'}`);
    }

    // Debug: Log lap transition detection
    if (this._previousLapNum !== null && newLapNum !== this._previousLapNum) {
      console.log(`[SessionEngine] 🔍 LAP TRANSITION DETECTED: ${this._previousLapNum} → ${newLapNum} | lastLapTime: ${frame.timing?.lastLapTime} | flags.onTrack: ${frame.flags?.onTrack}`);
    }

    // Save the PREVIOUS lap's elapsed time before updating to the new frame's value.
    // This is critical: on the first frame of a new lap, currentLapTime resets to ~0.
    // We need the old value for S3 calculation if lastLapTime isn't available yet.
    const savedLapElapsedMs = ctx.lap.currentLapTime || 0;

    // Get current lap time from iRacing
    if (frame.timing && typeof frame.timing.currentLapTime === 'number') {
      ctx.lap.currentLapTime = frame.timing.currentLapTime * 1000; // convert to ms
    }

    // Detect lap completion: lap number increased
    if (this._previousLapNum !== null && newLapNum > this._previousLapNum) {
      // Save the previous lap's elapsed time for S3 sector fallback
      this._previousLapElapsedMs = savedLapElapsedMs;

      // Sequential lap completion (normal case)
      if (newLapNum === this._previousLapNum + 1) {
        this._onLapComplete(this._previousLapNum, frame, ctx, now);
      } else {
        // Non-sequential jump (session restart, teleport, etc.) - log but don't trigger false lap complete
        console.log(`[SessionEngine] ⚠️ Non-sequential lap jump: ${this._previousLapNum} → ${newLapNum} (skipped)`);
      }
    }
    
    // Secondary detection: lastLapTime changes (works even after reset)
    if (frame.timing && typeof frame.timing.lastLapTime === 'number' && frame.timing.lastLapTime > 0) {
      if (this._lastLapTimeSeen === null) {
        // First observation - just store it, don't trigger lap complete yet
        this._lastLapTimeSeen = frame.timing.lastLapTime;
        console.log(`[SessionEngine] 📊 First lastLapTime observed: ${frame.timing.lastLapTime.toFixed(3)}s (lap ${newLapNum})`);
      } else if (Math.abs(this._lastLapTimeSeen - frame.timing.lastLapTime) > 0.001) {
        // lastLapTime changed - a lap was completed!
        // Only trigger if we didn't already trigger via the primary method this frame
        const alreadyTriggered = (this._previousLapNum !== null && newLapNum === this._previousLapNum + 1);
        if (!alreadyTriggered) {
          const lapNumber = (typeof newLapNum === 'number' && newLapNum > 0)
            ? newLapNum - 1
            : (this._previousLapNum !== null ? this._previousLapNum : 0);
          console.log(`[SessionEngine] 🔄 Lap detected via lastLapTime change: ${this._lastLapTimeSeen.toFixed(3)}s → ${frame.timing.lastLapTime.toFixed(3)}s (lap ${lapNumber})`);
          this._onLapComplete(lapNumber, frame, ctx, now);
        }
        this._lastLapTimeSeen = frame.timing.lastLapTime;
      }
    }

    // Initialize lap timing and sector splits at the start of a new lap
    if (this._previousLapNum === null || newLapNum !== this._previousLapNum) {
      if (typeof frame.timestampSim === 'number') {
        this._lapStartTime = frame.timestampSim;
      }
      this._sectorSplitTimes = [0, 0];
      this._currentLapSectors = [0, 0, 0];
      ctx.lap.currentSectors = [...this._currentLapSectors];
    }

    this._previousLapNum = newLapNum;
    this._previousLapDistPct = ctx.live.lapDistPct;
  }

  _detectSectorCompletion(frame, ctx) {
    const timing = frame.timing || {};
    const signals = frame.signals || {};

    // iRacing-specific: Use cumulative sector times from frame offsets
    // sector_1, sector_2, sector_3 are cumulative (S1 time, S1+S2 time, S1+S2+S3 time)
    // Only use this branch if we have MEANINGFUL sector values (not just defined as 0)
    const s1_cumulative = (frame.sector_1 || 0) * 1000; // Convert to ms
    const s2_cumulative = (frame.sector_2 || 0) * 1000;
    const s3_cumulative = (frame.sector_3 || 0) * 1000; // This is full lap time
    const hasValidSectorData = s1_cumulative > 0 && s2_cumulative > 0;

    if (hasValidSectorData) {
      // Calculate individual sector splits
      if (s1_cumulative > 0 && this._currentLapSectors[0] === 0) {
        this._currentLapSectors[0] = s1_cumulative;
        console.log(`[SessionEngine] Sector 1 Complete: ${(s1_cumulative / 1000).toFixed(3)}s`);
      }
      if (s2_cumulative > s1_cumulative && this._currentLapSectors[1] === 0) {
        this._currentLapSectors[1] = s2_cumulative - s1_cumulative;
        console.log(`[SessionEngine] Sector 2 Complete: ${((s2_cumulative - s1_cumulative) / 1000).toFixed(3)}s`);
      }
      if (s3_cumulative > s2_cumulative && this._currentLapSectors[2] === 0) {
        this._currentLapSectors[2] = s3_cumulative - s2_cumulative;
        console.log(`[SessionEngine] Sector 3 Complete: ${((s3_cumulative - s2_cumulative) / 1000).toFixed(3)}s`);
      }
      ctx.lap.currentSectors = [...this._currentLapSectors];
      return; // Skip generic sector detection when we have valid cumulative sector data
    }
    
    // iRacing fallback: sector_2/sector_3 are always 0, so derive from lapDistPct thresholds

    // Fallback: derive sectors from lap distance thresholds when sector times are unavailable
    // Use TRACK-SPECIFIC sector boundaries instead of hardcoded equal thirds
    const { s1Pct, s2Pct } = this._getSectorBoundaries(ctx);
    const lapPct = ctx.live.lapDistPct || frame.position?.lapDistPct || 0;
    const currentLapMs = ctx.lap.currentLapTime || (timing.currentLapTime ? timing.currentLapTime * 1000 : 0);
    const lapElapsedMs = currentLapMs > 0
      ? currentLapMs
      : (typeof frame.timestampSim === 'number' && this._lapStartTime !== null)
        ? (frame.timestampSim - this._lapStartTime) * 1000
        : 0;

    // Sector 1: 0% → s1Pct
    if (lapPct >= s1Pct && this._sectorSplitTimes[0] === 0 && lapElapsedMs > 0) {
      this._sectorSplitTimes[0] = lapElapsedMs;
      if (this._currentLapSectors[0] === 0) {
        this._currentLapSectors[0] = lapElapsedMs;
        console.log(`[SessionEngine] 🏁 Sector 1 Complete (lapDistPct @ ${(s1Pct*100).toFixed(0)}%): ${(lapElapsedMs / 1000).toFixed(3)}s at ${(lapPct * 100).toFixed(1)}%`);
        this._onSectorComplete(0, lapElapsedMs, ctx);
      }
    }

    // Sector 2: s1Pct → s2Pct
    if (lapPct >= s2Pct && this._sectorSplitTimes[1] === 0 && lapElapsedMs > 0 && this._sectorSplitTimes[0] > 0) {
      this._sectorSplitTimes[1] = lapElapsedMs;
      const sector2Time = lapElapsedMs - this._sectorSplitTimes[0];
      if (this._currentLapSectors[1] === 0) {
        this._currentLapSectors[1] = sector2Time;
        console.log(`[SessionEngine] 🏁 Sector 2 Complete (lapDistPct @ ${(s2Pct*100).toFixed(0)}%): ${(sector2Time / 1000).toFixed(3)}s at ${(lapPct * 100).toFixed(1)}%`);
        this._onSectorComplete(1, sector2Time, ctx);
      }
    }

    ctx.lap.currentSectors = [...this._currentLapSectors];

    // Generic sector detection for other sims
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
    ctx.lap.currentSectors = [...this._currentLapSectors];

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
    // ═══ GUARD: Prevent double-fire for the same lap ═══
    // iRacing may update LapLastLapTime a few frames after the lap number increments.
    // This causes the secondary detection (lastLapTime change) to fire again for the
    // same lap AFTER the primary detection already processed and reset state.
    // The second fire would have correct lapTime but zeroed sectors (already reset).
    if (lapNumber === this._lastCompletedLapNumber) {
      console.warn(`[SessionEngine] ⚠️ Duplicate lap completion for lap ${lapNumber} — skipping (sectors already captured)`);
      return;
    }
    this._lastCompletedLapNumber = lapNumber;

    console.log(`[SessionEngine] 🏁 LAP COMPLETE ENTRY: lap=${lapNumber} frames=${this._currentLapFrames.length}`);
    
    // Get lap time from iRacing's LastLapTime if available
    // CRITICAL: Require lastLapTime > 0 — iRacing returns 0 or -1 before it's actually populated
    let lapTime = null;
    if (frame.timing && typeof frame.timing.lastLapTime === 'number' && frame.timing.lastLapTime > 0) {
      lapTime = frame.timing.lastLapTime * 1000; // convert to ms
    } else if (this._previousLapElapsedMs > 0) {
      // Fallback: use the last known elapsed time from the completed lap
      lapTime = this._previousLapElapsedMs;
      console.log(`[SessionEngine] 📊 Using previousLapElapsedMs fallback for lapTime: ${(lapTime / 1000).toFixed(3)}s`);
    } else {
      lapTime = ctx.lap.currentLapTime;
    }

    // Calculate driving scores with hardware context
    const drivingScore = LapScorer.scoreLap(this._currentLapFrames, ctx, ctx.rigProfile);

    // Detect if this lap is an outlap (started after pit exit) or inlap (ending in pits)
    const isOutlap = this._pitExitDetected || false;
    const isInlap = ctx.live.inPits || false;

    // Reset pit exit flag after using it for outlap detection
    if (isOutlap) {
      this._pitExitDetected = false;
    }

    // Finalize sector splits if missing
    const sectors = [...this._currentLapSectors];
    const [s1, s2] = this._sectorSplitTimes;
    
    // Debug: Log sector state before finalization
    console.log(`[SessionEngine] 🔢 Sector Finalization: currentLapSectors=[${this._currentLapSectors.join(',')}] sectorSplitTimes=[${this._sectorSplitTimes.join(',')}] lapTime=${lapTime}`);
    
    if (sectors[0] === 0 && s1 > 0) {
      sectors[0] = s1;
      console.log(`[SessionEngine] Sector 1 finalized from split: ${(s1/1000).toFixed(3)}s`);
    }
    if (sectors[1] === 0 && s1 > 0 && s2 > s1) {
      sectors[1] = s2 - s1;
      console.log(`[SessionEngine] Sector 2 finalized from split: ${((s2-s1)/1000).toFixed(3)}s`);
    }
    if (sectors[2] === 0 && lapTime && lapTime > 0 && s2 > 0) {
      sectors[2] = Math.max(0, lapTime - s2);
      console.log(`[SessionEngine] Sector 3 finalized from lapTime: ${((lapTime - s2)/1000).toFixed(3)}s`);
    }
    // Fallback: If cumulative s2 is missing but we have individual S1+S2, derive S3
    if (sectors[2] === 0 && lapTime && lapTime > 0 && sectors[0] > 0 && sectors[1] > 0) {
      sectors[2] = Math.max(0, lapTime - sectors[0] - sectors[1]);
      console.log(`[SessionEngine] Sector 3 derived from lapTime - S1 - S2: ${(sectors[2]/1000).toFixed(3)}s`);
    }
    
    // Emit sector 3 complete event if we calculated it
    if (sectors[2] > 0 && this._currentLapSectors[2] === 0) {
      this._onSectorComplete(2, sectors[2], ctx);
    }
    
    console.log(`[SessionEngine] 📊 Final sectors for lap ${lapNumber}: [${sectors.map(s => (s/1000).toFixed(3) + 's').join(', ')}]`);

    // Build LapSummary
    const lapSummary = {
      sessionId: ctx.session.sessionId,
      source: ctx.session.source || 'iracing',
      trackName: ctx.session.trackName,
      trackConfig: ctx.session.trackConfig,
      trackConfigId: ctx.session.trackConfigId,
      trackId: ctx.session.trackId,
      carName: ctx.session.carName,
      driverName: ctx.driver.name,
      lapNumber,
      lapTime,
      sectors,
      isOutlap,
      isInlap,
      incidents: ctx.flags.incidentsThisLap || 0,
      fuelUsed: this._calculateFuelUsed(ctx),
      tyreSet: ctx.stint.tyreSet,
      timestamp: now,
      drivingScore: drivingScore,
      ffbHealth: ffbMonitor.getLapSummary(),
      ffbAdvice: ffbMonitor.getAdvice(ctx.rigProfile)
    };

    // Corner analytics (Monza-only map for now)
    const cornerMap = CornerAnalyzer.selectCornerMap(ctx.session.trackName, ctx.session.trackConfig, ctx.session.trackConfigId);
    console.log(`[SessionEngine] 🔄 Corner analysis starting: track="${ctx.session.trackName}" config="${ctx.session.trackConfig || 'none'}" configId="${ctx.session.trackConfigId || 'none'}" hasCornerMap=${!!cornerMap} frameCount=${this._currentLapFrames.length}`);
    
    try {
      const cleanFrames = this._currentLapFrames.filter(f => {
        const lapDistPct = (f?.position && typeof f.position.lapDistPct === 'number')
          ? f.position.lapDistPct
          : (typeof f?.lapDistPct === 'number' ? f.lapDistPct : null);
        if (typeof lapDistPct !== 'number') return false;

        const flags = f?.flags || {};
        const onTrack = flags.onTrack !== undefined ? flags.onTrack : true;
        return onTrack && !flags.isReplay && !flags.isInPit;
      });
      
      // DIAGNOSTIC: Log why frames were filtered
      if (cleanFrames.length < this._currentLapFrames.length) {
        const filtered = this._currentLapFrames.length - cleanFrames.length;
        const sample = this._currentLapFrames.find(f => !cleanFrames.includes(f));
        if (sample) {
          const pct = sample?.position?.lapDistPct ?? sample?.lapDistPct ?? 'undef';
          const flags = sample?.flags || {};
          console.log(`[SessionEngine] ⚠️ ${filtered} frames filtered out. Sample: lapDistPct=${pct} onTrack=${flags.onTrack} isReplay=${flags.isReplay} isInPit=${flags.isInPit}`);
        }
      }

      const { corners, bests } = CornerAnalyzer.computeCornerMetrics(this._currentLapFrames, ctx.session.trackName, this._cornerBests, ctx.session.trackConfig, ctx.session.trackConfigId);
      this._cornerBests = bests;
      const orderedCorners = CornerAnalyzer.buildOrderedCorners(ctx.session.trackName, corners, cornerMap);
      console.log(`[SessionEngine] Corner analysis: track=${ctx.session.trackName || 'unknown'} frames=${this._currentLapFrames.length} clean=${cleanFrames.length} corners=${corners?.length || 0}`);

      if (corners && corners.length) {
        lapSummary.corners = corners;
        // DIAGNOSTIC: Log sample corner data
        const sample = corners[0];
        console.log(`[SessionEngine] 🔄 Corner sample: ${sample.id} entry=${sample.entrySpeed?.toFixed(0)}km/h apex=${sample.apexSpeed?.toFixed(0)}km/h exit=${sample.exitSpeed?.toFixed(0)}km/h score=${sample.score?.toFixed(0)}`);
        // Emit diagnostics if data quality issues detected
        emitCornerDiagnostics(corners, ctx.session.trackName, cleanFrames.length);
      }

      if (orderedCorners) {
        lapSummary.orderedCorners = orderedCorners;
      }

      // ═══ Trail Braking Analysis ═══
      let trailBrakingResults = [];
      let trailBrakingSummary = null;
      try {
        if (cornerMap) {
          trailBrakingResults = analyzeTrailBrakingForLap(this._currentLapFrames, cornerMap);
          trailBrakingSummary = summarizeTrailBraking(trailBrakingResults);
          if (trailBrakingResults.length > 0) {
            console.log(`[SessionEngine] 🎯 Trail Braking: ${trailBrakingResults.filter(r => r.applicable).length} corners scored, overall=${trailBrakingSummary?.overallScore || '?'}`);
          }
        }
      } catch (tbErr) {
        console.warn('[SessionEngine] Trail braking analysis error:', tbErr.message);
      }

      if (orderedCorners || (corners && corners.length)) {
        console.log(`[SessionEngine] 📤 Emitting telemetry:corners for lap ${lapNumber} with ${corners?.length || 0} corners`);
        backendEmitter.emit('telemetry:corners', {
          sessionId: ctx.session.sessionId,
          lapNumber,
          corners: corners || [],
          orderedCorners: orderedCorners || null,
          trailBraking: trailBrakingResults,
          trailBrakingSummary: trailBrakingSummary
        });

        // ═══ Phase 2C: Coaching Hooks Pipeline ═══
        // Generate coaching hooks from corner data for Deep Dive + Pit Chief
        try {
          const { extractCoachingHooks } = require('../../src/telemetry/corner-detection/coaching-hooks.cjs');
          
          // Build lightweight timeline-like objects from corner analysis data
          // so coaching-hooks can produce quickTips and phase insights
          const cornerTimelines = (corners || []).map(c => ({
            cornerNumber: parseInt((c.id || '').replace(/\D/g, ''), 10) || 0,
            cornerID: c.id,
            cornerType: c.type || 'UNKNOWN',
            metrics: {
              importanceScore: c.importanceScore || c.difficulty || 0,
              speedLoss: (c.entrySpeed || 0) - (c.apexSpeed || 0),
              entrySpeed: c.entrySpeed || 0,
              apexSpeed: c.apexSpeed || 0,
              exitSpeed: c.exitSpeed || 0,
              minSpeed: c.apexSpeed || 0,
              brakingDistance: 0,
              brakingForce: c.brakingForce || 0,
              lineOptimality: c.lineOptimality || 0,
              lineDeviation: c.lineDeviation || 0,
              timeOptimality: c.score ? c.score / 100 : 0,
              brakingEfficiency: c.brakingEfficiency || 0,
              energyLoss: 0,
              riskLevel: c.riskLevel || 0
            },
            phases: {
              confidence: c.score ? Math.min(1, c.score / 100) : 0.5,
              braking: { startTrackPos: c.brakingStartPct || 0, endTrackPos: c.startPct || 0 },
              apex: { startTrackPos: ((c.startPct || 0) + (c.endPct || 0)) / 2 },
              exit: { startTrackPos: c.endPct || 0 },
              approach: { startTrackPos: c.brakingStartPct || c.startPct || 0 },
              departure: { endTrackPos: c.endPct || 0 }
            },
            fingerprint: {
              brakingSmootness: 0.5,
              steeringPrecision: 0.5,
              lineOptimality: c.lineOptimality || 0.5,
              carrySpeed: c.apexSpeed && c.entrySpeed ? c.apexSpeed / c.entrySpeed : 0.5,
              efficiency: c.score ? c.score / 100 : 0.5,
              exitPriority: c.exitSpeed && c.entrySpeed ? c.exitSpeed / c.entrySpeed : 0.5
            }
          }));

          // Emit raw corner timelines for Deep Dive Layer 3
          backendEmitter.emit('corner:timelines', {
            sessionId: ctx.session.sessionId,
            lapNumber,
            timelines: cornerTimelines
          });

          // Extract coaching hooks (sorted by coaching value, top 10)
          const coachingHooks = extractCoachingHooks(cornerTimelines, { topN: 10, minImportance: 0, minConfidence: 0 });
          
          if (coachingHooks.length > 0) {
            console.log(`[SessionEngine] 🎯 Coaching Hooks: ${coachingHooks.length} corners coached, top=${coachingHooks[0]?.cornerNumber || '?'} tip="${coachingHooks[0]?.quickTip?.slice(0, 50)}..."`);
            backendEmitter.emit('corner:coachingHooks', {
              sessionId: ctx.session.sessionId,
              lapNumber,
              hooks: coachingHooks
            });
          }
        } catch (coachErr) {
          console.warn('[SessionEngine] Coaching hooks generation failed:', coachErr.message);
        }
      }
    } catch (e) {
      console.warn('[SessionEngine] Corner analysis failed:', e.message);
    }

    // Log lap type for visibility
    if (isOutlap) {
      console.log(`[SessionEngine] 🏁 Lap ${lapNumber} marked as OUTLAP (started after pit exit)`);
    }
    if (isInlap) {
      console.log(`[SessionEngine] 🏁 Lap ${lapNumber} marked as INLAP (ending in pits)`);
    }

    // Classify driving style
    const styleResult = styleClassifier.classify(this._currentLapFrames, drivingScore);
    if (styleResult && styleResult.style !== 'unknown') {
      ctx.driver.style = styleResult;
      console.log(`[SessionEngine] Driver Style Classified: ${styleResult.style} (${styleResult.confidence * 100}% confidence)`);
    }

    // Persistent archival
    if (ctx.driver.driverId) {
      persistenceService.saveLapSummary(ctx.driver.driverId.toString(), lapSummary);

      // Update driver profile stats (cumulative totals for Sovereign Standing)
      const lapOverallScore = drivingScore?.overall || 0;
      persistenceService.updateProfileStats(ctx.driver.driverId.toString(), lapOverallScore)
        .then(updatedStats => {
          if (updatedStats) {
            // Update in-memory context so UI reflects immediately
            ctx.driver.history = {
              ...ctx.driver.history,
              totalLaps: updatedStats.totalLaps,
              avgOverallScore: updatedStats.avgOverallScore,
              bestOverallScore: updatedStats.bestOverallScore
            };
            console.log(`[SessionEngine] 📊 Driver history updated: ${updatedStats.totalLaps} total laps, ${updatedStats.avgOverallScore}% avg`);
            // Emit update so UI can reflect new stats
            this.emit('driver:updated', ctx.driver);
          }
        })
        .catch(e => console.warn('[SessionEngine] Failed to update profile stats:', e.message));

      // Persist raw lap telemetry frames for offline processing
      persistenceService.saveLapTelemetry({
        driverId: ctx.driver.driverId.toString(),
        sessionId: ctx.session.sessionId,
        lapNumber,
        source: ctx.session.source || 'iracing',
        trackName: ctx.session.trackName,
        carName: ctx.session.carName,
        frames: this._currentLapFrames
      });

      // Emit raw lap payload for offline normalization + LM Studio analysis
      backendEmitter.emit('lap:complete:raw', {
        lapSummary,
        frames: this._currentLapFrames
      });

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

    // Add to ring buffer (deduplicate by lapNumber to prevent stale entries)
    const existingIdx = ctx.lap.lastNLaps.findIndex(l => l.lapNumber === lapNumber);
    if (existingIdx >= 0) {
      // Merge: keep sectors from whichever has valid data, prefer latest lapTime
      const existing = ctx.lap.lastNLaps[existingIdx];
      const mergedSectors = sectors.some(s => s > 0) ? sectors : existing.sectors;
      ctx.lap.lastNLaps[existingIdx] = { ...lapSummary, sectors: mergedSectors };
      console.log(`[SessionEngine] 🔄 Merged lap ${lapNumber} (replaced existing in ring buffer)`);
    } else {
      ctx.lap.lastNLaps.unshift(lapSummary);
      if (ctx.lap.lastNLaps.length > MAX_LAP_HISTORY) {
        ctx.lap.lastNLaps.pop();
      }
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

    // 🏛️ HISTORICAL ARCHIVER: Store full semantic record
    // CRITICAL: Must run BEFORE state reset — needs access to current lap's frames and sectors
    const archiverSectors = [...sectors]; // Use finalized sectors from lapSummary (pre-reset copy)
    const archiverFrames = [...this._currentLapFrames]; // Copy frames before reset
    historicalArchiver.handleLapCompleted({
      sessionId: ctx.session.sessionId,
      source: frame.source || 'unknown',
      driverId: ctx.driver.driverId,
      driverName: ctx.driver.name,
      session: {
        trackName: ctx.session.trackName,
        trackConfig: ctx.session.trackConfig,
        trackConfigId: ctx.session.trackConfigId,
        carName: ctx.session.carName,
        driverId: ctx.driver.driverId,
        driverName: ctx.driver.name
      },
      lapNumber,
      lapTime,
      sectors: archiverSectors,
      drivingScore,
      timestamp: now,
      frames: archiverFrames,
      flags: frame.flags
    }).catch(err => {
      console.error('[SessionEngine] Failed to archive lap:', err.message);
    });

    // Reset frame buffer and FFB for next lap (AFTER archiver captures the data)
    ctx.lap.combatBuffer = [];
    this._currentLapFrames = [];
    this._currentLapSectors = [0, 0, 0];
    this._sectorSplitTimes = [0, 0];
    ctx.lap.currentSectors = [...this._currentLapSectors];
    this._lastProcessedSector = undefined;
    ffbMonitor.reset();

    // Emit lap complete event
    this.emit('lap:complete', lapSummary);
    backendEmitter.emit('telemetry:lapCompleted', lapSummary);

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
    this._lastLapTimeSeen = null;
    this._initialized = false; // require a fresh first-frame guard after session change

    this.emit('session:change', newSessionId);
  }

  /**
   * Session-to-Score Pipeline: Called when telemetry has been idle for IDLE_THRESHOLD_MS
   * Aggregates lap scores and persists the session score to MongoDB
   */
  async _onSessionEnd() {
    const ctx = IRacingSessionContext;

    // Prevent double-saves
    if (this._sessionScoreSaved) return;
    this._sessionScoreSaved = true;

    // Need at least 1 completed lap to save a score
    if (ctx.lap.totalLapsComplete < 1) {
      console.log('[SessionEngine] Session ended with no completed laps, skipping score save');
      return;
    }

    // Calculate aggregate session score from completed laps
    const laps = ctx.lap.lastNLaps;
    const scores = laps
      .filter(lap => lap.drivingScore && typeof lap.drivingScore.overall === 'number')
      .map(lap => lap.drivingScore.overall);

    if (scores.length === 0) {
      console.log('[SessionEngine] No scored laps to save');
      return;
    }

    // Use best lap score as the session score (represents peak performance)
    const sessionScore = Math.max(...scores);
    const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;

    // Determine game code from frame source or session data
    const gameCode = ctx.session.source || ctx.meta?.source || 'unknown';

    const sessionData = {
      sessionId: ctx.session.sessionId,
      driverId: ctx.driver.driverId?.toString() || null,
      driverName: ctx.driver.name,
      game: gameCode.toLowerCase(),
      track: ctx.session.trackName,
      car: ctx.session.carName,
      score: Math.round(sessionScore),
      avgScore: Math.round(avgScore),
      laps: ctx.lap.totalLapsComplete,
      bestLapTime: ctx.lap.bestLap?.lapTime || null,
      timestamp: new Date().toISOString()
    };

    console.log(`[SessionEngine] 🏁 Session ended. Score: ${sessionData.score} | Laps: ${sessionData.laps} | Game: ${sessionData.game}`);

    // Persist to MongoDB
    try {
      await persistenceService.saveSessionScore(sessionData);
      console.log('[SessionEngine] ✅ Session score saved to database');

      this.emit('session:end', sessionData);
      backendEmitter.emit('session:end', sessionData);
    } catch (err) {
      console.error('[SessionEngine] ❌ Failed to save session score:', err.message);
    }

    // Clear idle watchdog and reset context so UI does not stay stuck on stale data
    if (this._idleCheckInterval) {
      clearInterval(this._idleCheckInterval);
      this._idleCheckInterval = null;
    }

    this.reset();
    backendEmitter.emit('telemetry:state', { state: 'stopped', game: ctx.session?.source || 'iracing', reason: 'idle-timeout' });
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
      // Build minimal payload for UI gauges (Sacred Stream / Legend HUD)
      const enrichedFrame = {
        game: (IRacingSessionContext.session.sessionId?.startsWith('ir_') ? 'iracing' : (IRacingSessionContext.session.sessionId ? 'lmu' : undefined)),
        speed: IRacingSessionContext.live.speed,
        gear: IRacingSessionContext.live.gear,
        rpm: IRacingSessionContext.live.rpm,
        throttle: IRacingSessionContext.live.throttle,
        brake: IRacingSessionContext.live.brake,
        clutch: IRacingSessionContext.live.clutch,
        steering: IRacingSessionContext.live.steering,
        lapDistPct: IRacingSessionContext.live.lapDistPct,
        currentLap: IRacingSessionContext.lap.currentLap,
        delta: IRacingSessionContext.live.delta,
        onTrack: IRacingSessionContext.live.onTrack,
        inPits: IRacingSessionContext.live.inPits,
        currentLap: IRacingSessionContext.lap.currentLap,
        currentLapTime: IRacingSessionContext.lap.currentLapTime,
        // Extended Sacred Stream fields
        fuelLevel: IRacingSessionContext.live.fuelLevel,
        latAccel: IRacingSessionContext.live.latAccel,
        longAccel: IRacingSessionContext.live.longAccel,
        // Golden Seal flat pins (for iRacing widgets)
        core_speed: IRacingSessionContext.live.speed,
        core_rpm: IRacingSessionContext.live.rpm,
        core_gear: IRacingSessionContext.live.gear,
        input_throttle: IRacingSessionContext.live.throttle,
        input_brake: IRacingSessionContext.live.brake,
        input_clutch: IRacingSessionContext.live.clutch,
        input_steering: IRacingSessionContext.live.steering,
        anchor_pct: IRacingSessionContext.live.lapDistPct,
        anchor_lap: IRacingSessionContext.lap.currentLap,
        time_current: IRacingSessionContext.lap.currentLapTime,
        fuel_liters: IRacingSessionContext.live.fuelLevel,
        g_lat: IRacingSessionContext.live.latAccel,
        g_long: IRacingSessionContext.live.longAccel,
        state_on_track: IRacingSessionContext.live.onTrack,
        state_in_pits: IRacingSessionContext.live.inPits,
        state_is_replay: IRacingSessionContext.live.isReplay,
        meta: { source: 'session-engine', processed: true }
      };

      // 1. Emit locally for internal listeners
      this.emit('telemetry:frame', enrichedFrame);

      // 2. Emit globally for UI consumption via router.js bridge
      backendEmitter.emit('telemetry:frame', enrichedFrame);

      this._lastFrameEmit = now;
    }
  }

  _emitThrottledContext(now) {
    if (now - this._lastContextEmit >= this.CONTEXT_EMIT_RATE) {
      const context = this.getContext();
      // Internal emission is fine, but avoid global re-emission of the entire tree
      this.emit('session:context', context);

      // Slim context for renderer: only essentials to avoid UI freeze
      const slimContext = {
        game: (context.session?.sessionId?.startsWith('ir_') ? 'iracing' : (context.meta?.source || context.session?.source)),
        session: {
          sessionId: context.session?.sessionId,
          trackName: context.session?.trackName,
          carName: context.session?.carName,
          totalLapsComplete: context.lap?.totalLapsComplete,
          currentLap: context.lap?.currentLap
        },
        lap: {
          bestLap: context.lap?.bestLap,
          lastCompletedLap: context.lap?.lastCompletedLap,
          bestSectors: context.lap?.bestSectors,
          currentSectors: context.lap?.currentSectors,
          lastNLaps: Array.isArray(context.lap?.lastNLaps) ? context.lap.lastNLaps.slice(0, 5) : []
        },
        live: {
          delta: context.live?.delta,
          onTrack: context.live?.onTrack,
          inPits: context.live?.inPits
        },
        driver: {
          driverId: context.driver?.driverId,
          name: context.driver?.name,
          style: context.driver?.style
        },
        meta: {
          source: context.meta?.source
        }
      };

      backendEmitter.emit('session:context', slimContext);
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

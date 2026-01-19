// backend/router.js
// Telemetry router for HTTP API
// Note: Full adapter management happens in Electron main process.
// This module provides lightweight stubs for the backend HTTP server.

const emitter = require('../shared/services/backendEmitter.cjs');
const AcademyRouter = require('./router/AcademyRouter.cjs');
const motecExporter = require('./services/MotecExporter.cjs');
const automationManager = require('./services/AutomationManager.cjs');

// Lazy-load native adapters to prevent crashes if Koffi isn't available
let iracingAdapter = null;
// let accReader = null;
let pmrAdapter = null;
let mozaAdapter = null;
let aceAdapter = null;
let accAdapterCustom = null;

function getIRacingAdapter() {
  if (!iracingAdapter) {
    try {
      console.log('[router] 🏛️ Loading iRacing Sovereign Native Adapter...');
      iracingAdapter = require('../iRacing/adapter/iracing-adapter-native.cjs');

      // Wire up events
      iracingAdapter.on('SessionInfo', (data) => {
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:sessionInfo', data });
        }
      });

      iracingAdapter.on('Connected', () => {
        emitter.emit('telemetry:state', { state: 'running', game: 'iracing' });
      });

      iracingAdapter.on('Disconnected', () => {
        emitter.emit('telemetry:state', { state: 'stopped', game: 'iracing' });
      });

    } catch (e) {
      console.warn('[router] iRacing native adapter not available:', e.message);
      console.error(e.stack);
      iracingAdapter = new (require('events').EventEmitter)();
      iracingAdapter.start = async () => false;
      iracingAdapter.stop = () => { };
    }
  }
  return iracingAdapter;
}

// getACCReader removed


function getPmrAdapter() {
  if (!pmrAdapter) {
    try {
      // In Desktop mode, the Main Process handles high-perf telemetry ports.
      // We skip local binding here to avoid 'EADDRINUSE' conflicts (7576/7573).
      if (process.parentPort) {
        console.log('[router] 🏛️ Desktop Mode: Using Main Process for PMR ingestion. Skipping local adapter binding.');
        pmrAdapter = { start: () => { }, stop: () => { }, on: () => { } };
        return pmrAdapter;
      }

      console.log('[router] 🏛️ Loading PMR Standard Template Adapter...');
      const PmrTemplateAdapter = require('../PMR/adapter/standard/pmr-adapter.cjs');

      pmrAdapter = new PmrTemplateAdapter({
        port: 7576,
        simhubPort: 7573,
        usePitHouseMode: true
      });

      // Wire up Standard Template events to the Cathedral Loop
      pmrAdapter.on('telemetry:frame', (frame) => {
        emitter.emit('telemetry:frame', frame);
      });

      pmrAdapter.on('telemetry:sessionInfo', (sessionInfo) => {
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        sessionEngine.updateSessionInfo(sessionInfo);
        emitter.emit('telemetry:sessionInfo', sessionInfo);
      });

      pmrAdapter.on('telemetry:state', (state) => {
        ACTIVE_STATE.pmrActive = state.state === 'running';
        emitter.emit('telemetry:state', state);
      });

      console.log('[router] ✅ PMR Standard Template loaded and wired');
    } catch (e) {
      console.error('[router] ❌ PMR standard adapter load failed:', e.message);
      pmrAdapter = { start: async () => { console.error('[router] PMR start called on STUB'); }, stop: () => { } };
    }
  }
  return pmrAdapter;
}

function getAceAdapter() {
  if (!aceAdapter) {
    try {
      console.log('[router] 🏛️ Loading ACE (Assetto Corsa EVO) Adapter...');
      const AceAdapter = require('../ACE/adapter/ace-adapter.cjs');

      aceAdapter = new AceAdapter();

      // Wire up to Cathedral Loop
      aceAdapter.on('telemetry:frame', (frame) => {
        emitter.emit('telemetry:frame', frame);
      });

      console.log('[router] ✅ ACE Adapter loaded and wired');
    } catch (e) {
      console.error('[router] ❌ ACE adapter load failed:', e.message);
      aceAdapter = { start: () => { }, stop: () => { }, on: () => { } };
    }
  }
  return aceAdapter;
}

function getAccAdapter() {
  if (!accAdapterCustom) {
    try {
      console.log('[router] 🏛️ Loading ACC (Competizione) Custom Adapter...');
      const AccAdapter = require('../ACC/adapter/acc-adapter.cjs');
      accAdapterCustom = new AccAdapter();
      accAdapterCustom.on('telemetry:frame', (frame) => {
        emitter.emit('telemetry:frame', frame);
      });
      accAdapterCustom.on('telemetry:sessionInfo', (sessionInfo) => {
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        sessionEngine.updateSessionInfo(sessionInfo);
        emitter.emit('telemetry:sessionInfo', sessionInfo);
      });
      console.log('[router] ✅ ACC Adapter loaded');
    } catch (e) {
      console.error('[router] ❌ ACC adapter load failed:', e.message);
      accAdapterCustom = { start: () => { }, stop: () => { }, on: () => { } };
    }
  }
  return accAdapterCustom;
}

function getMozaAdapter() {
  if (!mozaAdapter) {
    try {
      console.log('[router] 🏛️ Loading Moza Sovereign Adapter (Class)...');
      const MozaAdapter = require('../MOZA_SDK/adapter/moza-adapter.cjs');
      mozaAdapter = new MozaAdapter();

      // Wire up hardware input events
      mozaAdapter.on('hardware:input', (data) => {
        emitter.emit('hardware:input', data);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'hardware:input', data });
        }
      });

      mozaAdapter.on('hardware:state', (state) => {
        ACTIVE_STATE.hardwareActive = state.state === 'running';
        emitter.emit('hardware:state', state);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'hardware:state', data: state });
        }
      });

    } catch (e) {
      console.warn('[router] Moza adapter not available:', e.message);
      mozaAdapter = { start: async () => false, stop: () => { }, getHardwareOverlay: () => null };
    }
  }
  return mozaAdapter;
}

const ACTIVE_STATE = {
  game: null,
  running: false,
  lastSample: null,
  hardwareActive: false,
};

let driverContext = null;
let GLOBAL_SIM_CONFIG = null;
let sessionStartTime = null;

function getSessionRelativeTime() {
  if (!sessionStartTime) return 0;
  // Use high-resolution timer for strict MoTeC monotonicity
  return (performance.now() - sessionStartTime) / 1000;
}

if (process.parentPort) {
  process.parentPort.on('message', async (event) => {
    const { type, data } = event.data;
    if (type === 'app:initializeConfig') {
      console.log('[router] ⚙️ Sim Config Received:', data.ipc?.channelPrefix || 'default');
      GLOBAL_SIM_CONFIG = data;
    } else if (type === 'driver:context') {
      console.log('[router] 🪪 Received driver context:', data?.profile?.displayName || 'Anonymous');
      driverContext = data;
      // Sync with services
      try {
        if (data && data.profile) {
          require('./services/ai-local-advisor.cjs').setDriverContext(data);
          require('./services/voice-coach.cjs').setDriverContext(data);
        }
      } catch (e) {
        console.warn('[router] Failed to sync driver context with services:', e.message);
      }
    } else if (type === 'session:getContext') {
      const sessionEngine = require('../shared/services/SessionEngine.cjs');
      process.parentPort.postMessage({ type: 'session:getContext:response', data: sessionEngine.getContext() });
    } else if (type === 'session:setCoachingMode') {
      const sessionEngine = require('../shared/services/SessionEngine.cjs');
      sessionEngine.setCoachingMode(data);
      console.log('[router] 🎤 Coaching Mode set to:', data);
    } else if (type === 'telemetry:start') {
      console.log('[router] 🏁 Starting telemetry for game:', data?.game);
      try {
        await startTelemetry({ game: data?.game || 'acc' });
      } catch (e) {
        console.error('[router] Failed to start telemetry:', e.message);
      }
    } else if (type === 'telemetry:stop') {
      console.log('[router] 🛑 Stopping telemetry');
      stopTelemetry();
    } else if (type.startsWith('automation:')) {
      let result;
      try {
        switch (type) {
          case 'automation:get-status':
            result = automationManager.getAutomationStatus();
            break;
          case 'automation:dispatch':
            result = await automationManager.dispatch(data.command, data.params);
            break;
          default:
            result = { ok: false, error: 'Unknown automation IPC type' };
        }
        process.parentPort.postMessage({ type: `${type}:response`, data: result });
      } catch (e) {
        console.error('[router] Automation IPC error for', type, e);
        process.parentPort.postMessage({ type: `${type}:response`, data: { ok: false, error: e.message } });
      }
    } else if (type.startsWith('academy:')) {
      // Forward academy requests to AcademyRouter
      let result;
      try {
        switch (type) {
          case 'academy:getRecommendation':
            result = await AcademyRouter.getRecommendation(data.driverId);
            break;
          case 'academy:completeDrill':
            result = await AcademyRouter.completeDrill(data.driverId, data.moduleId);
            break;
          case 'academy:getModuleLibrary':
            result = await AcademyRouter.getModuleLibrary();
            break;
          case 'academy:getMasteryState':
            result = await AcademyRouter.getMasteryState(data.driverId);
            break;
          case 'academy:getDrillHistory':
            result = await AcademyRouter.getDrillHistory(data.driverId);
            break;
          case 'academy:getNarrative':
            result = await AcademyRouter.getNarrative(data.driverId);
            break;
          default:
            result = { ok: false, error: 'Unknown academy IPC type' };
        }
        process.parentPort.postMessage({ type: `${type}:response`, data: result });
      } catch (e) {
        console.error('[router] Academy IPC error for', type, e);
        process.parentPort.postMessage({ type: `${type}:response`, data: { ok: false, error: e.message } });
      }
    }
  });
}

// Bridge backend events to Electron main process (if running as utilityProcess)
emitter.on('telemetry:sample', (sample) => {
  setLastSample(sample);
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:sample', data: sample });
  }
});

emitter.on('driver:skillUpdated', (snapshot) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'driver:skillUpdated', data: snapshot });
  }
});

emitter.on('driver:progressionUpdate', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'driver:progressionUpdate', data });
  }
});

emitter.on('telemetry:state', (state) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:state', data: state });
  }
});

emitter.on('telemetry:metadata', (metadata) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:metadata', data: metadata });
  }
});

emitter.on('telemetry:sessionInfo', (sessionInfo) => {
  // Sync MoTeC metadata
  motecExporter.currentSession = {
    ...motecExporter.currentSession,
    venue: sessionInfo.trackName || sessionInfo.TrackName || motecExporter.currentSession.venue,
    vehicle: sessionInfo.carName || sessionInfo.CarName || motecExporter.currentSession.vehicle
  };

  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:sessionInfo', data: sessionInfo });
  }
});

// --- Cathedral Loop Event Bridges ---

emitter.on('telemetry:frame', (frame) => {
  const sessionEngine = require('../shared/services/SessionEngine.cjs');
  const hardwareOverlay = getHardwareOverlay();

  // Update the brain with the multi-source frame
  sessionEngine.updateFromTelemetry(frame, hardwareOverlay);

  // --- MOTEC PIPELINE (The "Export" Leg of the OS) ---
  const unifiedSample = {
    time: getSessionRelativeTime(),
    rpm: frame.signals?.rpm || frame.carState?.rpm || 0,
    speed: frame.signals?.speedKmh || frame.carState?.speedKph || 0,
    gear: frame.signals?.gear !== undefined ? frame.signals.gear : frame.carState?.gear || 0,
    throttle: frame.signals?.throttle || frame.carState?.throttle || 0,
    brake: frame.signals?.brake || frame.carState?.brake || 0,
    steering: frame.signals?.steering || frame.carState?.steeringAngle || 0,
    gForce: {
      lat: frame.signals?.gLat || 0,
      lon: frame.signals?.gLong || 0,
      vert: frame.signals?.gVert || 0
    },
    tyres: {
      temps: frame.signals?.tireTemps || [0, 0, 0, 0],
      pressures: frame.signals?.tirePressures || [0, 0, 0, 0]
    }
  };
  motecExporter.addSample(unifiedSample);

  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:frame', data: frame });
  }
});

// Bridge Automation Events
emitter.on('automation:sap:event', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'automation:sap:event', data });
  }
});

emitter.on('automation:rlc:stage', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'automation:rlc:stage', data });
  }
});

emitter.on('telemetry:ffb:clipping', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:ffb:clipping', data });
  }
});

emitter.on('telemetry:lapCompleted', (lapEvent) => {
  console.log(`[router] Lap ${lapEvent.lapNumber} completed - ${lapEvent.lapTimeSeconds}s`);

  // Mark beacon in MoTeC log using relative time
  motecExporter.addBeacon(getSessionRelativeTime());
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:lapCompleted', data: lapEvent });
  }
});

emitter.on('telemetry:sessionInfo', (info) => {
  // Update MoTeC metadata for CSV headers
  if (motecExporter.isRecording) {
    motecExporter.sessionMeta.venue = info.TrackName || info.trackName || 'Unknown Track';
    motecExporter.sessionMeta.vehicle = info.CarName || info.carName || 'Unknown Car';
  }
});

emitter.on('analysis:setupResult', (result) => {
  console.log(`[router] Setup analysis: ${result.classification}`);
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'analysis:setupResult', data: result });
  }
});

emitter.on('ai:adviceGenerated', (advice) => {
  console.log(`[router] AI advice generated for lap ${advice.context?.lapNumber}`);
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'ai:adviceGenerated', data: advice });
  }
});

// Initialize Cathedral Loop services
try {
  require('../shared/services/SessionEngine.cjs'); // Lap detection & Context management
  const setupAnalyzer = require('../shared/services/setup-analyzer.cjs');
  setupAnalyzer.init(); // Setup analysis
  const playbookEngine = require('../shared/services/PlaybookEngine.cjs');
  playbookEngine.init(); // Playbook matching
  const aiAdvisor = require('./services/ai-local-advisor.cjs');
  aiAdvisor.init(); // LM Studio integration

  // Phase 5: Strategist Layer
  require('./services/StrategyEngine.cjs');
  require('./services/PitOptimizer.cjs');

  // 🎙️ VoiceCoach - Initialize with global config for ElevenLabs
  const voiceCoach = require('./services/voice-coach.cjs');
  const fs = require('fs');
  const path = require('path');

  try {
    const globalPath = path.join(process.cwd(), 'configs', 'global.json');
    if (fs.existsSync(globalPath)) {
      const globalConfig = JSON.parse(fs.readFileSync(globalPath, 'utf8'));
      const voiceSettings = globalConfig.voice || {};
      const aiSettings = globalConfig.intelligence || {};

      voiceCoach.configure({
        apiKey: voiceSettings.apiKey || process.env.ELEVENLABS_API_KEY,
        voiceId: voiceSettings.voiceId || 'pNInz6obpgDQGcFmaJgB',
        enabled: voiceSettings.enabled ?? !!process.env.ELEVENLABS_API_KEY
      });

      aiAdvisor.configure({
        apiUrl: aiSettings.apiUrl || 'http://127.0.0.1:1234'
      });
      console.log(`[router] 🎙️ VoiceCoach configured (enabled=${voiceSettings.enabled})`);
      console.log(`[router] 🧠 AIAdvisor configured (url=${aiSettings.apiUrl})`);
    }
  } catch (e) {
    console.warn('[router] Could not load global config for VoiceCoach:', e.message);
  }

  voiceCoach.init();
  const voiceTriggers = require('./services/voiceTriggers.cjs');
  voiceTriggers.init();
  console.log('[router] 🏛️ Cathedral Loop services initialized');
} catch (e) {
  console.warn('[router] Cathedral Loop init failed:', e.message);
}

// Voice output IPC bridge
emitter.on('voice:speak', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'voice:speak', data });
  }
});

function stopActive(reason = 'stop') {
  if (ACTIVE_STATE.game === 'iracing') {
    getIRacingAdapter().stop();
  } else if (ACTIVE_STATE.game === 'acc') {
    getAccAdapter().stop();
  }

  ACTIVE_STATE.game = null;
  ACTIVE_STATE.running = false;
  sessionStartTime = null;

  // Finalize MoTeC export
  motecExporter.finalize().then(path => {
    if (path) console.log(`[router] MoTeC telemetry exported to: ${path}`);
  });

  emitter.emit('telemetry:state', { state: 'stopped', reason });
}

async function startTelemetry({ game, host, port }) {
  stopActive('restart');

  console.log(`[router] Telemetry start requested for ${game}`);

  let success = false;

  if (game === 'iracing') {
    const adapter = getIRacingAdapter();
    await adapter.start();
    success = true;


  } else if (game === 'pmr') {
    try {
      getPmrAdapter().start();
      success = true;
    } catch (e) {
      console.error('[router] Failed to start PMR adapter:', e.message);
      success = false;
    }
  } else if (game === 'acevo' || game === 'ace') {
    try {
      getAceAdapter().start();
      success = true;
    } catch (e) {
      console.error('[router] Failed to start ACE adapter:', e.message);
      success = false;
    }
  } else if (game === 'acc') {
    try {
      getAccAdapter().start();
      success = true;
    } catch (e) {
      console.error('[router] Failed to start ACC adapter:', e.message);
      success = false;
    }
  } else {
    // Other games might use UDP listeners (not yet fully ported to this router)
    console.warn(`[router] No native adapter for ${game}, state only.`);
    success = true;
  }

  if (success) {
    ACTIVE_STATE.game = game;
    ACTIVE_STATE.running = true;
    sessionStartTime = performance.now();

    // Initialize MoTeC recording session (Shared Core Lifecycle)
    motecExporter.startSession({
      sim: game,
      venue: 'Detecting...', // Will be updated by SessionInfo events
      vehicle: 'Detecting...'
    });

    // Initialize Automation Manager for the specific game
    automationManager.init(game);

    emitter.emit('telemetry:state', { state: 'running', game });
  }

  return { ok: success };
}

function stopTelemetry() {
  stopActive('manual');
  return { ok: true };
}

async function testTelemetry({ game, host, port }) {
  console.log(`[router] Telemetry test requested for ${game}`);
  // For iRacing/ACC, testing is synonymous with starting for a moment
  return { ok: true };
}

// MCVP (Micro Control & Visibility Protocol) State Generator
function getMCVPState() {
  const SessionEngine = require('../shared/services/SessionEngine.cjs');
  const ctx = SessionEngine.getContext();

  if (!ctx || !ctx.session.sessionId) {
    return { status: "waiting_for_session" };
  }

  // Cathedral Schema v1.0 (Token-optimized for LLM consumption)
  return {
    timestamp: Date.now(),
    session: {
      track: ctx.session.trackName,
      car: ctx.session.carName,
      isFixedSetup: ctx.session.IsFixedSetup || false,
      weather: ctx.session.weather
    },
    driver: {
      speedKph: Math.round(ctx.live.speed),
      gear: ctx.live.gear,
      inputs: {
        t: Math.round(ctx.live.throttle * 100),
        b: Math.round(ctx.live.brake * 100),
        s: Math.round(ctx.live.steering * 1)
      },
      delta: ctx.live.delta ? parseFloat(ctx.live.delta.toFixed(3)) : 0
    },
    lap: {
      current: ctx.lap.currentLap,
      lastTime: ctx.lap.lastCompletedLap?.lapTime ? (ctx.lap.lastCompletedLap.lapTime / 1000).toFixed(3) : null,
      valid: !(ctx.flags.incidentsThisLap > 0)
    },
    semantic: {
      // Future: Add inferred corner events here (e.g. "braking_late")
      incidents: ctx.flags.incidentsThisLap,
      onTrack: ctx.live.onTrack,
      inPits: ctx.live.inPits
    },
    strategy: require('./services/StrategyEngine.cjs').lastPrediction || {
      status: "initializing_model"
    }
  };
}

function getLastSample() {
  return ACTIVE_STATE.lastSample;
}

// Allow external modules to update the last sample (e.g., from IPC)
function setLastSample(sample) {
  ACTIVE_STATE.lastSample = sample;
}

// Voice coach configuration
function configureVoiceCoach(config) {
  try {
    const voiceCoach = require('./services/voice-coach.cjs');
    voiceCoach.configure(config);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// --- HARDWARE TELEMETRY (Dual-Intake) ---

/**
 * Start hardware telemetry (Moza SDK)
 * This runs in parallel with game telemetry
 */
async function startHardwareTelemetry() {
  console.log('[router] Starting hardware telemetry (Moza)...');
  try {
    const success = await getMozaAdapter().start();
    return { ok: success };
  } catch (e) {
    console.error('[router] Hardware telemetry start failed:', e.message);
    return { ok: false, error: e.message };
  }
}

/**
 * Stop hardware telemetry
 */
function stopHardwareTelemetry() {
  console.log('[router] Stopping hardware telemetry...');
  getMozaAdapter().stop();
  return { ok: true };
}

/**
 * Get current hardware overlay for frame merge
 */
function getHardwareOverlay() {
  return getMozaAdapter().getHardwareOverlay ? getMozaAdapter().getHardwareOverlay() : null;
}

const aceStaticService = require('../services/ace-static-service.cjs');

function getAceStaticScan() {
  return aceStaticService.getStaticScan();
}

function getAceMetadata() {
  return aceStaticService.getMetadata();
}


// Emergency Finalize on Dirty Exit
process.on('SIGINT', async () => {
  console.log('[router] SIGINT received. Emergency MoTeC finalize...');
  await motecExporter.finalize();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('[router] SIGTERM received. Emergency MoTeC finalize...');
  await motecExporter.finalize();
  process.exit(0);
});

module.exports = {
  startTelemetry,
  stopTelemetry,
  testTelemetry,
  getLastSample,
  setLastSample,
  configureVoiceCoach,
  getMCVPState,
  // Dual-Intake Hardware
  startHardwareTelemetry,
  stopHardwareTelemetry,
  getHardwareOverlay,
  // ACE static block endpoints
  getAceStaticScan,
  getAceMetadata,
};


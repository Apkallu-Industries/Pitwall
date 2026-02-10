// backend/router.js
// Telemetry router for HTTP API
// Note: Full adapter management happens in Electron main process.
// This module provides lightweight stubs for the backend HTTP server.

const { fork } = require('child_process');
const path = require('path');
const emitter = require('../shared/services/backendEmitter.cjs');
const AcademyRouter = require('./router/AcademyRouter.cjs');
const motecExporter = require('./services/MotecExporter.cjs');
const automationManager = require('./services/AutomationManager.cjs');
const { validateCornerPayload } = require('../shared/services/CornerPayloadValidator.cjs');

// Lazy-load native adapters to prevent crashes if Koffi isn't available
let iracingAdapter = null;
let pmrAdapter = null;
let mozaAdapter = null;
let aceAdapter = null;
let accAdapter = null;
let lmuAdapter = null;
let rennsportAdapter = null;
let iracingWorker = null;

function getIRacingAdapter() {
  if (!iracingAdapter) {
    try {
      // 🔧 Feature-flagged adapter loading (N-API vs Legacy)
      const config = require('../config/iracing.cjs');
      const source = (config.source || 'legacy').toLowerCase();

      if (source === 'napi' || source === 'unknown') {
        console.log('[router] 🏛️ Loading iRacing N-API Adapter...');
        try {
          const { IracingAdapterNapi } = require('../iRacing/adapter/index.cjs');
          iracingAdapter = new IracingAdapterNapi({
            tickRateHz: config.tickRateHz,
            timeoutMs: config.timeoutMs
          });
          console.log('[router] ✅ N-API adapter instance created');
        } catch (err) {
          console.error('[router] ❌ N-API adapter failed to load:', err.message);
          throw err;
        }

      }

      // Wire up events - CRITICAL: Forward telemetry:frame to Cathedral Loop
      iracingAdapter.on('telemetry:frame', (frame) => {
        emitter.emit('telemetry:frame', frame);
        // 🏛️ SOVEREIGN BRIDGE: Forward to Electron Main Process
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:frame', data: frame });
        }
      });

      iracingAdapter.on('telemetry:sessionInfo', (data) => {
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        sessionEngine.updateSessionInfo(data);

        emitter.emit('telemetry:sessionInfo', data);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:sessionInfo', data });
          // Mission Control: Send handshake
          process.parentPort.postMessage({
            type: 'handshake',
            data: { gameId: 'iracing', version: '4.0.2', ready: true }
          });
        }
      });

      // 🏛️ SOVEREIGN SYNCHRONIZATION: Forward full structured context to UI
      const sessionEngine = require('../shared/services/SessionEngine.cjs');
      const applyTelemetryDetail = (profile) => {
        if (!iracingAdapter?.setTelemetryDetail) return;
        const rank = (profile?.rank || '').toUpperCase();
        const detail = rank === 'PLATINUM' ? 'full' : rank === 'GOLD' ? 'medium' : 'low';
        iracingAdapter.setTelemetryDetail(detail);
        console.log(`[router] Telemetry detail set to ${detail} (rig rank: ${rank || 'UNKNOWN'})`);
      };

      sessionEngine.on('rig:profile', applyTelemetryDetail);
      const currentProfile = sessionEngine.getContext()?.rigProfile;
      if (currentProfile) applyTelemetryDetail(currentProfile);

      sessionEngine.on('session:context', (context) => {
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'session:context', data: context });
        }
      });

      iracingAdapter.on('telemetry:state', (state) => {
        emitter.emit('telemetry:state', state);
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

async function startIracingWorker() {
  if (iracingWorker) {
    iracingWorker.kill();
    iracingWorker = null;
  }

  return new Promise((resolve) => {
    const workerPath = path.resolve(__dirname, '..', 'iRacing', 'adapter', 'iracing-worker.cjs');
    let resolved = false;
    const timeout = setTimeout(() => {
      if (resolved) return;
      resolved = true;
      if (iracingWorker) {
        iracingWorker.kill();
        iracingWorker = null;
      }
      resolve(false);
    }, 7000);

    iracingWorker = fork(workerPath, [], {
      env: { ...process.env, IRACING_WORKER_CHILD: '1' },
      stdio: ['inherit', 'inherit', 'inherit', 'ipc']
    });

    iracingWorker.on('message', (msg) => {
      const { type, data } = msg || {};

      if (type === 'telemetry:frame') {
        emitter.emit('telemetry:frame', data);
        ACTIVE_STATE.lastFrame = Date.now();
      } else if (type === 'telemetry:sessionInfo') {
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        sessionEngine.updateSessionInfo(data);
        emitter.emit('telemetry:sessionInfo', data);
      } else if (type === 'telemetry:state') {
        emitter.emit('telemetry:state', data);
        if (!resolved && data?.state === 'running') {
          resolved = true;
          clearTimeout(timeout);
          resolve(true);
        }
        if (!resolved && data?.state === 'stopped') {
          resolved = true;
          clearTimeout(timeout);
          resolve(false);
        }
      } else if (type === 'telemetry:heartbeat') {
        // Surface heartbeat as state when stale
        if (data?.status === 'stale' && ACTIVE_STATE.game === 'iracing') {
          emitter.emit('telemetry:state', { state: 'reconnecting', game: 'iracing', reason: 'heartbeat-stale' });
        }
      } else if (type === 'handshake') {
        if (!resolved) {
          resolved = true;
          clearTimeout(timeout);
          resolve(true);
        }
      }
    });

    iracingWorker.on('exit', (code) => {
      iracingWorker = null;
      emitter.emit('telemetry:state', { state: 'stopped', game: 'iracing', reason: `worker-exit-${code}` });
    });

    iracingWorker.send({ type: 'start' });
  });
}

function stopIracingWorker() {
  return new Promise((resolve) => {
    if (!iracingWorker) return resolve();

    const proc = iracingWorker;
    iracingWorker = null;

    let done = false;
    const t = setTimeout(() => {
      if (done) return;
      done = true;
      try { proc.kill(); } catch (e) { }
      resolve();
    }, 2000);

    proc.once('exit', () => {
      if (done) return;
      done = true;
      clearTimeout(t);
      resolve();
    });

    try {
      proc.send({ type: 'stop' });
    } catch (e) {
      done = true;
      clearTimeout(t);
      try { proc.kill(); } catch (err) { }
      resolve();
    }
  });
}

// getACCReader removed


function getPmrAdapter() {
  if (!pmrAdapter) {
    try {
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

      if (process.parentPort) {
        process.parentPort.postMessage({
          type: 'handshake',
          data: { gameId: 'pmr', version: '4.0.2', ready: true }
        });
      }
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

      if (process.parentPort) {
        process.parentPort.postMessage({
          type: 'handshake',
          data: { gameId: 'acevo', version: '4.0.2', ready: true }
        });
      }
    } catch (e) {
      console.error('[router] ❌ ACE adapter load failed:', e.message);
      aceAdapter = { start: () => { }, stop: () => { }, on: () => { } };
    }
  }
  return aceAdapter;
}

function getAccAdapter() {
  if (!accAdapter) {
    try {
      console.log('[router] 🏛️ Loading ACC Sovereign Adapter...');
      const AccAdapter = require('../ACC/adapter/acc-adapter.cjs');
      accAdapter = new AccAdapter();

      accAdapter.on('telemetry:frame', (frame) => {
        emitter.emit('telemetry:frame', frame);
      });
      accAdapter.on('telemetry:sessionInfo', (sessionInfo) => {
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        sessionEngine.updateSessionInfo(sessionInfo);
        emitter.emit('telemetry:sessionInfo', sessionInfo);
      });
      accAdapter.on('telemetry:state', (s) => {
        ACTIVE_STATE.running = (s.state === 'running');
        ACTIVE_STATE.game = s.game;
        emitter.emit('telemetry:state', s);
      });

      console.log('[router] ✅ ACC Adapter loaded');

      if (process.parentPort) {
        process.parentPort.postMessage({
          type: 'handshake',
          data: { gameId: 'acc', version: '4.0.2', ready: true }
        });
      }
    } catch (err) {
      console.error('[router] ❌ FAILED to load ACC Adapter:', err.message);
      accAdapter = { start: () => { }, stop: () => { }, on: () => { } };
    }
  }
  return accAdapter;
}

function getLmuAdapter() {
  if (!lmuAdapter) {
    try {
      console.log('[router] 🏛️ Loading LMU Sovereign Adapter...');
      const LmuAdapter = require('../LMU/adapter/lmu-adapter.cjs');
      lmuAdapter = new LmuAdapter();

      lmuAdapter.on('telemetry:frame', (frame) => {
        emitter.emit('telemetry:frame', frame);
      });
      lmuAdapter.on('telemetry:sessionInfo', (sessionInfo) => {
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        sessionEngine.updateSessionInfo(sessionInfo);
        emitter.emit('telemetry:sessionInfo', sessionInfo);
      });
      lmuAdapter.on('telemetry:state', (s) => {
        ACTIVE_STATE.running = (s.state === 'running');
        ACTIVE_STATE.game = s.game;
        emitter.emit('telemetry:state', s);
      });
      lmuAdapter.on('telemetry:standings', (standings) => {
        emitter.emit('telemetry:standings', standings);
      });

      // Pit Stop Detection Events
      lmuAdapter.on('telemetry:pitState', (pitEvent) => {
        emitter.emit('telemetry:pitState', pitEvent);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:pitState', data: pitEvent });
          process.parentPort.postMessage({ type: 'lmu:pitState', data: pitEvent });
        }
      });

      // Race Control Events (flags, weather, session state)
      lmuAdapter.on('telemetry:raceControl', (raceControl) => {
        emitter.emit('telemetry:raceControl', raceControl);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:raceControl', data: raceControl });
          process.parentPort.postMessage({ type: 'lmu:raceControl', data: raceControl });
        }
      });

      // Live Deltas (gap to leader, sector times, battle info)
      lmuAdapter.on('telemetry:liveDeltas', (deltas) => {
        emitter.emit('telemetry:liveDeltas', deltas);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:liveDeltas', data: deltas });
          process.parentPort.postMessage({ type: 'lmu:liveDeltas', data: deltas });
        }
      });

      // Track Map Data (one-off)
      lmuAdapter.on('telemetry:trackMap', (mapData) => {
        emitter.emit('telemetry:trackMap', mapData);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:trackMap', data: mapData });
          process.parentPort.postMessage({ type: 'lmu:trackMap', data: mapData });
        }
      });

      // Vehicle Info (Manufacturer/Model resolution)
      lmuAdapter.on('telemetry:vehicleInfo', (vehicleInfo) => {
        emitter.emit('telemetry:vehicleInfo', vehicleInfo);
        if (process.parentPort) {
          process.parentPort.postMessage({ type: 'telemetry:vehicleInfo', data: vehicleInfo });
          process.parentPort.postMessage({ type: 'lmu:vehicleInfo', data: vehicleInfo });
        }
      });

      console.log('[router] ✅ LMU Adapter loaded');

      if (process.parentPort) {
        process.parentPort.postMessage({
          type: 'handshake',
          data: { gameId: 'lmu', version: '4.0.2', ready: true }
        });
      }
    } catch (err) {
      console.error('[router] ❌ FAILED to load LMU Adapter:', err.message);
      lmuAdapter = { start: () => { }, stop: () => { }, on: () => { } };
    }
  }
  return lmuAdapter;
}

function getRennsportAdapter() {
  if (!rennsportAdapter) {
    try {
      console.log('[router] 🏛️ Loading Rennsport Sovereign Adapter...');
      const RennsportAdapter = require('../Rennsport/adapter/rennsport-adapter.cjs');
      rennsportAdapter = new RennsportAdapter();

      rennsportAdapter.on('telemetry:frame', (frame) => {
        emitter.emit('telemetry:frame', frame);
      });
      rennsportAdapter.on('telemetry:sessionInfo', (sessionInfo) => {
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        sessionEngine.updateSessionInfo(sessionInfo);
        emitter.emit('telemetry:sessionInfo', sessionInfo);
      });
      rennsportAdapter.on('telemetry:state', (s) => {
        ACTIVE_STATE.running = (s.state === 'running');
        ACTIVE_STATE.game = s.game;
        emitter.emit('telemetry:state', s);
      });

      console.log('[router] ✅ Rennsport Adapter loaded');

      if (process.parentPort) {
        process.parentPort.postMessage({
          type: 'handshake',
          data: { gameId: 'rennsport', version: '4.0.2', ready: true }
        });
      }
    } catch (err) {
      console.error('[router] ❌ FAILED to load Rennsport Adapter:', err.message);
      rennsportAdapter = { start: () => { }, stop: () => { }, on: () => { } };
    }
  }
  return rennsportAdapter;
}

function getMozaAdapter() {
  if (!mozaAdapter) {
    try {
      console.log('[router] 🏛️ Loading Moza Sovereign Adapter (Class)...');
      const mozaPath = path.resolve(__dirname, '..', 'MOZA_SDK', 'adapter', 'moza-adapter.cjs');
      const MozaAdapter = require(mozaPath);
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
        const sessionEngine = require('../shared/services/SessionEngine.cjs');
        // Alignment: Prefer Steam ID for persistence to match Launcher UI lookup
        const primaryId = data?.steamid || data?.profile?.custId || null;
        if (primaryId) {
          sessionEngine.setDriverProfile({
            iRacingId: data?.profile?.custId,
            custId: primaryId, // Use as primary
            name: data?.personaname || data?.profile?.displayName,
            displayName: data?.personaname || data?.profile?.displayName
          });
        }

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
          case 'automation:setAhkEnabled':
            // Store AHK enabled state in automation manager
            automationManager.setAhkEnabled(data.enabled);
            result = { ok: true, enabled: data.enabled };
            console.log(`[router] AHK automation ${data.enabled ? 'ENABLED' : 'DISABLED'}`);
            break;
          default:
            result = { ok: false, error: 'Unknown automation IPC type' };
        }
        process.parentPort.postMessage({ type: `${type}:response`, data: result });
      } catch (e) {
        console.error('[router] Automation IPC error for', type, e);
        process.parentPort.postMessage({ type: `${type}:response`, data: { ok: false, error: e.message } });
      }
    } else if (type.startsWith('coaching:')) {
      // Coaching messages are handled by Game_Template/app.cjs where LMStudioBridge lives
      // This router just acknowledges/logs for legacy compatibility
      console.log(`[router] Coaching message ${type} - handled by game sidecar`);
      // No-op here; actual handler is in app.cjs parentPort.on('message')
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
  // Sync MoTeC metadata (both current and session meta)
  const venue = sessionInfo.trackName || sessionInfo.TrackName || 'Unknown Track';
  const vehicle = sessionInfo.carName || sessionInfo.CarName || 'Unknown Car';

  motecExporter.currentSession = {
    ...motecExporter.currentSession,
    venue: venue,
    vehicle: vehicle
  };

  if (motecExporter.isRecording) {
    motecExporter.sessionMeta.venue = venue;
    motecExporter.sessionMeta.vehicle = vehicle;
  }

  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:sessionInfo', data: sessionInfo });
  }
});

emitter.on('telemetry:standings', (standings) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:standings', data: standings });
  }
});

// --- Cathedral Loop Event Bridges ---

emitter.on('telemetry:frame', (frame) => {
  // --- LOOP PROTECTION ---
  if (frame.meta?.processed) {
    if (process.parentPort) {
      process.parentPort.postMessage({ type: 'telemetry:frame', data: frame });
    }
    return;
  }

  const sessionEngine = require('../shared/services/SessionEngine.cjs');
  const hardwareOverlay = getHardwareOverlay();

  // Update the brain with the multi-source frame
  sessionEngine.updateFromTelemetry(frame, hardwareOverlay);

  // --- SACRED STREAM NORMALIZATION ---
  // Ensure the UI gets a flat, predictable structure regardless of source
  const normalizedFrame = {
    ...frame,
    speed: frame.speed || frame.carState?.speedKph || frame.sample?.speedKmh || 0,
    rpm: frame.rpm || frame.carState?.rpm || frame.sample?.rpm || 0,
    gear: frame.gear !== undefined ? frame.gear : (frame.carState?.gear || frame.sample?.gear || 0),
    throttle: frame.throttle !== undefined ? frame.throttle : (frame.signals?.throttle?.pedal || (frame.carState?.throttle * 100) || 0),
    brake: frame.brake !== undefined ? frame.brake : (frame.signals?.brake?.pedal || (frame.carState?.brake * 100) || 0),
    clutch: frame.clutch !== undefined ? frame.clutch : (frame.signals?.clutch?.pedal || (frame.carState?.clutch * 100) || 0),
    steering: frame.steering !== undefined ? frame.steering : (frame.carState?.steeringAngle || frame.sample?.steering || 0),
    lapDistPct: frame.lapDistPct || frame.position?.lapDistPct || 0,
    currentLap: frame.currentLap || frame.position?.lap || 0,

    // --- SOVEREIGN OFFSET CANON (iRacing UI Compliance) ---
    core_speed: frame.speed || frame.carState?.speedKph || 0,
    core_rpm: frame.rpm || frame.carState?.rpm || 0,
    core_gear: frame.gear !== undefined ? frame.gear : (frame.carState?.gear || 0),
    anchor_pct: frame.lapDistPct || frame.position?.lapDistPct || 0,
    anchor_lap: frame.currentLap || frame.position?.lap || 0,
    time_current: frame.timing?.currentLapTime || frame.position?.lapCurrentLapTime || 0,
    time_last: frame.timing?.lastLapTime || frame.position?.lapLastLapTime || 0,
    time_best: frame.timing?.bestLapTime || frame.position?.lapBestLapTime || 0,
    fuel_liters: frame.raw?.fuel || 0,
    input_throttle: frame.throttle || (frame.carState?.throttle * 100) || 0,
    input_brake: frame.brake || (frame.carState?.brake * 100) || 0,
    input_clutch: frame.clutch || (frame.carState?.clutch * 100) || 0,
    input_steering: frame.steering || frame.carState?.steeringAngle || 0,
    g_lat: frame.raw?.latAccel || frame.g?.lat || 0,
    g_long: frame.raw?.longAccel || frame.g?.long || 0,
    g_vert: frame.raw?.vertAccel || frame.g?.vert || 0,
    state_on_track: frame.flags?.onTrack || false,
    state_in_pits: frame.flags?.isInPit || false,
    state_is_replay: frame.flags?.isReplay || false,
    tyre_temp_lf: frame.tyres?.LF?.temp || frame.tireTemps?.fl || 0,
    tyre_temp_rf: frame.tyres?.RF?.temp || frame.tireTemps?.fr || 0,
    tyre_temp_lr: frame.tyres?.LR?.temp || frame.tireTemps?.rl || 0,
    tyre_temp_rr: frame.tyres?.RR?.temp || frame.tireTemps?.rr || 0,

    meta: { ...frame.meta, normalized: true }
  };

  // --- MOTEC PIPELINE (The "Export" Leg of the OS) ---
  const unifiedSample = {
    time: getSessionRelativeTime(),
    rpm: normalizedFrame.rpm,
    speed: normalizedFrame.speed,
    gear: normalizedFrame.gear,
    throttle: normalizedFrame.throttle,
    brake: normalizedFrame.brake,
    steering: normalizedFrame.steering,
    gForce: {
      lat: frame.signals?.gLat || frame.latAccel || frame.raw?.latAccel || 0,
      lon: frame.signals?.gLong || frame.longAccel || frame.raw?.longAccel || 0,
      vert: frame.signals?.gVert || 0
    },
    tyres: {
      temps: frame.signals?.tireTemps || [normalizedFrame.tyre_temp_lf, normalizedFrame.tyre_temp_rf, normalizedFrame.tyre_temp_lr, normalizedFrame.tyre_temp_rr] || [0, 0, 0, 0],
      pressures: frame.signals?.tirePressures || [0, 0, 0, 0]
    }
  };
  motecExporter.addSample(unifiedSample);

  // Track last frame receipt for heartbeat monitoring
  ACTIVE_STATE.lastFrame = Date.now();

  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:frame', data: normalizedFrame });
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
  const sectorsStr = lapEvent.sectors ? `[${lapEvent.sectors.map(s => (s/1000).toFixed(3)).join(', ')}]` : 'none';
  console.log(`[router] 🏁 Lap ${lapEvent.lapNumber} completed - ${(lapEvent.lapTime/1000).toFixed(3)}s sectors=${sectorsStr}`);

  // Mark beacon in MoTeC log using relative time
  motecExporter.addBeacon(getSessionRelativeTime());
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:lapCompleted', data: lapEvent });
  }
});

// Corner analytics bridge
emitter.on('telemetry:corners', (payload) => {
  const validation = validateCornerPayload(payload);
  if (!validation.valid) {
    console.error('[router] Invalid telemetry:corners payload:', validation.errors);
    return;
  }
  const cornerCount = payload?.corners?.length || 0;
  const sampleSpeeds = payload?.corners?.slice(0, 3).map(c => `${c.id}:${c.entrySpeed?.toFixed(0) || '--'}/${c.apexSpeed?.toFixed(0) || '--'}/${c.exitSpeed?.toFixed(0) || '--'}`).join(' ') || 'none';
  console.log(`[router] 🔄 Corners for lap ${payload.lapNumber}: count=${cornerCount} samples=[${sampleSpeeds}]`);
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'telemetry:corners', data: payload });
  }
});

// Corner diagnostics relay
emitter.on('diagnostics:corners', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'diagnostics:corners', data });
  }
});

// Real-time corner performance updates (Stage 3 scoring)
emitter.on('corner:performance', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'iracing:cornerPerformance', data });
  }
});

// Phase 2C: Corner Timelines (from corner-detector → coaching pipeline)
emitter.on('corner:timelines', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'iracing:cornerTimelines', data });
  }
});

// Phase 2C: Coaching Hooks (from coaching-hooks → Deep Dive + Pit Chief)
emitter.on('corner:coachingHooks', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'iracing:coachingHooks', data });
  }
});

// Consolidated sessionInfo listener above handles MoTeC metadata.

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
  require('../shared/services/SacredStreamService.cjs');

  // 🎙️ VoiceCoach - Initialize with global config for ElevenLabs
  const voiceCoach = require('./services/voice-coach.cjs');
  const fs = require('fs');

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

  // 🎯 RealTimeCoach - The Track Whisper (Physics-driven dynamic coaching)
  const realTimeCoach = require('./services/RealTimeCoach.cjs');
  try {
    const globalPath = path.join(process.cwd(), 'configs', 'global.json');
    if (fs.existsSync(globalPath)) {
      const globalConfig = JSON.parse(fs.readFileSync(globalPath, 'utf8'));
      const voiceSettings = globalConfig.voice || {};
      const driverSettings = globalConfig.driver || {};
      realTimeCoach.configure({
        enabled: voiceSettings.enabled ?? false,
        coachingMode: driverSettings.coachingMode || 'post-session'
      });
    }
  } catch (e) {
    console.warn('[router] Could not configure RealTimeCoach:', e.message);
  }
  realTimeCoach.init();

  console.log('[router] 🏛️ Cathedral Loop services initialized');

  // --- 🛰️ HEARTBEAT PULSE (Mission Control Sync) ---
  if (process.parentPort) {
    setInterval(() => {
      process.parentPort.postMessage({ type: 'handshake:heartbeat', data: { timestamp: Date.now() } });
    }, 2000);
  }
} catch (e) {
  console.warn('[router] Cathedral Loop init failed:', e.message);
}

// Voice output IPC bridge
emitter.on('voice:speak', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'voice:speak', data });
  }
});

emitter.on('sacred-stream:update', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'sacred-stream:update', data });
  }
});

// Pit Chief messages → forward to renderer for Pit Crew page
emitter.on('pitchief:message', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'pitchief:message', data });
  }
});

// Pit Chief standings → forward to renderer for live leaderboard
emitter.on('pitchief:standings', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'pitchief:standings', data });
  }
});

// Pit Chief hazards → forward to renderer for incident awareness UI
emitter.on('pitchief:hazards', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'pitchief:hazards', data });
  }
});

// Outlap coaching events
emitter.on('outlap:complete', (data) => {
  if (process.parentPort) {
    process.parentPort.postMessage({ type: 'outlap:complete', data });
  }
});

async function stopActive(reason = 'stop') {
  if (ACTIVE_STATE.game === 'iracing') {
    if (process.env.IRACING_WORKER === '1') {
      await stopIracingWorker();
    } else {
      await getIRacingAdapter().stop();
    }
  } else if (ACTIVE_STATE.game === 'acc') {
    await getAccAdapter().stop();
  } else if (ACTIVE_STATE.game === 'lmu') {
    await getLmuAdapter().stop();
  } else if (ACTIVE_STATE.game === 'rennsport') {
    await getRennsportAdapter().stop();
  }

  ACTIVE_STATE.game = null;
  ACTIVE_STATE.running = false;
  sessionStartTime = null;

  try {
    const sessionEngine = require('../shared/services/SessionEngine.cjs');
    sessionEngine.reset();
  } catch (e) {
    console.warn('[router] SessionEngine reset failed:', e.message);
  }

  // Finalize MoTeC export
  motecExporter.finalize().then(path => {
    if (path) console.log(`[router] MoTeC telemetry exported to: ${path}`);
  });

  emitter.emit('telemetry:state', { state: 'stopped', reason });
}

async function startTelemetry({ game, host, port }) {
  // IDEMPOTENT: If the same game is already running, skip the restart cycle
  if (ACTIVE_STATE.running && ACTIVE_STATE.game === game) {
    console.log(`[router] Telemetry already running for ${game}, skipping restart`);
    return { success: true, message: 'already running' };
  }

  await stopActive('restart');

  console.log(`[router] Telemetry start requested for ${game}`);

  let success = false;
  let adapter = null;

  try {
    if (game === 'iracing') {
      if (process.env.IRACING_WORKER === '1') {
        const ok = await startIracingWorker();
        success = ok;
      } else {
        adapter = getIRacingAdapter();
      }
    } else if (game === 'pmr') {
      adapter = getPmrAdapter();
    } else if (game === 'acevo' || game === 'ace') {
      adapter = getAceAdapter();
    } else if (game === 'acc') {
      adapter = getAccAdapter();
    } else if (game === 'lmu') {
      adapter = getLmuAdapter();
    } else if (game === 'rennsport') {
      adapter = getRennsportAdapter();
    }

    if (adapter) {
      await adapter.start();

      if (typeof adapter.waitForConnection === 'function') {
        const connected = await adapter.waitForConnection(5000);
        if (!connected) {
          console.warn(`[router] ${game} adapter failed to link within timeout`);
          emitter.emit('telemetry:state', { state: 'stopped', game, reason: 'link-failed' });
          await adapter.stop();
          success = false;
        } else {
          success = true;
        }
      } else {
        success = true;
      }
    } else {
      // Worker path sets success directly
      if (process.env.IRACING_WORKER === '1' && game === 'iracing') {
        success = success === true; // keep value
      } else {
        console.warn(`[router] No native adapter for ${game}, state only.`);
        success = true; // Fallback for unmatched games
      }
    }
  } catch (e) {
    console.error(`[router] Failed to start ${game} adapter:`, e.message);
    success = false;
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

    // Final Mission Control Handshake for this specific game
    if (process.parentPort) {
      process.parentPort.postMessage({
        type: 'handshake',
        data: { gameId: game, version: '1.0.0', ready: true }
      });
    }
  }

  return { ok: success };
}

function stopTelemetry() {
  stopActive('manual');
  return { ok: true };
}

// Telemetry heartbeat to renderer to avoid silent freezes
const HEARTBEAT_INTERVAL_MS = 2000;
let lastHeartbeatState = null;
if (process.parentPort) {
  setInterval(() => {
    const now = Date.now();
    const age = ACTIVE_STATE.lastFrame ? now - ACTIVE_STATE.lastFrame : null;
    const status = (age !== null && age > 4000 && ACTIVE_STATE.running)
      ? 'stale'
      : 'healthy';

    if (process.parentPort) {
      process.parentPort.postMessage({
        type: 'telemetry:heartbeat',
        data: { game: ACTIVE_STATE.game, ageMs: age, status }
      });
    }

    // Surface reconnect hint once when we transition to stale
    if (status !== lastHeartbeatState) {
      if (status === 'stale' && ACTIVE_STATE.game) {
        emitter.emit('telemetry:state', { state: 'reconnecting', game: ACTIVE_STATE.game, reason: 'heartbeat-stale' });
      }
      lastHeartbeatState = status;
    }
  }, HEARTBEAT_INTERVAL_MS);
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
      incidents: ctx.flags?.incidentsThisLap || 0,
      onTrack: ctx.live?.onTrack || false,
      inPits: ctx.live?.inPits || false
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


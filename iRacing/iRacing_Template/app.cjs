/**
 * Sovereign App Template - Backend "Engine Room" (iRacing Edition)
 */

const path = require('path');
const fs = require('fs');
const { parentPort } = require('electron');

// 🏛️ CORE SERVICES
const { startServer } = require('../../backend/api.cjs');
const sessionEngine = require('../../shared/services/SessionEngine.cjs');
const backendEmitter = require('../../shared/services/backendEmitter.cjs');

async function startSovereignApp() {
  const gameId = 'iracing';
  console.info('═══════════════════════════════════════════════════════════════');
  console.info(`[Sovereign: ${gameId.toUpperCase()}] Initializing Autonomous Sidecar`);
  console.info('═══════════════════════════════════════════════════════════════');

  try {
    // 🏛️ SOVEREIGN PROTOCOL v3: PERFORM SWITCHBOARD HANDSHAKE
    if (parentPort) {
      const { generateHandshake } = require('./handshake.cjs');
      const handshake = generateHandshake();
      parentPort.postMessage({ type: 'handshake', data: handshake });
      console.log(`[Sovereign: ${gameId}] 🤝 Handshake v${handshake.version} issued. Establishing Link...`);
      // Immediately inform backend that we are ready (even before telemetry frames)
      parentPort.postMessage({ type: 'handshake:update', data: { ready: true } });
      console.log(`[Sovereign: ${gameId}] 🚀 Handshake READY sent immediately.`);

      // ACTIVATE MISSION CONTROL HEARTBEAT
      const heartbeatInterval = setInterval(() => {
        parentPort.postMessage({
          type: 'handshake:heartbeat',
          data: { timestamp: Date.now() }
        });
      }, handshake.heartbeatIntervalMs || 2000);

      // Clean up on exit
      process.on('SIGINT', () => clearInterval(heartbeatInterval));
      process.on('SIGTERM', () => clearInterval(heartbeatInterval));
    }

    // 1. API Server is already running in backend/api.cjs (skip duplicate start)
    const port = process.env.TELEMETRY_PORT || 3001;
    console.log(`[Sovereign: ${gameId}] Using existing API server on port ${port}...`);
    
    // 2. Instantiate the iRacing Telemetry Ingestor (Sovereign N-API ONLY)
    console.log(`[Sovereign: ${gameId}] Loading Telemetry Adapter...`);
    // Force N-API Source - Legacy is dead.
    const { tickRateHz, timeoutMs } = require('../../config/iracing.cjs');
    
    console.log('[Sovereign: iracing] Initializing Sovereign N-API telemetry source');
    const AdapterCtor = require('../adapter/iracing-adapter-napi.cjs');
    
    // Legacy fallback Removed. Pure N-API wiring.
    const adapter = new AdapterCtor({ tickRateHz, timeoutMs });
    console.log(`[Sovereign: iracing] Adapter ready (Source: N-API)`);

    let hasSentReady = false;
    adapter.on('telemetry:frame', (frame) => {
      sessionEngine.updateFromTelemetry(frame);
      if (parentPort) {
        parentPort.postMessage({ type: 'telemetry:frame', data: frame });

        // SOVEREIGN PROTOCOL v2: Signal readiness after first pulse
        if (!hasSentReady) {
          hasSentReady = true;
          parentPort.postMessage({
            type: 'handshake:update',
            data: { ready: true }
          });
          console.log(`[Sovereign: ${gameId}] 🚀 First telemetry pulse detected. Handshake updated to READY.`);
        }
      }
    });

    // Handle Session Context Updates
    adapter.on('telemetry:sessionInfo', (info) => {
      if (parentPort) {
        parentPort.postMessage({ type: 'telemetry:sessionInfo', data: info });
      }
    });

    console.log(`[Sovereign: ${gameId}] Starting Telemetry Adapter...`);
    await adapter.start();
    // Immediately signal readiness to avoid handshake timeout if telemetry frames are delayed or Moza SDK fails
    if (!hasSentReady && parentPort) {
      hasSentReady = true;
      parentPort.postMessage({
        type: 'handshake:update',
        data: { ready: true }
      });
      console.log(`[Sovereign: ${gameId}] 🚀 Handshake READY sent immediately after adapter start.`);
    }
    console.log(`[Sovereign: ${gameId}] Telemetry Ingestor: Active.`);

    // 3. Wired Intelligence Bridges
    console.log(`[Sovereign: ${gameId}] Initializing AI Bridges...`);
    const LMStudioBridge = require('./LMStudioBridge.cjs');
    const LMStudioOrchestrator = require('./LMStudioOrchestrator.cjs');

    const aiBridge = new LMStudioBridge(gameId);
    const orchestrator = new LMStudioOrchestrator(gameId);
    const voiceCoach = require('../../backend/services/voice-coach.cjs');

    orchestrator.orchestrateAI().then(async config => {
      if (config) {
        aiBridge.setIntelligence(config.modelId, config.persona);

        let globalConfig = null;
        try {
          const globalPath = path.join(process.cwd(), 'configs', 'global.json');
          if (fs.existsSync(globalPath)) {
            globalConfig = JSON.parse(fs.readFileSync(globalPath, 'utf8'));
          }
        } catch (e) { }

        const voiceSettings = globalConfig?.voice || {};
        voiceCoach.configure({
          apiKey: voiceSettings.apiKey || process.env.ELEVENLABS_API_KEY,
          voiceId: voiceSettings.voiceId || process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB',
          enabled: voiceSettings.enabled ?? !!process.env.ELEVENLABS_API_KEY
        });

        aiBridge.setVoiceCoach(voiceCoach);
        voiceCoach.init();

        if (globalConfig) {
          sessionEngine.setDriverIdentity(globalConfig);
        }
      }
    });

    backendEmitter.on('voice:speak', (data) => {
      if (parentPort) {
        parentPort.postMessage({ type: 'voice:speak', data });
      }
    });

    if (parentPort) {
      sessionEngine.on('telemetry:frame', (frame) => {
        parentPort.postMessage({ type: 'telemetry:frame', data: frame });
        aiBridge.processFrame(frame, sessionEngine);
      });

      sessionEngine.on('lap:complete', (summary) => {
        parentPort.postMessage({ type: 'telemetry:lapCompleted', data: summary });
      });

      sessionEngine.on('driver:skillUpdated', (snapshot) => {
        parentPort.postMessage({ type: 'driver:skillUpdated', data: snapshot });
      });

      sessionEngine.on('driver:updated', (driver) => {
        parentPort.postMessage({ type: 'driver:updated', data: driver });
      });

      backendEmitter.on(`${gameId}:aiCoaching`, (update) => {
        parentPort.postMessage({ type: 'telemetry:aiCoaching', data: update });
      });

      parentPort.on('message', (event) => {
        const msg = event.data || event;
        if (msg.type === 'session:getContext') {
          parentPort.postMessage({
            type: 'session:getContext:response',
            data: sessionEngine.getContext()
          });
        } else if (msg.type === 'session:setCoachingMode') {
          sessionEngine.setCoachingMode(msg.data);
          aiBridge.setEnabled(msg.data !== 'off');
        } else if (msg.type === 'session:configureVoice') {
          voiceCoach.configure(msg.data);
        } else if (msg.type === 'app:configureGlobal') {
          if (msg.data.voice) voiceCoach.configure(msg.data.voice);
          sessionEngine.setDriverIdentity(msg.data);
          console.log(`[Sovereign: ${gameId}] Global Cathedral config updated via IPC.`);
        } else if (msg.type === 'voice:test') {
          voiceCoach.queueCoaching(msg.data || "Test message. All systems go.", 'normal');
        }
      });


    }

    console.log(`[Sovereign: ${gameId}] 🏛️ Cathedral Loop Fully Synchronized.`);


  } catch (err) {
    console.error(`[Sovereign: ${gameId}] 💥 Startup Failure:`, err);
    process.exit(1);
  }
}

module.exports = { startSovereignApp };

if (require.main === module) {
  startSovereignApp();
}

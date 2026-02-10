/**
 * Sovereign App Template - Backend "Engine Room"
 * 
 * This is the definitive bootstrap for every simulator app sidecar.
 * It weaponizes the Golden Path by unifying:
 * 1. The API Server (Shared endpoints)
 * 2. The Telemetry Adapter (Sim-specific ingest)
 * 3. The SessionEngine (Intelligence & Context)
 * 4. IPC Bridge (Main process synchronization)
 */

const path = require('path');
const fs = require('fs');
const { parentPort } = require('electron'); // or worker_threads if applicable

// 🏛️ CORE SERVICES
const { startServer } = require('../../backend/api.cjs');
const sessionEngine = require('../../shared/services/SessionEngine.cjs');
const backendEmitter = require('../../shared/services/backendEmitter.cjs');

async function startSovereignApp(gameId = 'iracing') {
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
      // Immediately inform backend that we are ready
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

    // 1. Start the API Server (Bridge for LM Studio & UI Polls)
    const port = process.env.TELEMETRY_PORT || 3001;
    await startServer({ port });
    console.log(`[Sovereign: ${gameId}] API Server bridge online at port ${port}`);

    // 2. Instantiate the Telemetry Ingestor
    let adapter;
    if (gameId === 'iracing') {
      adapter = require('../../backend/telemetry/shared-memory/iracing-adapter.cjs');
      await adapter.start();
    } else if (gameId === 'pmr') {
      const PmrAdapter = require('../../PMR/adapter/standard/pmr-adapter.cjs');
      adapter = new PmrAdapter({
        port: 7576,
        simhubPort: 7573,
        usePitHouseMode: true
      });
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
      adapter.start();
    }

    console.log(`[Sovereign: ${gameId}] Telemetry Ingestor: Active.`);

    // 3. Wired Intelligence Bridges (Listen to SessionEngine and forward to Main)
    const LMStudioBridge = require('./LMStudioBridge.cjs');
    const LMStudioOrchestrator = require('./LMStudioOrchestrator.cjs');

    const aiBridge = new LMStudioBridge(gameId);
    const orchestrator = new LMStudioOrchestrator(gameId);
    const voiceCoach = require('../../backend/services/voice-coach.cjs');

    // Run Autonomous AI Calibration (Non-blocking)
    orchestrator.orchestrateAI().then(async config => {
      if (config) {
        aiBridge.setIntelligence(config.modelId, config.persona);

        // Load Global Cathedral Config for ElevenLabs settings
        let globalConfig = null;
        try {
          const globalPath = path.join(process.cwd(), 'configs', 'global.json');
          if (fs.existsSync(globalPath)) {
            globalConfig = JSON.parse(fs.readFileSync(globalPath, 'utf8'));
            console.log(`[Sovereign: ${gameId}] Loaded global config from Cathedral Settings.`);
          }
        } catch (e) {
          console.warn(`[Sovereign: ${gameId}] Could not load global config:`, e.message);
        }

        // Configure Voice Coach from global config OR environment
        const voiceSettings = globalConfig?.voice || {};
        voiceCoach.configure({
          apiKey: voiceSettings.apiKey || process.env.ELEVENLABS_API_KEY,
          voiceId: voiceSettings.voiceId || process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB',
          enabled: voiceSettings.enabled ?? !!process.env.ELEVENLABS_API_KEY
        });

        // Attach voice coach to the bridge for spoken AI feedback
        aiBridge.setVoiceCoach(voiceCoach);

        // Initialize VoiceCoach listeners
        voiceCoach.init();

        // Apply Driver Identity from global config
        if (globalConfig) {
          sessionEngine.setDriverIdentity(globalConfig);
        }
      }
    });

    // Wire VoiceCoach output to Main Process
    const backendEmitter = require('../../shared/services/backendEmitter.cjs');
    backendEmitter.on('voice:speak', (data) => {
      if (parentPort) {
        parentPort.postMessage({ type: 'voice:speak', data });
      }
    });

    if (parentPort) {
      // Forward frames + Trigger AI Bridge
      sessionEngine.on('telemetry:frame', (frame) => {
        parentPort.postMessage({ type: 'telemetry:frame', data: frame });

        // Throttled AI Ingestion (Option 3 Architecture)
        aiBridge.processFrame(frame, sessionEngine);
      });

      // Forward lap completions
      sessionEngine.on('lap:complete', (summary) => {
        parentPort.postMessage({ type: 'telemetry:lapCompleted', data: summary });
      });

      // Forward skill updates
      sessionEngine.on('driver:skillUpdated', (snapshot) => {
        parentPort.postMessage({ type: 'driver:skillUpdated', data: snapshot });
      });

      // Listen for AI Coaching from Bridge and forward to Main
      backendEmitter.on(`${gameId}:aiCoaching`, (update) => {
        parentPort.postMessage({ type: 'telemetry:aiCoaching', data: update });
      });

      // Handle command signals from Main
      parentPort.on('message', (event) => {
        const msg = event.data || event;
        if (msg.type === 'session:getContext') {
          parentPort.postMessage({
            type: 'session:getContext:response',
            data: sessionEngine.getContext()
          });
        } else if (msg.type === 'session:setCoachingMode') {
          sessionEngine.setCoachingMode(msg.data);
          // Sync coaching mode to AI Bridge if needed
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

      // Signal readiness to Electron Main

    }

    console.log(`[Sovereign: ${gameId}] 🏛️ Cathedral Loop Fully Synchronized.`);



  } catch (err) {
    console.error(`[Sovereign: ${gameId}] 💥 Startup Failure:`, err);
    process.exit(1);
  }
}

module.exports = { startSovereignApp };

// Entry point for direct execution
if (require.main === module) {
  startSovereignApp(process.env.SELECTED_GAME || 'iracing');
}

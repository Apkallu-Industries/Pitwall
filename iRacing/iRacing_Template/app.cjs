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
    // 1. Start the API Server (Bridge for LM Studio & UI Polls)
    const port = process.env.TELEMETRY_PORT || 3001;
    console.log(`[Sovereign: ${gameId}] Attempting to start API server on port ${port}...`);
    await startServer({ port });
    console.log(`[Sovereign: ${gameId}] API Server bridge online at port ${port}`);

    // 2. Instantiate the iRacing Telemetry Ingestor (Native Koffi Edition)
    console.log(`[Sovereign: ${gameId}] Loading Telemetry Adapter...`);
    const adapter = require('../adapter/iracing-adapter-native.cjs');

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

      parentPort.postMessage('ready');
    }

    console.log(`[Sovereign: ${gameId}] 🏛️ Cathedral Loop Fully Synchronized.`);

    // 4. PERFORM SWITCHBOARD HANDSHAKE (Sovereign Protocol v1)
    if (parentPort) {
      const { generateHandshake } = require('./handshake.cjs');
      const handshake = generateHandshake();
      parentPort.postMessage({ type: 'handshake', data: handshake });
      console.log(`[Sovereign: ${gameId}] 🤝 Switchboard Handshake sent.`);
    }

  } catch (err) {
    console.error(`[Sovereign: ${gameId}] 💥 Startup Failure:`, err);
    process.exit(1);
  }
}

module.exports = { startSovereignApp };

if (require.main === module) {
  startSovereignApp();
}

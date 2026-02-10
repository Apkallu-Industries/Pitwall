/**
 * LMU Sovereign App - Backend "Engine Room"
 * 
 * This is the definitive bootstrap for the Le Mans Ultimate sidecar.
 * It weaponizes the Golden Path by unifying:
 * 1. The API Server (Shared endpoints)
 * 2. The LmuAdapter (Hybrid REST+UDP ingestion)
 * 3. The SessionEngine (Intelligence & Context)
 * 4. IPC Bridge (Main process synchronization)
 */

const path = require('path');
const fs = require('fs');
const { parentPort } = require('electron');

// 🏛️ CORE SERVICES
const { startServer, app } = require('../../backend/api.cjs');
const sessionEngine = require('../../shared/services/SessionEngine.cjs');
const backendEmitter = require('../../shared/services/backendEmitter.cjs');

// 🏎️ IDENTITY & GEOMETRY SERVICES
const { TrackGeometryGenerator } = require('./services/track-geometry-generator.cjs');
const LMUCarResolver = require('./services/car-resolver.cjs');
const LMUTrackResolver = require('./services/track-registry.cjs');

const geometryGenerator = new TrackGeometryGenerator();
const carResolver = new LMUCarResolver();
const trackResolver = new LMUTrackResolver();

let latestStandings = [];

async function startSovereignApp() {
  const gameId = 'lmu';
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
    const port = process.env.TELEMETRY_PORT || 3012; // Standard LMU Bridge Port
    await startServer({ port });
    console.log(`[Sovereign: ${gameId}] API Server bridge online at port ${port}`);

    // Initialize Identity Services
    await carResolver.initialize();

    // 2. Instantiate the LMU Hybrid Telemetry Ingestor
    const LmuAdapter = require('../adapter/lmu-adapter.cjs');
    const adapter = new LmuAdapter();

    // 🏛️ SOVEREIGN API ROUTES
    console.log(`[Sovereign: ${gameId}] Registering LMU-specific routes...`);

    // GET /api/lmu/session/current - Current session context
    app.get('/api/lmu/session/current', (req, res) => {
      res.json({
        session: sessionEngine.getContext()?.session || {},
        trackName: sessionEngine.getContext()?.session?.track || 'Unknown'
      });
    });

    // GET /api/lmu/standings - Real-time standings with car positions
    app.get('/api/lmu/standings', (req, res) => {
      res.json(latestStandings);
    });

    // GET /api/lmu/track/geometry/:trackName - Get generated track geometry
    app.get('/api/lmu/track/geometry/:trackName', (req, res) => {
      const trackName = req.params.trackName;
      const geometry = geometryGenerator.getGeometry(trackName);
      if (!geometry) {
        return res.status(404).json({ error: 'Geometry not ready', status: geometryGenerator.getStatus(trackName) });
      }
      res.json(geometry);
    });

    // GET /api/lmu/track/geometry/:trackName/svg - Generate SVG from geometry
    app.get('/api/lmu/track/geometry/:trackName/svg', (req, res) => {
      const trackName = req.params.trackName;
      const geometry = geometryGenerator.getGeometry(trackName);

      if (!geometry || !geometry.centerline || geometry.centerline.length === 0) {
        return res.status(404).send('<!-- Track geometry not available yet -->');
      }

      const centerline = geometry.centerline;
      const bounds = geometry.bounds;
      const padding = 50;
      const viewBoxWidth = (bounds.maxX - bounds.minX) + padding * 2;
      const viewBoxHeight = (bounds.maxY - bounds.minY) + padding * 2;
      const viewBoxX = bounds.minX - padding;
      const viewBoxY = bounds.minY - padding;

      const pathData = centerline.map((point, idx) => {
        return `${idx === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
      }).join(' ') + ' Z';

      const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" 
     viewBox="${viewBoxX.toFixed(2)} ${viewBoxY.toFixed(2)} ${viewBoxWidth.toFixed(2)} ${viewBoxHeight.toFixed(2)}"
     width="1000" height="1000">
  <defs>
    <style>
      .track-outline { fill: none; stroke: #2d3748; stroke-width: 15; stroke-linecap: round; stroke-linejoin: round; }
      .track-surface { fill: none; stroke: #1a202c; stroke-width: 10; stroke-linecap: round; stroke-linejoin: round; }
      .racing-line { fill: none; stroke: #4a5568; stroke-width: 1; stroke-dasharray: 4,2; opacity: 0.5; }
    </style>
  </defs>
  <path class="track-outline" d="${pathData}" />
  <path class="track-surface" d="${pathData}" />
  <path class="racing-line" d="${pathData}" />
</svg>`;

      res.setHeader('Content-Type', 'image/svg+xml');
      res.send(svg);
    });

    // GET /api/lmu/track/geometry-status - Get all track statuses
    app.get('/api/lmu/track/geometry-status', (req, res) => {
      const statuses = {};
      geometryGenerator.sessions.forEach((_, name) => {
        statuses[name] = geometryGenerator.getStatus(name);
      });
      res.json(statuses);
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

    // Handle Full Standings for Track Map & Geometry Generation
    adapter.on('telemetry:standings', (standings) => {
      latestStandings = standings;

      const session = sessionEngine.getContext()?.session;
      const trackName = session?.track || 'Unknown';

      if (trackName !== 'Unknown' && standings.length > 0) {
        const status = geometryGenerator.getStatus(trackName);
        if (status.status === 'not-started') {
          geometryGenerator.startSession(trackName);
        }

        if (status.status === 'collecting') {
          standings.forEach(car => {
            const carInfo = carResolver.resolve(car.driverName);
            const carId = `${car.driverName}_${carInfo?.car_class || 'Unknown'}`;

            geometryGenerator.addSample(trackName, {
              carPosition: car.carPosition,
              carVelocity: car.carVelocity || { velocity: car.speed || 0 },
              lapDistance: car.lapDistance || 0,
              lapsCompleted: car.lapsCompleted || 0,
              pitState: car.pitState || 'None'
            }, carId);
          });
        }
      }
    });

    // Handle Session Context Updates
    adapter.on('telemetry:sessionInfo', (info) => {
      if (parentPort) {
        parentPort.postMessage({ type: 'telemetry:sessionContext', data: info });
      }
    });

    adapter.start();

    console.log(`[Sovereign: ${gameId}] Telemetry Ingestor: Active (Hybrid).`);

    // 3. Wired Intelligence Bridges
    const LMStudioBridge = require('../../ACC/ACC_Template/LMStudioBridge.cjs'); // Reuse generic bridge logic
    const LMStudioOrchestrator = require('../../ACC/ACC_Template/LMStudioOrchestrator.cjs');

    const aiBridge = new LMStudioBridge(gameId);
    const orchestrator = new LMStudioOrchestrator(gameId);
    const voiceCoach = require('../../backend/services/voice-coach.cjs');

    // Run Autonomous AI Calibration
    orchestrator.orchestrateAI().then(async config => {
      if (config) {
        aiBridge.setIntelligence(config.modelId, config.persona);

        // Load Global Cathedral Config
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
          voiceId: voiceSettings.voiceId || process.env.ELEVENLABS_VOICE_ID,
          enabled: voiceSettings.enabled ?? !!process.env.ELEVENLABS_API_KEY
        });

        aiBridge.setVoiceCoach(voiceCoach);
        voiceCoach.init();

        if (globalConfig) {
          sessionEngine.setDriverIdentity(globalConfig);
        }
      }
    });

    // Wire VoiceCoach output to Main Process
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
        } else if (msg.type === 'voice:test') {
          voiceCoach.queueCoaching(msg.data || "LMU Systems nominal.", 'normal');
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

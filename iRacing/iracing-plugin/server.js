// iracing-plugin/server.js
import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import { createRequire } from 'module';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { preferences, db } from './db.js';
import { routes } from './routes.js';
import { loadAndMergeCustomCarMap, findCarNameByPath } from './car-map.js';
import { textToSpeech } from './voiceService.js';
import { msg, safeSend, serializeCarSetup } from './utils.js';
import { simulateRadioEvent } from './radioScriptSimulator.js';

// --- Module Imports & Setup ---
const require = createRequire(import.meta.url);
const sdk = require('iracing-sdk-js');
const iracing = sdk.getInstance();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3001;
const BROADCAST_PORT = 3002;

// --- Express & HTTP Server ---
const app = express();
app.use(express.json({ limit: '10mb' }));
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  next();
});
app.use('/', routes);

const server = http.createServer(app);

// --- WebSocket Servers ---
export const wss = new WebSocketServer({ server });
export let ttsProcess = null;
export const wssBroadcast = new WebSocketServer({ port: BROADCAST_PORT, host: '0.0.0.0' });
export let broadcastSettings = { enabled: false, port: BROADCAST_PORT, signals: { telemetry: true, milestone: true, persona_shift: true, emotional_arc_tagged: true, corner_mastery_updated: true }};
export const broadcastHistory = [];
const MAX_BROADCAST_HISTORY = 200;

// --- Helper for Skies enum ---
const SKIES_MAP = {
    0: 'Clear',
    1: 'Partly Cloudy',
    2: 'Mostly Cloudy',
    3: 'Overcast',
};
const getSkiesString = (skiesEnum) => {
    if (skiesEnum === null || skiesEnum === undefined) return null;
    return SKIES_MAP[skiesEnum] || `Unknown (${skiesEnum})`;
};


// --- Startup Banner ---
console.log('---');
console.log('🎵 Data-Driven Race Engineer v3.0.0');
console.log(`🎙️ Voice: ${preferences.voice_provider || 'Local (default)'}`);
console.log(`🧠 AI: ${preferences.ai_provider || 'Gemini (default)'}`);
console.log('---');


// --- iRacing SDK Initialization & State Management ---
let isSdkInitialized = false;
let iracingConnectionState = false;
let lastKnownSessionInfo = null;
let lastKnownSetupInfo = null;
let lastSetupUpdateCount = -1;

try {
    sdk.init({
        sessionInfoUpdateInterval: 2000,
        telemetryUpdateInterval: 60, // ~16hz, reduces CPU load vs default 16ms
    });
    isSdkInitialized = true;
    console.log('📡 Telemetry: iRacing SDK Initialized');
} catch (e) {
    console.error('⚠️ iRacing SDK init() failed:', e.message);
}

// --- Centralized Processing Function ---
function processAndBroadcastSessionData(sessionInfo) {
    if (!sessionInfo?.WeekendInfo?.TrackName) {
        console.warn('[Session] Received session data is incomplete (missing TrackName). Ignoring.');
        return;
    }
    
    // Debug log for driver info
    console.log('[Debug] DriverInfo:', sessionInfo.DriverInfo);

    const carPath = sessionInfo.DriverInfo?.DriverCarPath;
    console.log('[Debug] Raw carPath:', carPath);
    
    let carName = findCarNameByPath(carPath);

    // Fallback logic if path lookup fails
    if (!carName) {
        const carIdx = sessionInfo.DriverInfo?.DriverCarIdx;
        if (typeof carIdx === 'number' && sessionInfo.DriverInfo?.Drivers?.[carIdx]?.CarScreenName) {
            carName = sessionInfo.DriverInfo.Drivers[carIdx].CarScreenName;
            console.log(`[Session] carPath lookup failed. Using CarScreenName as fallback: "${carName}"`);
        } else {
             carName = 'Unknown Car';
             console.warn('[Session] Could not determine car name from carPath or CarScreenName.');
        }
    }

    // Resilient session type detection
    const sessions = sessionInfo.SessionInfo?.Sessions || [];
    const activeSession = sessions.find(s => s?.ResultsPositions?.length > 0) || sessions[0];
    const sessionType = activeSession?.SessionName || null;

    const relevantInfo = {
        trackName: sessionInfo.WeekendInfo?.TrackName,
        sessionType: sessionType,
        weather: {
            airTemp: parseFloat(sessionInfo.WeekendInfo?.TrackAirTemp),
            trackTemp: parseFloat(sessionInfo.WeekendInfo?.TrackSurfaceTemp),
            skies: getSkiesString(sessionInfo.WeekendInfo?.TrackSkies),
        },
        carName: carName,
    };
    
    if (JSON.stringify(relevantInfo) !== JSON.stringify(lastKnownSessionInfo)) {
        lastKnownSessionInfo = relevantInfo;
        console.log(`[Session] Updated session info: ${carName} @ ${relevantInfo.trackName} in ${sessionType}`);
        const sessionInfoStr = JSON.stringify(msg('sessionInfo', relevantInfo));
        wss.clients.forEach(ws => safeSend(ws, sessionInfoStr));
    }

    // Process Setup Info (only on change)
    const currentSetupUpdateCount = sessionInfo.CarSetup?.UpdateCount;
    if (currentSetupUpdateCount !== lastSetupUpdateCount) {
        lastSetupUpdateCount = currentSetupUpdateCount;
        const setupContent = serializeCarSetup(sessionInfo.CarSetup);
        if (setupContent) {
            const setupInfo = {
                content: setupContent,
                car: carName,
                track: relevantInfo.trackName
            };
            lastKnownSetupInfo = setupInfo;
            console.log(`[Session] Detected new setup version (UpdateCount: ${currentSetupUpdateCount}). Broadcasting.`);
            const setupMsgStr = JSON.stringify(msg('setupLoaded', setupInfo));
            wss.clients.forEach(ws => safeSend(ws, setupMsgStr));
        }
    }
}


// --- Event Handlers ---
if (isSdkInitialized) {
    const updateAndBroadcastConnectionState = (newState) => {
        if (iracingConnectionState === newState) return;
        
        iracingConnectionState = newState;
        console.log(`[State Change] iRacing connection state is now: ${newState ? 'Connected' : 'Disconnected'}`);
        const stateMsg = msg(newState ? 'iracingConnected' : 'iracingDisconnected', {});
        const stateStr = JSON.stringify(stateMsg);
        wss.clients.forEach(ws => safeSend(ws, stateStr));
    };

    iracing.on('Connected', () => {
        updateAndBroadcastConnectionState(true);
        console.log('[Connection] SDK Connected. Will check for existing session.');

        function waitForSessionData(retries = 5, delay = 2000) {
            const sessionData = iracing.session; // Correctly access session data
            if (sessionData?.WeekendInfo?.TrackName) {
                console.log('[Connection] Found existing session data. Processing...');
                processAndBroadcastSessionData(sessionData);
            } else if (retries > 0) {
                console.log(`[Session] Waiting for session data... (${retries} retries left)`);
                setTimeout(() => waitForSessionData(retries - 1, delay), delay);
            } else {
                console.warn('[Session] Failed to retrieve session data after multiple retries.');
            }
        }
        
        setTimeout(() => waitForSessionData(), 2000);
    });

    iracing.on('Disconnected', () => {
        updateAndBroadcastConnectionState(false);
        lastKnownSessionInfo = null;
        lastKnownSetupInfo = null;
        lastSetupUpdateCount = -1;
    });

    iracing.on('Telemetry', (data) => {
        updateAndBroadcastConnectionState(true);
        
        // Translate Skies enum to string in telemetry data
        if (data.values && typeof data.values.Skies === 'number') {
            data.values.Skies = getSkiesString(data.values.Skies);
        }

        const telMsg = msg('telemetry', { summary: data.values, ts: Date.now() });
        const telStr = JSON.stringify(telMsg);
        wss.clients.forEach(ws => safeSend(ws, telStr));
        if (broadcastSettings.enabled && broadcastSettings.signals.telemetry) {
            const broadcastPayload = { type: 'telemetry', timestamp: telMsg.ts, payload: data.values };
            wssBroadcast.clients.forEach(ws => safeSend(ws, JSON.stringify(broadcastPayload)));
        }
    });

    iracing.on('SessionInfo', (data) => {
        processAndBroadcastSessionData(data.data);
    });
}


// --- WebSocket Connection Handling ---
wss.on('connection', (ws) => {
  ws.on('message', async (message) => {
    try {
      const { type, data } = JSON.parse(message);
      if (type === 'speak') {
        try {
          const audioBuffer = await textToSpeech(data.text);
          ws.send(JSON.stringify(msg('speech-audio', { audioBase64: audioBuffer.toString('base64') })));
        } catch (e) {
          console.error(`TTS Error: ${e.message}`);
          ws.send(JSON.stringify(msg('error', { context: 'tts', message: e.message })));
        }
      } else if (type === 'broadcast-event') {
          const eventStr = JSON.stringify(data);
          if (broadcastSettings.enabled && broadcastSettings.signals[data.type]) {
              wssBroadcast.clients.forEach(client => safeSend(client, eventStr));
          }
          broadcastHistory.unshift(data);
          if (broadcastHistory.length > MAX_BROADCAST_HISTORY) broadcastHistory.pop();
      } else if (type === 'save-voice-clip') {
        const { persona, cueId, audioData, mimeType } = data;
        const dir = path.join(__dirname, 'voice-packs', persona);
        fs.mkdirSync(dir, { recursive: true });
        const filePath = path.join(dir, `${cueId}.webm`);
        fs.writeFileSync(filePath, Buffer.from(audioData, 'base64'));
        
        db.prepare('INSERT OR REPLACE INTO voice_clips (persona, cueId, filePath, createdAt) VALUES (?, ?, ?, ?)')
          .run(persona, cueId, filePath, Date.now());

        console.log(`[Voice Pack] Saved clip for ${persona}: ${cueId}`);
      }
    } catch (e) {
      console.error(`Error processing message: ${e.message}`);
    }
  });

  ws.send(JSON.stringify(msg('hello', { version: '3.0.0', sdkInitialized: isSdkInitialized })));
  
  if (isSdkInitialized) {
    ws.send(JSON.stringify(msg(iracingConnectionState ? 'iracingConnected' : 'iracingDisconnected', {})));
    
    if (lastKnownSessionInfo) {
      ws.send(JSON.stringify(msg('sessionInfo', lastKnownSessionInfo)));
    }
    if (lastKnownSetupInfo) {
      ws.send(JSON.stringify(msg('setupLoaded', lastKnownSetupInfo)));
    }
  }
});


// --- Local TTS Server Management ---
const startTtsServer = () => {
  if (ttsProcess) return;
  const ttsScriptPath = path.join(__dirname, 'RealtimeTTS', 'app.py');
  if (!fs.existsSync(ttsScriptPath)) {
    console.warn('[TTS] RealtimeTTS not found. Local voice will be unavailable. Run `npm install` from project root to download it.');
    return;
  }
  console.log('[TTS] Starting local TTS server...');
  ttsProcess = spawn('python', [ttsScriptPath], { stdio: 'pipe' });
  ttsProcess.stdout.on('data', (data) => console.log(`[TTS Server]: ${data}`));
  ttsProcess.stderr.on('data', (data) => console.error(`[TTS Server ERR]: ${data}`));
  ttsProcess.on('error', (err) => console.error('[TTS Error]', err));
  ttsProcess.on('exit', (code) => {
    console.log(`[TTS Exit] Exited with code ${code}`);
    ttsProcess = null;
  });
};

const stopTtsServer = () => {
  if (ttsProcess) {
    console.log('[TTS] Stopping local TTS server...');
    ttsProcess.kill('SIGINT');
    ttsProcess = null;
  }
};

// --- Initial Setup & Preference Watching ---
loadAndMergeCustomCarMap();
if (preferences.voice_provider === 'local') {
  startTtsServer();
}

const originalSet = preferences.set;
preferences.set = (obj, prop, value) => {
    const result = originalSet.call(preferences, obj, prop, value);
    if (prop === 'voice_provider') {
        if (value === 'local') startTtsServer();
        else stopTtsServer();
    }
    return result;
};


// --- Start Server ---
server.listen(PORT, () => {
  console.log(`✅ Telemetry Symphony Plugin listening at http://localhost:${PORT}`);
  console.log(`✅ Broadcast server is on ws://localhost:${BROADCAST_PORT}`);
  wss.emit('ready');
});

// --- Graceful Shutdown ---
const gracefulShutdown = (signal) => {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  stopTtsServer();
  
  wss.close(() => console.log('Main WebSocket server closed.'));
  wssBroadcast.close(() => console.log('Broadcast WebSocket server closed.'));

  server.close(() => {
    console.log('HTTP server closed.');
    try {
      if (db && db.open) {
        db.close();
        console.log('Database connection closed.');
      }
    } catch (e) {
      console.error('Error closing database:', e.message);
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error('Could not close connections gracefully, forcing exit.');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
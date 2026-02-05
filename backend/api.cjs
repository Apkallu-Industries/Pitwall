// Backend API Server
// Ported to pure CommonJS for Electron ASAR packaging

const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const passport = require('./steam-auth.cjs');
const axios = require('axios');
const { startTelemetry, stopTelemetry, testTelemetry, getLastSample, getMCVPState, getAceStaticScan, getAceMetadata } = require('./router.cjs');
const { evaluateAchievements } = require('../shared/workers/achievementEvaluator.cjs');
const emitter = require('../shared/services/backendEmitter.cjs');
const Achievement = require('../shared/models/achievement.cjs');
const sessionCardService = require('./services/SessionCardService.cjs');
const steamManager = require('../electron/steam/SteamManager.cjs');
const voiceCoach = require('./services/voice-coach.cjs');
const persistenceService = require('../shared/services/PersistenceService.cjs'); // Fix: Import persistence service

const STEAM_API_BASE = 'https://api.steampowered.com';

const app = express();
app.use(cors({
  origin: [
    'http://127.0.0.1:5173',
    'http://localhost:5173',
    'http://127.0.0.1:3001',
    'http://localhost:3001'
  ],
  credentials: true
}));
app.use(express.json());

// Session middleware for Passport
app.use(session({
  secret: 'ddre-steam-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000
  }
}));
app.use(passport.initialize());
app.use(passport.session());

// Lightweight request logger
app.use((req, _res, next) => {
  const ts = new Date().toISOString();
  // Don't log high-frequency MCVP polls to keep logs clean
  if (!req.url.includes('/mcvp/state')) {
    console.info(`[telemetry][${ts}] ${req.method} ${req.url}`);
  }
  next();
});

const ok = (res, body = {}) => res.json({ success: true, ...body });
const fail = (res, message, status = 400) => res.status(status).json({ success: false, error: message });

async function handleTelemetry(req, res) {
  const { action, game = 'pmr', host, port } = req.body || {};

  try {
    switch (action) {
      case 'start':
        await startTelemetry({ game, host, port });
        return ok(res, { started: true });
      case 'stop':
        stopTelemetry();
        return ok(res, { stopped: true });
      case 'test': {
        const result = await testTelemetry({ game, host, port });
        return ok(res, result);
      }
      default:
        return fail(res, 'Invalid action');
    }
  } catch (err) {
    return fail(res, err.message || 'Telemetry error', 500);
  }
}

// Telemetry endpoints
app.post('/api/udp-telemetry-stream', handleTelemetry);
app.post('/api/telemetry', handleTelemetry);

// Legacy Last Sample
app.get('/api/telemetry/last', (_req, res) => {
  const sample = getLastSample();
  if (!sample) return fail(res, 'No samples yet', 404);
  return ok(res, { sample });
});

// MCVP Endpoint for LM Studio Agents
app.get('/api/mcvp/state', (_req, res) => {
  try {
    const state = getMCVPState();
    res.json(state); // Return direct JSON, no {success: true} wrapper for cleaner agent consumption
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ACE Static Block Exploration Endpoints
app.get('/api/ace/static-scan', (_req, res) => {
  try {
    const scan = getAceStaticScan();
    res.json(scan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/ace/metadata', (_req, res) => {
  try {
    const metadata = getAceMetadata();
    res.json(metadata);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// ElevenLabs TTS Proxy (Direct synthesize for frontend)
app.post('/api/elevenlabs-tts', async (req, res) => {
  const { text, priority = 'normal' } = req.body || {};
  if (!text) return fail(res, 'Missing text', 400);

  try {
    console.log(`[api] Frontend requested TTS for: "${text.substring(0, 30)}..."`);
    voiceCoach.queueCoaching(text, priority);
    return ok(res, { queued: true });
  } catch (err) {
    return fail(res, err.message, 500);
  }
});

// Health check endpoint for startup verification
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: Date.now(), service: 'ddre-backend' });
});

// Start server function
function startServer({ port = process.env.TELEMETRY_PORT || 3001, attempts = 3 } = {}) {
  return new Promise((resolve, reject) => {
    let currentAttempt = 0;

    const tryListen = () => {
      currentAttempt++;
      const server = app.listen(port, () => {
        console.info(`[telemetry] HTTP server listening on ${port} (Attempt ${currentAttempt})`);
        resolve(server);
      });

      server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          if (currentAttempt < attempts) {
            console.warn(`[telemetry] Port ${port} in use, retrying in 500ms... (${currentAttempt}/${attempts})`);
            setTimeout(tryListen, 500);
          } else {
            console.error(`[telemetry] Port ${port} is already in use after ${attempts} attempts.`);
            resolve(null);
          }
        } else {
          console.error(`[telemetry] Server error:`, err);
          reject(err);
        }
      });
    };

    tryListen();
  });
}

// --- 🗝️ AUTO-LOGIN PERSISTENCE ---
let autoLoggedInUser = null;

async function attemptAutoLogin() {
  const userDataPath = process.env.USER_DATA_PATH;
  if (!userDataPath) return;

  const licensePath = path.join(userDataPath, 'license.dat');
  if (!fs.existsSync(licensePath)) return;

  try {
    const data = JSON.parse(fs.readFileSync(licensePath, 'utf8'));
    if (data.type === 'STEAM' && data.steamId) {
      console.info(`[Auth] Auto-login detected for SteamID: ${data.steamId}`);

      // Fetch profile to have full data
      const summaries = await fetchSteamApi('ISteamUser', 'GetPlayerSummaries', 2, {
        steamids: data.steamId
      });

      const player = summaries?.response?.players?.[0];
      if (player) {
        autoLoggedInUser = {

          id: player.steamid,
          displayName: player.personaname,
          photos: [{ value: player.avatarfull }, { value: player.avatarmedium }, { value: player.avatar }],
          _json: player
        };
        steamManager.currentUser = player; // Sync with SteamManager for adapters
        console.info(`[Auth] ✅ Auto-login successful for ${player.personaname}`);
      }
    }
  } catch (err) {
    console.warn(`[Auth] Auto-login failed:`, err.message);
  }
}

// Global middleware to inject auto-logged in user if no session exists
app.use((req, res, next) => {
  if (!req.user && autoLoggedInUser) {
    req.user = autoLoggedInUser;
    req.isAuthenticated = () => true;
  }
  next();
});

// Auto-start logic moved to bottom of file

// Achievement endpoints
app.post('/api/evaluate-achievements', async (req, res) => {
  const { userId } = req.body || {};
  if (!userId) return fail(res, 'Missing userId', 400);
  try {
    await evaluateAchievements(userId);
    const unlocked = await Achievement.find({ userId }).exec();
    return ok(res, { unlocked });
  } catch (err) {
    return fail(res, err.message || 'Evaluation error', 500);
  }
});

app.get('/api/achievements', async (req, res) => {
  const mockAchievements = [
    {
      id: 'track_mastery_cathedral',
      title: 'Cathedral Guardian',
      description: 'Master all corners at Cathedral Mountain to 92% efficiency.',
      icon: 'Crown',
      tier: 'fusion',
      unlockedAt: new Date().toISOString(),
      progress: 100,
      maxProgress: 100,
    },
    {
      id: 'sim_master_pmr',
      title: 'PMR Specialist',
      description: 'Complete 50 sessions in Project Motor Racing.',
      icon: 'Trophy',
      tier: 'gold',
      unlockedAt: null,
      progress: 32,
      maxProgress: 50,
    },
    {
      id: 'corner_mastery_silver',
      title: 'Apex Hunter',
      description: 'Master 10 corners with Silver rating or higher.',
      icon: 'Zap',
      tier: 'silver',
      unlockedAt: '2024-12-20T10:00:00Z',
      progress: 10,
      maxProgress: 10,
    },
    {
      id: 'safety_first',
      title: 'Clean Driver',
      description: 'Complete 5 consecutive sessions with 0 incidents.',
      icon: 'Medal',
      tier: 'bronze',
      unlockedAt: null,
      progress: 3,
      maxProgress: 5,
    }
  ];
  return ok(res, mockAchievements);
});

// Session Card & Leaderboard Endpoints
app.get('/api/session-cards/:sessionId', async (req, res) => {
  try {
    const card = await sessionCardService.getSessionCard(req.params.sessionId);
    if (!card) return fail(res, 'Session not found', 404);
    return ok(res, { card });
  } catch (err) {
    return fail(res, err.message, 500);
  }
});

app.get('/api/session-cards/driver/:driverId', async (req, res) => {
  try {
    // driverId param is actually steamId - the canonical user key
    const steamId = req.params.driverId;
    const sessions = await sessionCardService.getDriverHistory(steamId);
    return ok(res, { sessions });
  } catch (err) {
    return fail(res, err.message, 500);
  }
});

// Explicit steamId endpoint
app.get('/api/session-cards/steam/:steamId', async (req, res) => {
  try {
    const sessions = await sessionCardService.getDriverHistory(req.params.steamId);
    return ok(res, { sessions });
  } catch (err) {
    return fail(res, err.message, 500);
  }
});

app.get('/api/leaderboards/:source/:track/:car', async (req, res) => {
  try {
    const { source, track, car } = req.params;
    const leaderboard = await sessionCardService.getLeaderboard(source, track, car);
    return ok(res, { leaderboard });
  } catch (err) {
    return fail(res, err.message, 500);
  }
});

// Steam Auth Routes
app.get('/auth/steam', (req, res, next) => {
  console.log('[SteamAuth] /auth/steam hit. Initiating Passport...');
  passport.authenticate('steam')(req, res, next);
});

app.get('/auth/steam/return',
  (req, res, next) => {
    console.log('[SteamAuth] /auth/steam/return hit. URL:', req.url);
    next();
  },
  (req, res, next) => {
    passport.authenticate('steam', (err, user, info) => {
      if (err) {
        console.error('[SteamAuth] Passport authenticate error:', err);
        return res.status(500).json({ success: false, error: 'Steam authentication failed' });
      }
      if (!user) {
        return res.redirect('/auth/steam/success?error=auth_failed');
      }

      req.logIn(user, (loginErr) => {
        if (loginErr) return res.status(500).json({ success: false, error: 'Session login failed' });

        const steamId = user.id || user.identifier?.split('/').pop();
        console.log('[SteamAuth] User authenticated:', steamId);

        // Sync with SteamManager
        if (user._json) {
          steamManager.currentUser = user._json;
        }

        req.session.save(() => {
          res.redirect(`/auth/steam/success?steam_id=${steamId}`);
        });
      });
    })(req, res, next);
  }
);

// Auth Check Endpoint
app.get('/api/auth/me', (req, res) => {
  const mockUser = {
    steam_id: '76561198000000000',
    display_name: 'Cathedral Guardian (Guest)',
    avatar_url: 'https://raw.githubusercontent.com/simassets/game-icons/main/DDRE.png',
    email: 'dev@blacknet.systems'
  };

  try {
    const isAuth = (req && typeof req.isAuthenticated === 'function') ? req.isAuthenticated() : false;

    if (isAuth && req.user) {
      const user = {
        steam_id: req.user.id || req.user.identifier || mockUser.steam_id,
        display_name: req.user.displayName || mockUser.display_name,
        avatar_url: (req.user.photos && req.user.photos.length > 0)
          ? (req.user.photos[2]?.value || req.user.photos[0]?.value)
          : mockUser.avatar_url,
        email: null
      };
      return ok(res, user);
    }

    return ok(res, mockUser);
  } catch (err) {
    console.error('[SteamAuth] /api/auth/me CRITICAL ERROR:', err);
    return ok(res, mockUser);
  }
});

// Steam Web API Helper
// STEAM_API_BASE moved to top of file

async function fetchSteamApi(interfaceName, methodName, version, params = {}) {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) throw new Error('STEAM_API_KEY not configured');

  const url = `${STEAM_API_BASE}/${interfaceName}/${methodName}/v${version}/`;
  console.log(`[SteamAPI] Fetching ${interfaceName}/${methodName}...`);

  try {
    const response = await axios.get(url, {
      params: { key: apiKey, format: 'json', ...params }
    });
    return response.data;
  } catch (err) {
    console.error(`[SteamAPI] Error fetching ${url}:`, err.message);
    throw new Error(`Steam API error: ${err.message}`);
  }
}

// Steam API Proxies
app.post('/api/functions/steam-get-player-stats', async (req, res) => {
  const steamId = req.user?.id || process.env.STEAM_ID;
  if (!steamId) return fail(res, 'Not authenticated and no fallback STEAM_ID found', 401);
  const appId = req.body?.appId || '244210';

  try {
    const data = await fetchSteamApi('ISteamUserStats', 'GetUserStatsForGame', '0002', { steamid: steamId, appid: appId });
    return ok(res, data.playerstats || {});
  } catch (err) {
    console.error('[SteamAPI] GetPlayerStats error:', err.message);
    if (err.message.includes('500')) return ok(res, { mock: true, message: 'No stats for this game yet' });
    return fail(res, err.message);
  }
});

app.post('/api/functions/steam-get-current-game', async (req, res) => {
  const steamId = req.user?.id || process.env.STEAM_ID;
  if (!steamId) return fail(res, 'Missing Steam ID', 401);

  try {
    const data = await fetchSteamApi('ISteamUser', 'GetPlayerSummaries', '0002', { steamids: steamId });
    const player = data.response?.players?.[0];

    if (player) {
      if (player.gameextrainfo) {
        return ok(res, { gameName: player.gameextrainfo, appId: player.gameid });
      }
      return ok(res, { gameName: null, status: 'Online' });
    }
    return fail(res, 'Player not found');
  } catch (err) {
    return fail(res, err.message);
  }
});

app.post('/api/functions/steam-get-owned-games', async (req, res) => {
  const steamId = req.user?.id || process.env.STEAM_ID;
  if (!steamId) return fail(res, 'Missing Steam ID', 401);

  try {
    const data = await fetchSteamApi('IPlayerService', 'GetOwnedGames', '0001', {
      steamid: steamId,
      include_appinfo: true,
      include_played_free_games: true
    });

    const games = data.response?.games || [];
    const racingGames = games.filter(g =>
      g.name.toLowerCase().includes('race') ||
      g.name.toLowerCase().includes('corsa') ||
      g.name.toLowerCase().includes('f1') ||
      g.name.toLowerCase().includes('rally')
    );

    return ok(res, {
      total_games: data.response?.game_count,
      racing_games: racingGames.map(g => ({ name: g.name, id: g.appid, playtime: g.playtime_forever }))
    });
  } catch (err) {
    return fail(res, err.message);
  }
});

// Success page for Steam auth
app.get('/auth/steam/success', (req, res) => {
  // Extract profile data from query params (set by the return handler)
  const steamId = req.query.steam_id;
  const error = req.query.error;

  // If authenticated, get full profile from session
  let profileData = null;
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    profileData = {
      steam_id: req.user.id || req.user.identifier?.split('/').pop(),
      personaname: req.user.displayName,
      avatarfull: req.user.photos?.[2]?.value || req.user.photos?.[0]?.value,
      profileurl: req.user._json?.profileurl || `https://steamcommunity.com/profiles/${steamId}`
    };
  }

  const html = `
    <html>
    <head>
      <title>Steam Authentication</title>
      <script>
        // Store profile data for popup window to access
        window.steamProfile = ${profileData ? JSON.stringify(profileData) : 'null'};
        window.steamId = '${steamId || ''}';
        window.authError = '${error || ''}';
      </script>
    </head>
    <body>
      <h1>Authentication Successful</h1>
      <p>You can close this window and return to the app.</p>
    </body>
    </html>
  `;

  res.send(html);
});

// Exports
module.exports = { startServer, app };

// ------------------------------------------------------------------
// Initialization & IPC Handling
// ------------------------------------------------------------------

// Handle IPC messages from Electron Main (utilityProcess)
if (process.parentPort) {
  process.parentPort.on('message', async (event) => {
    const msg = event.data || event;

    try {
      if (msg.type === 'adapter:start') {
        const { game, host, port } = msg;
        console.log(`[api] Received adapter:start for ${game}`);
        const result = await startTelemetry({ game, host, port });
        process.parentPort.postMessage({ type: 'adapter:started', data: result });
      }
      else if (msg.type === 'adapter:stop') {
        console.log('[api] Received adapter:stop');
        const result = stopTelemetry();
        process.parentPort.postMessage({ type: 'adapter:stopped', data: result });
      }
      // Handle Coaching Toggles
      else if (msg.type === 'coaching:setVoiceEnabled') {
        console.log('[api] Coaching Voice:', msg.data.enabled ? 'ENABLED' : 'DISABLED');
        emitter.emit('coaching:update_state', { enabled: msg.data.enabled });
      }
      else if (msg.type === 'coaching:setPitChiefEnabled') {
        console.log('[api] Pit Chief:', msg.data.enabled ? 'ENABLED' : 'DISABLED');
        emitter.emit('coaching:update_pitchief', { enabled: msg.data.enabled });
      }
    } catch (err) {
      console.error('[api] IPC Handler error:', err.message);
      process.parentPort.postMessage({ type: 'error', error: err.message });
    }
  });

  // Forward backend events to Electron Main
  emitter.on('voice:speak', (payload) => {
    if (process.parentPort) process.parentPort.postMessage({ type: 'voice:speak', data: payload });
  });


  emitter.on('observer:link-severed', () => {
    if (process.parentPort) process.parentPort.postMessage({ type: 'observer:link-severed' });
  });

  // Voice Context Update
  emitter.on('session:configureVoice', (data) => {
    console.log('[api] Received voice configuration update:', data);
    voiceCoach.setDriverContext(data);
  });

  // Replay Sync Event
  emitter.on('telemetry:replayFrame', (frame) => {
    // Forward replay frames just like live frames, but typed differently
    if (process.parentPort) process.parentPort.postMessage({ type: 'telemetry:replayFrame', data: frame });
  });
}

// Auto-start server if this is the entry point or forced
if (require.main === module || process.env.FORCE_BACKEND === 'true') {
  console.log('[telemetry] Starting server (FORCE_BACKEND:', process.env.FORCE_BACKEND, ')');

  // Fix: Ensure persistence service is connected before logic runs
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
  persistenceService.connect(mongoUri).then(() => {
    attemptAutoLogin().then(() => {
      startServer().then(() => {
        console.log('[api] Backend initialized');
        if (process.send) process.send({ type: 'handshake', data: { gameId: 'system', version: '1.0.0', ready: true } }); // For Node fork
        if (process.parentPort) process.parentPort.postMessage({ type: 'handshake', data: { gameId: 'system', version: '1.0.0', ready: true } }); // For Electron utilityProcess
      }).catch(err => {
        console.error('[api] Failed to start server:', err);
        process.exit(1);
      });
    });
  }).catch(err => {
    console.error('[api] Failed to connect persistence service:', err);
  });
}

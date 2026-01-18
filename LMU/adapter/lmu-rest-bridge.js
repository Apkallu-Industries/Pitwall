// lmu-rest-bridge/server.js
// Simple bridge that exposes LMU's REST API on endpoints the adapter expects

const express = require('express');
const http = require('http');

const app = express();
const PORT = Number(process.env.LMU_REST_BRIDGE_PORT || 6398);
const LMU_API_BASE = 'http://localhost:6397';

// ═══════════════════════════════════════════════════════════════════════════
// CORS Middleware - Allow frontend to access telemetry endpoints
// ═══════════════════════════════════════════════════════════════════════════
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*"); // Allow all origins (use "http://localhost:5173" for stricter control)
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
  
  // Handle preflight OPTIONS requests
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
});

// Simple HTTP GET helper
function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)); }
          catch { reject(new Error('Invalid JSON')); }
        } else {
          reject(new Error(`HTTP ${res.statusCode}`));
        }
      });
    }).on('error', reject);
  });
}

// Session info endpoint - map /rest/watch/standings to /api/session
app.get('/api/session', async (req, res) => {
  try {
    const data = await httpGet(`${LMU_API_BASE}/rest/watch/standings`);
    
    // Map to expected format
    const mapped = {
      track: data.track || data.trackName || 'Unknown',
      car: data.car || data.carModel || 'Unknown',
      driver: data.driver || 'Driver',
      session: data.session || data.sessionType || 'Practice',
      conditions: `${data.weather || 'Clear'}, ${data.trackTemp || '?'}°C`,
      standings: data.standings || []
    };
    
    res.json(mapped);
  } catch (error) {
    console.error('[lmu-rest-bridge] Session error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Telemetry endpoint - get player telemetry from standings
app.get('/api/telemetry', async (req, res) => {
  try {
    const data = await httpGet(`${LMU_API_BASE}/rest/watch/standings`);
    
    // Find player car (usually first in standings or marked as isPlayer)
    const playerStanding = data.standings?.find(s => s.isPlayer) || data.standings?.[0];
    
    if (!playerStanding) {
      return res.json({ error: 'No player data' });
    }
    
    // Map to telemetry format
    const telemetry = {
      ts: Date.now(),
      rpm: playerStanding.rpm || 0,
      speedKmh: playerStanding.speed || 0,
      gear: playerStanding.gear || 0,
      throttle: playerStanding.throttle || 0,
      brake: playerStanding.brake || 0,
      lap: playerStanding.lap || 0,
      lapLast: playerStanding.lastLapTime || 0,
      lapBest: playerStanding.bestLapTime || 0,
      sessionTime: playerStanding.sessionTime || 0,
      position: playerStanding.position || 0,
      lapDistPct: playerStanding.lapDistPct || 0,
      summary: {
        lap: playerStanding.lap || 0,
        lapDistPct: playerStanding.lapDistPct || 0,
        speedKmh: playerStanding.speed || 0,
        rpm: playerStanding.rpm || 0,
        gear: playerStanding.gear || 0
      }
    };
    
    res.json(telemetry);
  } catch (error) {
    console.error('[lmu-rest-bridge] Telemetry error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Passthrough endpoint - raw LMUTools data with CORS headers
app.get('/rest/watch/standings', async (req, res) => {
  try {
    const data = await httpGet(`${LMU_API_BASE}/rest/watch/standings`);
    res.json(data);
  } catch (error) {
    console.error('[lmu-rest-bridge] Passthrough error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ ok: true, bridgePort: PORT, lmuApiBase: LMU_API_BASE });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[lmu-rest-bridge] Bridge running on http://127.0.0.1:${PORT}`);
  console.log(`[lmu-rest-bridge] Proxying LMU REST API from ${LMU_API_BASE}`);
  console.log(`[lmu-rest-bridge] Endpoints:`);
  console.log(`  - http://127.0.0.1:${PORT}/rest/watch/standings (passthrough with CORS)`);
  console.log(`  - http://127.0.0.1:${PORT}/api/session`);
  console.log(`  - http://127.0.0.1:${PORT}/api/telemetry`);
  console.log(`  - http://127.0.0.1:${PORT}/health`);
});

// LMU Data (mocked for illustration, remove in production)
// {
//   "sim": "lmu",
//   "ts": 1730567890123,
//   "session": {
//     "type": "race",
//     "phase": "green",
//     "timeRemainingSec": 3265.4,
//     "serverName": "Official Split 2",
//     "track": {
//       "id": "spa",
//       "name": "Spa-Francorchamps",
//       "lengthKm": 7.004,
//       "layout": "Grand Prix"
//     },
//     "weather": {
//       "ambientC": 19.3,
//       "trackC": 24.8,
//       "rainLevel": 0.00,
//       "windKph": 7.2,
//       "windDirDeg": 315
//     }
//   },
//   "leaderboard": [
//     {
//       "pos": 1,
//       "carNumber": "63",
//       "class": "LMGT3",
//       "driver": { "name": "A. Driver", "shortName": "A.DRIVER", "team": "Works", "id": "drv_001" },
//       "car": { "id": "porsche_992_gt3r", "name": "Porsche 911 GT3 R (992)" },
//       "lapsCompleted": 23,
//       "bestLap": { "lap": 12, "timeMs": 132456, "sectorsMs": [28765, 50984, 52707] },
//       "lastLap": { "lap": 23, "timeMs": 133201 },
//       "gapToLeadMs": 0,
//       "intervalAheadMs": 0,
//       "pitStops": 1,
//       "status": "running",
//       "pit": { "inPit": false, "pitWindow": "closed" },
//       "deltaLiveMs": -35
//     },
//     {
//       "pos": 2,
//       "carNumber": "14",
//       "class": "LMGT3",
//       "driver": { "name": "B. Driver", "shortName": "B.DRIVER", "id": "drv_002" },
//       "car": { "id": "ferrari_296_gt3", "name": "Ferrari 296 GT3" },
//       "lapsCompleted": 23,
//       "bestLap": { "lap": 11, "timeMs": 132601 },
//       "lastLap": { "lap": 23, "timeMs": 133412 },
//       "gapToLeadMs": 915,
//       "intervalAheadMs": 915,
//       "pitStops": 1,
//       "status": "running",
//       "pit": { "inPit": false }
//     }
//   ],
//   "player": {
//     "carNumber": "63",
//     "class": "LMGT3",
//     "lap": 24,
//     "lapDistPct": 0.421,
//     "pos": 1,
//     "telemetry": {
//       "speedKph": 243.1,
//       "rpm": 7045,
//       "gear": 5,
//       "throttle": 0.98,
//       "brake": 0.00,
//       "clutch": 0.00,
//       "steerDeg": -3.2,
//       "drs": false,
//       "ersDeploy": 0.00
//     },
//     "tyres": {
//       "pressuresPsi": { "fl": 27.1, "fr": 27.2, "rl": 26.8, "rr": 26.9 },
//       "tempsC": {
//         "fl": { "i": 79, "m": 83, "o": 81 },
//         "fr": { "i": 80, "m": 84, "o": 82 },
//         "rl": { "i": 77, "m": 81, "o": 79 },
//         "rr": { "i": 78, "m": 82, "o": 80 }
//       },
//       "wearPct": { "fl": 0.12, "fr": 0.11, "rl": 0.15, "rr": 0.14 }
//     },
//     "fuel": { "levelL": 48.7, "stintLaps": 12.3, "consumptionLPerLap": 3.94 },
//     "ers": { "socPct": null },
//     "flags": { "yellow": false, "blue": false, "black": false }
//   },
//   "events": [
//     { "ts": 1730567889000, "type": "sector", "carNumber": "63", "sector": 1, "timeMs": 28765 },
//     { "ts": 1730567889500, "type": "raceControl", "flag": "yellow-local", "sector": 7 }
//   ],
//   "health": {
//     "source": "lmutools",
//     "freshnessMs": 84,
//     "http639x": "http://localhost:6397"
//   }
// }

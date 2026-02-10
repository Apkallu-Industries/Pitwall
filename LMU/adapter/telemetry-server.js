// adapters/lmu/telemetry-server.js
// LMU telemetry adapter (HYBRID MODE: REST + UDP)
// - REST: Polls all 25 cars from LMUTools API (position, speed, sectors)
// - UDP: Receives player inputs from native plugin (throttle, brake, steering, RPM)
// - Merge: Player car telemetry enriched with UDP data when available

// Load environment variables from .env file
require('dotenv').config();

const { WebSocketServer } = require('ws');
const express = require('express');
const axios = require('axios');
const dgram = require('dgram');

// AxisLog unified export system
const axisLogPath = require('../../services/axisLogPathService');
console.log('[lmu] ✅ AxisLog path service loaded');

// sql.js is optional - only loaded if MongoDB-only mode is disabled
let initSqlJs;
try {
  initSqlJs = require('sql.js');
} catch {
  // sql.js not installed - will use MongoDB-only mode
  initSqlJs = null;
}
const fs = require('fs');
const path = require('path');
const { 
  getCachedResult, 
  setCachedResult, 
  getCacheStats,
  setMongoCollection
} = require('./lapCache.js');

// Dynamic car resolver using LMU REST API
const LMUCarResolver = require('./car-resolver.js');
const carResolver = new LMUCarResolver('http://localhost:6397');

// Track name resolver for circuit identification
const LMUTrackResolver = require('./track-registry.js');
const trackResolver = new LMUTrackResolver();

// Track layout recorder for live map visualization
const TrackRecorder = require('./track-recorder.js');
const trackRecorder = new TrackRecorder();

// Track geometry generator for rich visualization (NEW!)
const { TrackGeometryGenerator } = require('./track-geometry-generator.js');
const geometryGenerator = new TrackGeometryGenerator();
geometryGenerator.enableDebug(); // Enable debug logging to diagnose lap detection

// Driver identity validator to ensure "YOU" marker is correct
const DriverIdentityValidator = require('./driver-identity.js');
const identityValidator = new DriverIdentityValidator();

// Lap capture system for automatic lap persistence
const LapCapture = require('./lap-capture.js');
const lapCapture = new LapCapture();

// Incident logger for multiplayer accountability (NEW!)
const IncidentLogger = require('./incident-logger.js');
const incidentLogger = new IncidentLogger();

// Incident analyzer for post-race malicious behavior detection (NEW!)
const IncidentAnalyzer = require('./incident-analyzer.js');
const incidentAnalyzer = new IncidentAnalyzer();

// Event listener: Auto-detect and log collisions
incidentLogger.on('incidentDetected', async (incident) => {
  console.log(`[IncidentLogger] 🚨 COLLISION: ${incident.drivers_involved.length} drivers @ ${incident.timestamp.toISOString()}`);
  incident.drivers_involved.forEach(d => {
    console.log(`  - ${d.driver_name}: speed Δ${d.speed_delta} km/h, steering rate ${d.steering_rate}`);
  });
  
  // Auto-export evidence bundle (optional - only for major incidents)
  if (incident.severity === 'major') {
    try {
      const filepath = path.join(__dirname, '../../evidence', `${incident.incident_id}.json`);
      await incidentLogger.exportEvidenceBundle(incident.incident_id, filepath);
      console.log(`[IncidentLogger] 📦 Evidence exported: ${filepath}`);
    } catch (err) {
      console.error(`[IncidentLogger] Failed to export evidence:`, err.message);
    }
  }
});

// Event listener: Save completed laps to MongoDB
lapCapture.on('lapCompleted', async (lap) => {
  if (!mongoEnabled || !mongoDB) {
    console.log('[lap-capture] ⚠️ Lap completed but MongoDB not enabled');
    return;
  }
  
  try {
    await mongoDB.collection('lmu_laps').insertOne(lap);
    const pbIndicator = lap.is_personal_best ? ' 🏆 PERSONAL BEST!' : '';
    console.log(`[lap-capture] ✅ Lap ${lap.lap_number} saved: ${lap.lap_time.toFixed(3)}s${pbIndicator}`);
    
    // Steam Integration: Auto-submit to leaderboard and check achievements
    if (lap.valid && lap.steam_id) {
      try {
        // Submit to Steam leaderboard (only valid laps with authenticated users)
        const leaderboardRes = await fetch('http://localhost:3012/api/leaderboard/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            track: lap.track,
            car: lap.car,
            lapTime: lap.lap_time,
            steam_id: lap.steam_id
          })
        }).catch(() => null);
        
        if (leaderboardRes?.ok) {
          console.log('[Steam] ✅ Lap submitted to leaderboard');
        }
        
        // Check for achievements
        const achievementRes = await fetch('http://localhost:3012/api/achievements/check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            steam_id: lap.steam_id,
            event: 'lap_completed',
            data: {
              lapTime: lap.lap_time,
              track: lap.track,
              car: lap.car,
              valid: lap.valid,
              isPB: lap.is_personal_best
            }
          })
        }).catch(() => null);
        
        if (achievementRes?.ok) {
          const data = await achievementRes.json();
          if (data.newAchievements && data.newAchievements.length > 0) {
            console.log('[Steam] 🏆 New achievements unlocked:', data.newAchievements.map(a => a.name).join(', '));
          }
        }
      } catch (err) {
        console.error('[Steam] Error processing lap:', err.message);
      }
    }
  } catch (err) {
    console.error('[lap-capture] ❌ Failed to save lap:', err.message);
  }
});

// ============================================================
//  UTILITY FUNCTIONS
// ============================================================

function safeParseJson(str) {
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

function startUdpIngest(port, host, onMessage) {
  const sock = dgram.createSocket('udp4');
  
  sock.on('message', (msg, rinfo) => {
    try {
      const str = msg.toString('utf8');
      if (onMessage) onMessage(str, rinfo);
    } catch (err) {
      console.error('[lmu] UDP parse error:', err.message);
    }
  });
  
  sock.on('error', (err) => {
    console.error('[lmu] UDP socket error:', err);
  });
  
  sock.bind(port, host, () => {
    console.log(`[lmu] UDP socket bound to ${host}:${port}`);
  });
  
  return sock;
}

// ============================================================
//  DATABASE INTEGRATION
// ============================================================

// MongoDB Integration (optional, supplements SQL.js for scalability)
const MongoService = require('../../electron/mongoService.js');
let mongoService = null;
let mongoDB = null;
let mongoEnabled = false;

// AI Knowledge Base: Store telemetry data for pattern learning across all games
const DB_PATH = path.join(process.cwd(), 'ddre-telemetry.db');
let db = null;
let SQL = null;

// Simplified LMU car resolver (matches lmu-car-registry.ts)
// Maps raw telemetry vehicle names to display names and classes
const LMU_CAR_MAPPINGS = {
  // Hypercar
  'alpine': { name: 'Alpine A424', class: 'Hypercar' },
  'aston': { name: 'Aston Martin Valkyrie AMR LMH', class: 'Hypercar' },
  'bmw hybrid': { name: 'BMW M Hybrid V8', class: 'Hypercar' },
  'bmw lmh': { name: 'BMW M Hybrid V8', class: 'Hypercar' },
  'bmw hypercar': { name: 'BMW M Hybrid V8', class: 'Hypercar' },
  'm hybrid v8': { name: 'BMW M Hybrid V8', class: 'Hypercar' },
  'cadillac': { name: 'Cadillac V-Series.R', class: 'Hypercar' },
  'ferrari_499': { name: 'Ferrari 499P', class: 'Hypercar' },
  '499p': { name: 'Ferrari 499P', class: 'Hypercar' },
  'glickenhaus': { name: 'Glickenhaus SCG 007', class: 'Hypercar' },
  'isotta': { name: 'Isotta Fraschini Tipo 6-C', class: 'Hypercar' },
  'lamborghini': { name: 'Lamborghini SC63', class: 'Hypercar' },
  'lambo': { name: 'Lamborghini SC63', class: 'Hypercar' },
  'peugeot': { name: 'Peugeot 9X8', class: 'Hypercar' },
  'porsche_963': { name: 'Porsche 963', class: 'Hypercar' },
  '963': { name: 'Porsche 963', class: 'Hypercar' },
  'toyota': { name: 'Toyota GR010-Hybrid', class: 'Hypercar' },
  'vanwall': { name: 'Vanwall Vandervell 680', class: 'Hypercar' },
  
  // LMP2
  'racing spirit of léman 2025 #10:lmp2': { name: 'Racing Spirit of Léman 2025 (Oreca LMP2)', class: 'LMP2' },
  'racing spirit of leman 2025 #10:lmp2': { name: 'Racing Spirit of Léman 2025 (Oreca LMP2)', class: 'LMP2' },
  'racing spirit of léman 2025 lmp2': { name: 'Racing Spirit of Léman 2025 (Oreca LMP2)', class: 'LMP2' },
  'racing spirit of leman 2025 lmp2': { name: 'Racing Spirit of Léman 2025 (Oreca LMP2)', class: 'LMP2' },
  'oreca 07': { name: 'Oreca 07 Gibson', class: 'LMP2' },
  'oreca': { name: 'Oreca 07 Gibson', class: 'LMP2' },
  
  // GTE
  'vantage_gte': { name: 'Aston Martin Vantage GTE', class: 'GTE' },
  'corvette_c8': { name: 'Chevrolet Corvette C8.R', class: 'GTE' },
  'ferrari_488': { name: 'Ferrari 488 GTE Evo', class: 'GTE' },
  '488': { name: 'Ferrari 488 GTE Evo', class: 'GTE' },
  'porsche_911_rsr': { name: 'Porsche 911 RSR-19', class: 'GTE' },
  'rsr': { name: 'Porsche 911 RSR-19', class: 'GTE' },
  
  // LMGT3 - More specific matches first
  // Racing Spirit of Léman (Aston Martin Vantage AMR LMGT3)
  'racing spirit of léman 2025 #10:wec': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  'racing spirit of leman 2025 #10:wec': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  'racing spirit of léman 2025 #10:lm': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  'racing spirit of leman 2025 #10:lm': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  'racing spirit of léman 2025 #10': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  'racing spirit of leman 2025 #10': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  '#10 racing spirit': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  
  // Richard Mille AF Corse (Ferrari 296 LMGT3)
  'richard mille af corse 2025 #150:lm': { name: 'Ferrari 296 LMGT3', class: 'LMGT3' },
  'richard mille af corse 2025 #150:wec': { name: 'Ferrari 296 LMGT3', class: 'LMGT3' },
  'richard mille af corse 2025 #150': { name: 'Ferrari 296 LMGT3', class: 'LMGT3' },
  'richard mille af corse': { name: 'Ferrari 296 LMGT3', class: 'LMGT3' },
  'af corse': { name: 'Ferrari 296 LMGT3', class: 'LMGT3' },
  
  // Generic LMGT3 entries
  'aston martin racing spirit of léman': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  'aston martin racing spirit of leman': { name: 'Aston Martin Vantage AMR LMGT3', class: 'LMGT3' },
  'bmw gt3 custom': { name: 'BMW M4 LMGT3', class: 'LMGT3' },
  'bmw m4 gt3': { name: 'BMW M4 LMGT3', class: 'LMGT3' },
  'bmw_m4': { name: 'BMW M4 LMGT3', class: 'LMGT3' },
  'm4_lmgt3': { name: 'BMW M4 LMGT3', class: 'LMGT3' },
  'm4 lmgt3': { name: 'BMW M4 LMGT3', class: 'LMGT3' },
  'bmw m4 lmgt3 evo': { name: 'BMW M4 LMGT3 Evo', class: 'LMGT3' },
  'm4_evo': { name: 'BMW M4 LMGT3 Evo', class: 'LMGT3' },
  'm4 evo': { name: 'BMW M4 LMGT3 Evo', class: 'LMGT3' },
  'vantage_lmgt3': { name: 'Aston Martin Vantage AMR LMGT3 Evo', class: 'LMGT3' },
  'z06': { name: 'Chevrolet Corvette Z06 LMGT3.R', class: 'LMGT3' },
  'ferrari_296': { name: 'Ferrari 296 LMGT3', class: 'LMGT3' },
  '296': { name: 'Ferrari 296 LMGT3', class: 'LMGT3' },
  'mustang': { name: 'Ford Mustang LMGT3', class: 'LMGT3' },
  'huracan': { name: 'Lamborghini Huracán LMGT3 Evo 2', class: 'LMGT3' },
  'lexus': { name: 'Lexus RC F LMGT3', class: 'LMGT3' },
  'mercedes amg custom team': { name: 'Mercedes-AMG GT3 LMGT3', class: 'LMGT3' },
  'mercedes amg gt3': { name: 'Mercedes-AMG GT3 LMGT3', class: 'LMGT3' },
  'mercedes-amg gt3': { name: 'Mercedes-AMG GT3 LMGT3', class: 'LMGT3' },
  'mercedes': { name: 'Mercedes-AMG GT3 LMGT3', class: 'LMGT3' },
  'mclaren': { name: 'McLaren 720S LMGT3 Evo', class: 'LMGT3' },
  '720s': { name: 'McLaren 720S LMGT3 Evo', class: 'LMGT3' },
  'porsche_911_lmgt3': { name: 'Porsche 911 LMGT3 R (992)', class: 'LMGT3' }
};

// Track unmatched vehicles for logging
const unmatchedVehicles = new Set();

/**
 * Resolve vehicle name using dynamic car resolver
 * Falls back to manual mappings if resolver not initialized
 * @param {string} rawVehicleName - Raw vehicle name from telemetry
 * @returns {{ car_name: string, car_class: string } | null}
 */
function resolveLMUCar(rawVehicleName) {
  if (!rawVehicleName) return null;

  // Try dynamic resolver first
  if (carResolver.isInitialized) {
    const resolved = carResolver.resolve(rawVehicleName);
    if (resolved) {
      // console.log(`[LMU Car Resolver] Matched "${rawVehicleName}" → ${resolved.car_name} (${resolved.car_class})`); // Disabled spam
      return resolved;
    }
  }

  // Fallback to manual mappings (for backwards compatibility)
  const normalized = rawVehicleName.toLowerCase();
  const sortedKeys = Object.keys(LMU_CAR_MAPPINGS).sort((a, b) => b.length - a.length);
  
  for (const key of sortedKeys) {
    if (normalized.includes(key)) {
      const value = LMU_CAR_MAPPINGS[key];
      // console.log(`[LMU Car Resolver] Fallback match "${rawVehicleName}" → ${value.name} (${value.class})`); // Disabled spam
      return { car_name: value.name, car_class: value.class };
    }
  }
  
  // Log unmatched vehicles
  if (!unmatchedVehicles.has(rawVehicleName)) {
    unmatchedVehicles.add(rawVehicleName);
    console.warn(`[LMU Car Resolver] ⚠️  Unmatched vehicle: "${rawVehicleName}"`);
    
    // Log to file for easy review
    try {
      const logEntry = `${new Date().toISOString()} | "${rawVehicleName}"\n`;
      fs.appendFileSync(path.join(process.cwd(), 'lmu-unmatched-cars.log'), logEntry);
    } catch {
      // Ignore file write errors
    }
  }
  
  return null;
}

// ============================================================
// DATABASE MODE: MongoDB-only by default (Dell PowerEdge R430)
// Set DDRE_ENABLE_SQLJS=1 to enable legacy SQL.js fallback
// ============================================================
const enableSqlJs = process.env.DDRE_ENABLE_SQLJS === '1' || process.env.DDRE_ENABLE_SQLJS === 'true';
const disableSqlJs = !enableSqlJs || !initSqlJs;

if (disableSqlJs) {
  console.log('[lmu] ✅ MongoDB-only mode (default)');
  console.log('[lmu] 📡 Connecting to Dell PowerEdge R430 MongoDB server...');
  // Initialize MongoDB immediately
  initMongoDB().then(() => {
    console.log('[lmu] ✅ MongoDB connection established');
  });
} else {
  // Legacy SQL.js initialization (only if explicitly enabled)
  console.log('[lmu] ⚠️ Legacy SQL.js mode enabled via DDRE_ENABLE_SQLJS=1');
  initSqlJs().then(SQL_module => {
    SQL = SQL_module;
    
    try {
      // Load existing database or create new one
      let dbData;
      if (fs.existsSync(DB_PATH)) {
        dbData = fs.readFileSync(DB_PATH);
        db = new SQL.Database(dbData);
        console.log('[lmu] ✅ AI Knowledge Base loaded:', DB_PATH);
      } else {
        db = new SQL.Database();
        console.log('[lmu] ✅ AI Knowledge Base created:', DB_PATH);
      }
      
      // Ensure LMU telemetry tables exist for AI learning
      db.run(`
      CREATE TABLE IF NOT EXISTS lmu_sessions (
        session_id TEXT PRIMARY KEY,
        track_name TEXT,
        session_type TEXT,
        driver_name TEXT,
        car_class TEXT,
        start_time INTEGER,
        end_time INTEGER,
        total_laps INTEGER,
        best_lap_time REAL,
        weather_conditions TEXT,
        track_temp REAL,
        air_temp REAL
      );
    `);
    
    db.run(`
      CREATE TABLE IF NOT EXISTS lmu_telemetry (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        lap_number INTEGER NOT NULL,
        driver_name TEXT,
        is_player INTEGER DEFAULT 0,
        speed REAL,
        position INTEGER,
        fuel_fraction REAL,
        tire_temp_fl REAL,
        tire_temp_fr REAL,
        tire_temp_rl REAL,
        tire_temp_rr REAL,
        brake_temp_fl REAL,
        brake_temp_fr REAL,
        brake_temp_rl REAL,
        brake_temp_rr REAL,
        data_json TEXT,
        FOREIGN KEY (session_id) REFERENCES lmu_sessions(session_id)
      );
    `);
    
    db.run(`
      CREATE TABLE IF NOT EXISTS lmu_lap_analysis (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        lap_number INTEGER NOT NULL,
        lap_time REAL,
        sector1_time REAL,
        sector2_time REAL,
        sector3_time REAL,
        is_valid INTEGER DEFAULT 1,
        corner_analysis TEXT,
        setup_notes TEXT,
        FOREIGN KEY (session_id) REFERENCES lmu_sessions(session_id)
      );
    `);
    
    db.run(`CREATE INDEX IF NOT EXISTS idx_lmu_telemetry_session ON lmu_telemetry(session_id);`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_lmu_telemetry_lap ON lmu_telemetry(session_id, lap_number);`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_lmu_lap_analysis_session ON lmu_lap_analysis(session_id);`);
    
    // Migration: Add driver_name and is_player columns if they don't exist
    try {
      db.run(`ALTER TABLE lmu_telemetry ADD COLUMN driver_name TEXT;`);
      db.run(`ALTER TABLE lmu_telemetry ADD COLUMN is_player INTEGER DEFAULT 0;`);
      console.log('[lmu] ✅ Migrated lmu_telemetry table with driver tracking columns');
    } catch {
      // Columns may already exist - that's fine
      console.log('[lmu] ℹ️ Table migration skipped (columns may already exist)');
    }
    
    // Save database to disk
    const data = db.export();
    fs.writeFileSync(DB_PATH, data);
    
    console.log('[lmu] ✅ AI Knowledge Base tables initialized (sessions, telemetry, lap_analysis)');
  } catch (err) {
    console.warn('[lmu] ⚠️ AI Knowledge Base error:', err.message);
    console.warn('[lmu] ⚠️ Continuing in REST-only mode without persistent learning');
    db = null;
  }
}).catch(err => {
  console.warn('[lmu] ⚠️ AI Knowledge Base initialization failed:', err.message);
  console.warn('[lmu] ⚠️ Continuing in REST-only mode without persistent learning');
});
} // End of else block (legacy SQL.js initialization)

// Initialize MongoDB (optional, supplements SQL.js for scalability)
async function initMongoDB() {
  try {
    console.log('[MongoDB] Attempting connection...');
    mongoService = new MongoService({
      uri: process.env.MONGODB_URI,
      dbName: process.env.MONGODB_DB || 'ddre'
    });
    
    // Check if MongoDB is configured
    if (!process.env.MONGODB_URI) {
      console.log('[MongoDB] ℹ️ Not configured - using SQL.js only');
      return;
    }
    
    // Connect to MongoDB
    const client = await mongoService.connect();
    mongoDB = client.db('ddre');
    
    // Test connection with ping
    await mongoDB.admin().ping();
    
    // Create indexes for performance
    await mongoDB.collection('lmu_telemetry').createIndex({ timestamp: -1 });
    await mongoDB.collection('lmu_telemetry').createIndex({ session_id: 1, lap_number: 1 });
    await mongoDB.collection('lmu_telemetry').createIndex({ driver_name: 1 });
    await mongoDB.collection('lmu_telemetry').createIndex({ car_class: 1 });
    await mongoDB.collection('lmu_sessions').createIndex({ session_id: 1 }, { unique: true });
    await mongoDB.collection('lmu_sessions').createIndex({ start_time: -1 });
    
    // Enable lapCache MongoDB persistence
    setMongoCollection(mongoDB.collection('lmu_lap_cache'));
    
    // Enable incident logger MongoDB persistence
    incidentLogger.setMongoDb(mongoDB);
    
    // Enable incident analyzer MongoDB persistence
    incidentAnalyzer.setMongoDb(mongoDB);
    
    // Create incident logging indexes
    await mongoDB.collection('incident_sessions').createIndex({ session_id: 1 }, { unique: true });
    await mongoDB.collection('incident_sessions').createIndex({ start_time: -1 });
    await mongoDB.collection('incident_drivers').createIndex({ session_id: 1, driver_id: 1 }, { unique: true });
    await mongoDB.collection('incident_drivers').createIndex({ driver_name: 1 });
    await mongoDB.collection('incident_inputs').createIndex({ session_id: 1, driver_id: 1, timestamp: 1 });
    await mongoDB.collection('incident_inputs').createIndex({ timestamp: -1 });
    await mongoDB.collection('incidents').createIndex({ incident_id: 1 }, { unique: true });
    await mongoDB.collection('incidents').createIndex({ session_id: 1, timestamp: 1 });
    
    // Auto-delete incident inputs after 30 days to manage storage
    await mongoDB.collection('incident_inputs').createIndex(
      { timestamp: 1 }, 
      { expireAfterSeconds: 2592000 }
    );
    
    mongoEnabled = true;
    const mode = process.env.DDRE_DISABLE_SQLJS === '1' || process.env.DDRE_DISABLE_SQLJS === 'true' 
      ? 'MongoDB-only mode' 
      : 'Dual-write enabled (SQL.js + MongoDB)';
    console.log('[MongoDB] ✅ Connected to ddre database with performance indexes');
    console.log(`[MongoDB] ✅ ${mode}`);
    console.log('[MongoDB] ✅ lapCache persistence activated');
    console.log('[MongoDB] ✅ incidentLogger persistence activated (30-day TTL)');
    
  } catch (err) {
    console.warn('[MongoDB] ⚠️ Connection failed:', err.message);
    console.warn('[MongoDB] ⚠️ Continuing with SQL.js only');
    mongoEnabled = false;
    mongoDB = null;
  }
}

// Initialize MongoDB is now handled conditionally above based on DDRE_DISABLE_SQLJS flag
// Removed duplicate initMongoDB() call to prevent dual initialization

// Helper to save database to disk (sql.js keeps data in memory)
function saveDatabase() {
  if (db && SQL) {
    try {
      const data = db.export();
      fs.writeFileSync(DB_PATH, data);
    } catch (err) {
      console.error('[lmu] Failed to save database:', err.message);
    }
  }
}

// Save database every 30 seconds
setInterval(saveDatabase, 30000);

// Save database on process exit
process.on('beforeExit', saveDatabase);
process.on('SIGINT', () => {
  saveDatabase();
  process.exit();
});

// Helper to execute INSERT/UPDATE/DELETE with sql.js
function dbRun(query, params = []) {
  if (!db) return false;
  try {
    db.run(query, params);
    return true;
  } catch (err) {
    console.error('[lmu] Database query failed:', err.message);
    return false;
  }
}

// Helper to execute SELECT queries with sql.js
function dbGet(query, params = []) {
  if (!db) return null;
  try {
    const stmt = db.prepare(query);
    stmt.bind(params);
    const hasRow = stmt.step();
    if (!hasRow) {
      stmt.free();
      return null;
    }
    const row = stmt.getAsObject();
    stmt.free();
    return row;
  } catch (err) {
    console.error('[lmu] Database query failed:', err.message);
    return null;
  }
}

// Helper to execute SELECT queries that return multiple rows
function dbAll(query, params = []) {
  if (!db) return [];
  try {
    const stmt = db.prepare(query);
    stmt.bind(params);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  } catch (err) {
    console.error('[lmu] Database query failed:', err.message);
    return [];
  }
}

// Helper to get current lap from most recent player telemetry
// Used for cache key generation
function getCurrentLap() {
  if (!db) return 0;
  try {
    const player = dbGet(`
      SELECT lap_number FROM lmu_telemetry
      WHERE is_player = 1
      ORDER BY timestamp DESC
      LIMIT 1
    `);
    return player ? player.lap_number : 0;
  } catch (err) {
    console.error('[lmu] Failed to get current lap:', err.message);
    return 0;
  }
}

const DEFAULT_SESSION_PATH = process.env.LMU_TOOLS_SESSION_PATH || '/rest/watch/sessionInfo';
const DEFAULT_TELEM_PATH = process.env.LMU_TOOLS_TELEMETRY_PATH || '/rest/watch/standings';

function start(opts = {}) {
  const port = Number(opts.port || process.env.LMU_BRIDGE_PORT || 3011);
  const wsHost = process.env.LMU_WS_HOST || '127.0.0.1';
  const wss = new WebSocketServer({ port, host: wsHost });
  
  const httpPort = Number(process.env.LMU_BRIDGE_HTTP_PORT || 3012);
  const httpHost = process.env.LMU_HTTP_HOST || '127.0.0.1';
  const app = express();
  
  // ═══════════════════════════════════════════════════════════════════════════
  // CORS - Allow frontend (port 5173) to access API
  // ═══════════════════════════════════════════════════════════════════════════
  const cors = require('cors');
  app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true
  }));
  
  app.use(express.json({ limit: '1mb' }));
  
  // ═══════════════════════════════════════════════════════════════════════════
  // STEAM AUTHENTICATION - Secure user login via Steam OpenID
  // ═══════════════════════════════════════════════════════════════════════════
  const cookieParser = require('cookie-parser');
  const steamAuthRoutes = require('../../electron/steamAuthRoutes');
  const steamFriendsRoutes = require('../../electron/steamFriendsRoutes');
  const achievementsRoutes = require('../../electron/achievementsRoutes');
  const steamLeaderboardRoutes = require('../../electron/steamLeaderboardRoutes');
  const steamRichPresenceRoutes = require('../../electron/steamRichPresenceRoutes');
  const steamCloudRoutes = require('../../electron/steamCloudRoutes');
  
  app.use(cookieParser());
  app.use('/api/auth/steam', steamAuthRoutes);
  app.use('/api/steam', steamFriendsRoutes);
  app.use('/api/steam', steamRichPresenceRoutes);
  app.use('/api/steam', steamCloudRoutes);
  app.use('/api/achievements', achievementsRoutes);
  app.use('/api/leaderboard', steamLeaderboardRoutes);
  
  // Make MongoDB service available to auth routes for user storage
  if (mongoService) {
    app.locals.mongoService = mongoService;
  }
  
  // Serve test page for Steam authentication
  app.get('/test-steam-login.html', (_req, res) => {
    res.sendFile(path.join(__dirname, '../../test-steam-login.html'));
  });
  
  // Serve Steam auth callback page (handles popup closure and postMessage)
  app.get('/steam-auth-callback.html', (_req, res) => {
    res.sendFile(path.join(__dirname, '../../steam-auth-callback.html'));
  });
  
  // Initialize dynamic car resolver
  carResolver.initialize().then(success => {
    if (success) {
      const stats = carResolver.getStats();
      console.log(`[LMU Car Resolver] ✅ Initialized with ${stats.totalMappings} cars`);
      console.log(`[LMU Car Resolver] 📊 ${stats.manufacturers.length} manufacturers, ${stats.carClasses.length} classes`);
    } else {
      console.log('[LMU Car Resolver] ⚠️ Using fallback manual mappings');
    }
  }).catch(err => {
    console.error('[LMU Car Resolver] ❌ Initialization failed:', err.message);
  });
  
  // ═══════════════════════════════════════════════════════════════════════════
  // CORS Middleware - Allow frontend to access telemetry endpoints
  // ═══════════════════════════════════════════════════════════════════════════
  app.use((req, res, next) => {
    // For Steam auth routes, allow credentials and specific origin
    if (req.path.startsWith('/api/auth/steam')) {
      const origin = req.headers.origin || 'http://localhost:5173';
      res.header("Access-Control-Allow-Origin", origin);
      res.header("Access-Control-Allow-Credentials", "true");
      res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Cookie");
      res.header("Access-Control-Expose-Headers", "Set-Cookie");
    } else {
      // Other routes can use wildcard (no credentials needed)
      res.header("Access-Control-Allow-Origin", "*");
      res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
    }
    
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });
  
  let status = { source: 'idle', connected: false, lastTs: null, session: null };
  let packetsReceived = 0;
  let lastPacketSize = null;
  const adapterVersion = process.env.LMU_ADAPTER_VERSION || 'hybrid-telemetry';
  let currentSessionId = null;
  let sessionStarted = false;
  let sessionCache = null; // Track session info for recording
  let lastTrackName = null; // Track name for session change detection
  const detectedVehicles = new Set(); // Cache for logged vehicle names
  
  // AxisLog auto-export buffer - stores telemetry frames for session export
  let sessionTelemetryBuffer = [];
  let sessionStartTime = null;
  let sessionMetadata = null;
  const AXIS_LOG_AUTO_EXPORT = true; // Enable/disable auto-export on session end
  const MAX_BUFFER_FRAMES = 500000; // ~2.3 hours at 60fps - prevent memory bloat
  
  app.get('/api/lmu/status', (_req, res) => {
    const freshnessMs = typeof status.lastTs === 'number' ? Math.max(0, Date.now() - status.lastTs) : null;
    res.json({
      ...status,
      freshnessMs,
      packetsReceived,
      adapterVersion,
      lastPacketSize,
    });
  });

  // Health endpoint for scripts/tools compatibility (legacy path under /api/leaderboard)
  app.get('/api/leaderboard/health', (_req, res) => {
    const now = Date.now();
    const udpFresh = playerInputs && playerInputs.lastUpdated && (now - playerInputs.lastUpdated) < 2000;
    const nonZero = !!(
      (playerInputs?.rpm || 0) > 0 ||
      (playerInputs?.throttle || 0) > 1 ||
      (playerInputs?.brake || 0) > 1 ||
      (playerInputs?.gear || 0) !== 0
    );

    res.json({
      adapter: 'lmu',
      ws: { host: wsHost, port },
      http: { host: httpHost, port: httpPort },
      toolsUrl,
      udp: {
        host: process.env.LMU_UDP_HOST || '127.0.0.1',
        port: process.env.LMU_UDP_PORT ? Number(process.env.LMU_UDP_PORT) : null,
        active: udpFresh,
        nonZero,
        last: udpFresh ? {
          rpm: playerInputs?.rpm || 0,
          throttle: playerInputs?.throttle || 0,
          brake: playerInputs?.brake || 0,
          gear: playerInputs?.gear || 0,
          speedKmh: playerInputs?.speedKmh || 0
        } : null,
        ageMs: playerInputs?.lastUpdated ? (now - playerInputs.lastUpdated) : null
      },
      rest: {
        status: status?.connected === true,
        freshnessMs: typeof status.lastTs === 'number' ? Math.max(0, now - status.lastTs) : null
      }
    });
  });
  
  // Live standings endpoint for track map visualization
  let latestStandings = [];
  // REMOVED: Duplicate endpoint - see line 2413 for the proper transformed version
  
  // Incident logging API endpoints
  app.get('/api/lmu/incidents', async (_req, res) => {
    try {
      const stats = incidentLogger.getSessionStats();
      const incidents = incidentLogger.getSessionIncidents();
      res.json({
        session_id: stats.session_id,
        is_recording: stats.is_recording,
        total_drivers: stats.total_drivers,
        total_samples: stats.total_samples,
        incidents_detected: stats.incidents_detected,
        incidents: incidents,
        drivers: stats.drivers
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get('/api/lmu/incidents/:incidentId/evidence', async (req, res) => {
    try {
      const bundle = await incidentLogger.generateEvidenceBundle(req.params.incidentId);
      res.json(bundle);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get('/api/lmu/incidents/:incidentId/export', async (req, res) => {
    try {
      const filepath = path.join(__dirname, '../../evidence', `${req.params.incidentId}.json`);
      await incidentLogger.exportEvidenceBundle(req.params.incidentId, filepath);
      res.download(filepath);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  // Post-race AI analysis endpoints
  app.post('/api/lmu/analyze/:sessionId', async (req, res) => {
    try {
      const analysis = await incidentAnalyzer.analyzeSession(req.params.sessionId);
      const recommendation = incidentAnalyzer.generateReportRecommendation(analysis);
      
      res.json({
        analysis,
        recommendation,
        summary: {
          total_drivers: analysis.analyzed_drivers,
          flagged_drivers: analysis.flagged_drivers,
          total_incidents: analysis.total_incidents,
          should_report: recommendation.shouldReport
        }
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get('/api/lmu/analyze/results/:sessionId', async (req, res) => {
    try {
      const results = await mongoDB.collection('incident_analysis').findOne({
        session_id: req.params.sessionId
      });
      
      if (!results) {
        return res.status(404).json({ error: 'Analysis not found. Run POST /api/lmu/analyze/:sessionId first' });
      }
      
      const recommendation = incidentAnalyzer.generateReportRecommendation(results);
      res.json({ results, recommendation });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get('/api/lmu/analyze/driver/:sessionId/:steamId', async (req, res) => {
    try {
      const analysis = await mongoDB.collection('incident_analysis').findOne({
        session_id: req.params.sessionId
      });
      
      if (!analysis) {
        return res.status(404).json({ error: 'Analysis not found' });
      }
      
      const driverReport = analysis.reports.find(r => r.steam_id === req.params.steamId);
      
      if (!driverReport) {
        return res.status(404).json({ error: 'Driver not found in analysis' });
      }
      
      res.json({
        driver_id: driverReport.driver_id,
        steam_id: driverReport.steam_id,
        confidence: driverReport.confidence,
        incidents: driverReport.incidents,
        suspicious_patterns: driverReport.suspiciousPatterns,
        recommendation: driverReport.confidence > 70 ? 'Report for malicious behavior' : 'Monitor'
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  // Evidence bundle export endpoints
  app.get('/api/lmu/evidence/:sessionId/:steamId', async (req, res) => {
    try {
      const analysis = await mongoDB.collection('incident_analysis').findOne({
        session_id: req.params.sessionId
      });
      
      if (!analysis) {
        return res.status(404).json({ error: 'Analysis not found' });
      }
      
      const driverReport = analysis.reports.find(r => r.steam_id === req.params.steamId);
      
      if (!driverReport) {
        return res.status(404).json({ error: 'Driver not found in analysis' });
      }
      
      // Generate evidence bundle
      const bundle = await incidentAnalyzer.generateEvidenceBundle(
        req.params.sessionId,
        req.params.steamId,
        driverReport.incidents
      );
      
      res.json(bundle);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get('/api/lmu/evidence/:sessionId/:steamId/download', async (req, res) => {
    try {
      const analysis = await mongoDB.collection('incident_analysis').findOne({
        session_id: req.params.sessionId
      });
      
      if (!analysis) {
        return res.status(404).json({ error: 'Analysis not found' });
      }
      
      const driverReport = analysis.reports.find(r => r.steam_id === req.params.steamId);
      
      if (!driverReport) {
        return res.status(404).json({ error: 'Driver not found in analysis' });
      }
      
      // Generate evidence bundle
      const bundle = await incidentAnalyzer.generateEvidenceBundle(
        req.params.sessionId,
        req.params.steamId,
        driverReport.incidents
      );
      
      const driver = await mongoDB.collection('incident_drivers').findOne({
        session_id: req.params.sessionId,
        steam_id: req.params.steamId
      });
      
      const filename = `evidence_${driver.driver_name.replace(/\s+/g, '_')}_${req.params.steamId}_${req.params.sessionId}.json`;
      
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.json(bundle);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get('/api/lmu/evidence/:sessionId/all', async (req, res) => {
    try {
      const analysis = await mongoDB.collection('incident_analysis').findOne({
        session_id: req.params.sessionId
      });
      
      if (!analysis) {
        return res.status(404).json({ error: 'Analysis not found' });
      }
      
      // Generate evidence bundles for all flagged drivers
      const bundles = [];
      
      for (const report of analysis.reports) {
        if (report.confidence > 70 && report.incidents.length > 0) {
          const bundle = await incidentAnalyzer.generateEvidenceBundle(
            req.params.sessionId,
            report.steam_id,
            report.incidents
          );
          bundles.push(bundle);
        }
      }
      
      res.json({
        session_id: req.params.sessionId,
        total_flagged_drivers: bundles.length,
        bundles
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  // Driver reputation endpoints
  app.get('/api/lmu/reputation/:steamId', async (req, res) => {
    try {
      const reputation = await mongoDB.collection('driver_reputation').findOne({
        steam_id: req.params.steamId
      });
      
      if (!reputation) {
        return res.json({
          steam_id: req.params.steamId,
          reputation_score: 0,
          severity_level: 'clean',
          total_incidents: 0,
          total_clean_races: 0,
          message: 'No reputation data - new driver or clean record'
        });
      }
      
      res.json(reputation);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.get('/api/lmu/reputation/check-session/:sessionId', async (req, res) => {
    try {
      // Get all drivers in session
      const drivers = await mongoDB.collection('incident_drivers')
        .find({ session_id: req.params.sessionId })
        .toArray();
      
      const steamIds = drivers.map(d => d.steam_id).filter(id => id);
      
      // Check reputation for all drivers
      const reputations = await mongoDB.collection('driver_reputation')
        .find({ steam_id: { $in: steamIds } })
        .toArray();
      
      const dirtyDrivers = reputations.filter(r => r.severity_level !== 'clean');
      
      res.json({
        session_id: req.params.sessionId,
        total_drivers: drivers.length,
        dirty_drivers_in_session: dirtyDrivers.length,
        warnings: dirtyDrivers.map(r => ({
          steam_id: r.steam_id,
          driver_name: r.driver_name,
          reputation_score: r.reputation_score,
          severity: r.severity_level,
          total_incidents: r.total_incidents,
          last_flagged: r.last_flagged,
          recent_incidents: r.incidents.slice(-3).map(i => ({
            type: i.type,
            track: i.track,
            timestamp: i.timestamp,
            confidence: i.confidence
          }))
        }))
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post('/api/lmu/reputation/update/:sessionId', async (req, res) => {
    try {
      // Fetch incident analysis for session
      const analysis = await mongoDB.collection('incident_analysis').findOne({
        session_id: req.params.sessionId
      });
      
      if (!analysis) {
        return res.status(404).json({ error: 'Analysis not found - run analysis first' });
      }
      
      // Get session metadata
      const session = await mongoDB.collection('incident_sessions').findOne({
        session_id: req.params.sessionId
      });
      
      const updated = [];
      
      // Update reputation for each driver
      for (const report of analysis.reports) {
        const steamId = report.steam_id;
        if (!steamId) continue;
        
        // Fetch existing reputation
        let reputation = await mongoDB.collection('driver_reputation').findOne({
          steam_id: steamId
        });
        
        if (!reputation) {
          // Create new reputation record
          reputation = {
            steam_id: steamId,
            driver_name: report.driver_id,
            reputation_score: 0,
            total_incidents: 0,
            total_clean_races: 0,
            incidents: [],
            clean_races: [],
            severity_level: 'clean',
            last_flagged: null,
            last_clean_race: null,
            ddre_account_status: 'active'
          };
        }
        
        // Check if driver had incidents
        const highConfidenceIncidents = report.incidents.filter(i => i.confidence > 75);
        
        if (highConfidenceIncidents.length > 0) {
          // Deduct points for each incident
          for (const incident of highConfidenceIncidents) {
            const penalty = getIncidentPenalty(incident.type);
            reputation.reputation_score -= penalty;
            reputation.total_incidents++;
            reputation.incidents.push({
              type: incident.type,
              session_id: req.params.sessionId,
              track: session?.track_name || 'Unknown',
              confidence: incident.confidence,
              timestamp: new Date().toISOString(),
              points_deducted: -penalty
            });
          }
          reputation.last_flagged = new Date().toISOString();
        } else {
          // Clean race - award points
          reputation.reputation_score += 2;
          reputation.total_clean_races++;
          reputation.clean_races.push({
            session_id: req.params.sessionId,
            track: session?.track_name || 'Unknown',
            timestamp: new Date().toISOString(),
            points_earned: 2
          });
          reputation.last_clean_race = new Date().toISOString();
        }
        
        // Update severity level
        if (reputation.reputation_score >= 0) {
          reputation.severity_level = 'clean';
        } else if (reputation.reputation_score >= -15) {
          reputation.severity_level = 'watchlist';
        } else {
          reputation.severity_level = 'dirty';
        }
        
        // Save to database
        await mongoDB.collection('driver_reputation').updateOne(
          { steam_id: steamId },
          { $set: reputation },
          { upsert: true }
        );
        
        updated.push({
          steam_id: steamId,
          driver_name: reputation.driver_name,
          reputation_score: reputation.reputation_score,
          severity_level: reputation.severity_level,
          incidents_this_session: highConfidenceIncidents.length
        });
      }
      
      res.json({
        session_id: req.params.sessionId,
        drivers_updated: updated.length,
        updated
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  
  // Helper function for incident penalties
  function getIncidentPenalty(incidentType) {
    const penalties = {
      'dangerous_reverse': 15,
      'pit_maneuver': 12,
      'unsafe_rejoin': 10,
      'intentional_collision': 8,
      'brake_check': 6,
      'dive_bomb': 5,
      'blocking': 4,
      'stationary_blocking': 3,
      'unsafe_track_clearing': 3
    };
    return penalties[incidentType] || 2;
  }
  
  // Track recording endpoints
  app.post('/api/lmu/track/record/start', (req, res) => {
    const trackName = req.body.trackName || sessionCache?.TrackName || 'Unknown Track';
    trackRecorder.startRecording(trackName);
    console.log(`[Track Recorder] 🔴 Recording started: ${trackName}`);
    res.json({ success: true, message: `Recording started for ${trackName}` });
  });
  
  app.post('/api/lmu/track/record/stop', async (_req, res) => {
    const layout = trackRecorder.stopRecording();
    console.log(`[Track Recorder] ⚫ Recording stopped: ${layout.samples.length} points captured`);
    
    // Save to MongoDB if enabled
    if (mongoEnabled && layout.samples.length > 0) {
      try {
        await mongoDB.collection('track_layouts').insertOne({
          track_name: layout.trackName,
          created_at: new Date(),
          samples: layout.samples.length,
          bounds: layout.bounds,
          svg_path: layout.svgPath,
          viewBox: layout.viewBox,
          layout: layout
        });
        console.log(`[Track Recorder] 💾 Layout saved to MongoDB: ${layout.trackName}`);
      } catch (err) {
        console.warn('[Track Recorder] ⚠️ MongoDB save failed:', err.message);
      }
    }
    
    res.json({ success: true, layout });
  });

  // Laps API routes (replay functionality)
  const lapsRouter = require('./api/laps.js');
  app.use('/api/lmu/laps', lapsRouter);

  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: 'hello', data: { adapter: 'lmu', version: '1.0' } }));
    console.log('[lmu] WS client connected');
    
    // Handle track recording commands via WebSocket
    ws.on('message', (msg) => {
      try {
        const data = JSON.parse(msg.toString());
        
        if (data.type === 'recordTrackStart') {
          const trackName = data.trackName || sessionCache?.TrackName || 'Unknown Track';
          trackRecorder.startRecording(trackName);
          console.log(`[Track Recorder] 🔴 Recording started via WS: ${trackName}`);
          ws.send(JSON.stringify({ type: 'recordingStarted', trackName }));
        }
        
        if (data.type === 'recordTrackStop') {
          const layout = trackRecorder.stopRecording();
          console.log(`[Track Recorder] ⚫ Recording stopped via WS: ${layout.samples.length} points`);
          
          // Save to MongoDB
          if (mongoEnabled && layout.samples.length > 0) {
            mongoDB.collection('track_layouts').insertOne({
              track_name: layout.trackName,
              created_at: new Date(),
              samples: layout.samples.length,
              bounds: layout.bounds,
              svg_path: layout.svgPath,
              viewBox: layout.viewBox,
              layout: layout
            }).then(() => {
              console.log(`[Track Recorder] 💾 Layout saved via WS: ${layout.trackName}`);
            }).catch(err => {
              console.warn('[Track Recorder] ⚠️ MongoDB save failed:', err.message);
            });
          }
          
          ws.send(JSON.stringify({ type: 'recordingStopped', layout }));
        }
      } catch (err) {
        console.error('[WebSocket] Message parse error:', err.message);
      }
    });
    
    ws.on('close', () => console.log('[lmu] WS client disconnected'));
  });

  const broadcast = (type, data) => {
    const msg = JSON.stringify({ type, data });
    wss.clients.forEach((client) => {
      if (client.readyState === 1) client.send(msg);
    });
  };

  const toolsUrl = process.env.LMU_TOOLS_URL || 'http://[::1]:6397';
  
  // UDP telemetry receiver (for player inputs from native plugin)
  const udpPort = process.env.LMU_UDP_PORT ? Number(process.env.LMU_UDP_PORT) : null;
  let playerInputs = {}; // Store latest player inputs (throttle, brake, steering, etc.)
  
  if (udpPort) {
    const udpHost = process.env.LMU_UDP_HOST || '127.0.0.1';
    startUdpIngest(udpPort, udpHost, (msg) => {
      const packet = safeParseJson(msg);
      if (!packet || typeof packet !== 'object') return;
      
      // Handle shared memory telemetry packets from tools/shm-reader
      if (packet.type === 'shm_telemetry' && packet.data && packet.data.physics) {
        const phys = packet.data.physics;
        playerInputs = {
          throttle: phys.throttle || 0,
          brake: phys.brake || 0,
          clutch: phys.clutch || 0,
          steering: phys.steering || 0,  // steerAngle from shared memory
          rpm: phys.rpm || 0,
          gear: phys.gear || 0,
          fuel: 0,  // Not in this packet
          speedKmh: phys.speedKmh || 0,
          lastUpdated: Date.now()
        };
        
        // Broadcast raw shared memory physics data to WebSocket clients
        broadcast('shm_physics', phys);
      }
      // Legacy UDP telemetry format
      else if (packet.type === 'telemetry' && packet.data) {
        // Store player inputs for merging with REST data
        playerInputs = {
          throttle: packet.data.throttle || 0,
          brake: packet.data.brake || 0,
          clutch: packet.data.clutch || 0,
          steering: packet.data.steering || 0,
          rpm: packet.data.rpm || 0,
          gear: packet.data.gear || 0,
          fuel: packet.data.fuel || 0,
          lapTime: packet.data.lapTime || 0,
          lastUpdated: Date.now()
        };
        
        // Broadcast raw UDP telemetry to WebSocket clients
        broadcast('udp_telemetry', packet.data);
      }
    });
    console.log(`[lmu] 📡 UDP receiver listening on ${udpHost}:${udpPort}`);
  }
  
  console.log(`[lmu] Polling REST from ${toolsUrl}`);
  startRestPoller(toolsUrl);
  
  /**
   * Assess telemetry data quality for AI training suitability
   * @param {Object} summary - Telemetry summary
   * @returns {string} Quality rating
   */
  function assessTelemetryQuality(summary) {
    let score = 100;
    
    // Deduct points for missing critical fields
    if (!summary.Speed) score -= 20;
    if (!summary.Throttle && !summary.Brake) score -= 15; // No inputs
    if (!summary.RPM) score -= 10;
    if (!summary.Gear) score -= 10;
    
    // Quality tiers
    if (score >= 90) return 'excellent';
    if (score >= 70) return 'good';
    if (score >= 50) return 'fair';
    if (score >= 30) return 'poor';
    return 'corrupted';
  }

  function startRestPoller(baseUrl) {
    // 30 Hz = 33ms interval (3,600 points per 2-minute lap)
    // 60 Hz = 16ms interval (7,200 points per 2-minute lap)
    // Default: 33ms for stable 30 Hz high-fidelity telemetry
    const pollInterval = Number(process.env.LMU_POLL_MS || 33); // Changed from 500ms (2 Hz) to 33ms (30 Hz) for AI coaching
    
    const fetchSession = async () => {
      try {
        const resp = await axios.get(`${baseUrl}${DEFAULT_SESSION_PATH}`, { timeout: 2000 });
        sessionCache = resp.data;
        status.session = sessionCache;
        
        // Session data now visible in UI via SessionStatusBadge - no console spam needed
        
        broadcast('sessionInfo', sessionCache);
        
        // Check if session is inactive (in menu, no track loaded)
        // Track detection from session info (check multiple possible field names)
        const rawTrackName = sessionCache?.trackName || sessionCache?.TrackName || sessionCache?.track;
        
        // Debug: log actual field if track is unknown
        if (!rawTrackName && sessionCache) {
          console.warn('[lmu] ⚠️ Track name not found in sessionCache. Available fields:', Object.keys(sessionCache));
        }
        
        // If no track name and we have an active session, end it
        if (!rawTrackName && sessionStarted) {
          console.log(`[lmu] 🛑 Session ended (returned to menu)`);
          console.log(`[lmu] 📝 Flushing session data: ${currentSessionId}`);
          
          // AxisLog: Auto-export telemetry to AxisLog/LMU/
          if (AXIS_LOG_AUTO_EXPORT && sessionTelemetryBuffer.length > 0) {
            try {
              console.log(`[AxisLog] 🏁 Session ended - exporting ${sessionTelemetryBuffer.length} frames...`);
              
              // Build DDRE export data
              const exportData = {
                version: '1.0',
                metadata: {
                  sessionId: currentSessionId || `lmu_${Date.now()}`,
                  sim: 'lmu',
                  track: sessionMetadata?.track || lastTrackName || 'Unknown Track',
                  car: sessionMetadata?.car || 'Unknown Car',
                  driver: sessionMetadata?.driver || 'Player',
                  sessionType: sessionMetadata?.sessionType || 'Practice',
                  startTime: new Date(sessionStartTime || Date.now()).toISOString(),
                  endTime: new Date().toISOString(),
                  totalLaps: 0, // TODO: extract from frames
                  duration: (Date.now() - (sessionStartTime || Date.now())) / 1000,
                  ddreVersion: '0.3.0',
                  exportedAt: new Date().toISOString(),
                },
                channels: [
                  { name: 'Speed', unit: 'km/h', sampleRate: 60 },
                  { name: 'Throttle', unit: '%', sampleRate: 60 },
                  { name: 'Brake', unit: '%', sampleRate: 60 },
                  { name: 'Steering', unit: 'deg', sampleRate: 60 },
                  { name: 'RPM', unit: 'rpm', sampleRate: 60 },
                  { name: 'Gear', unit: '', sampleRate: 60 },
                  { name: 'GForceLat', unit: 'g', sampleRate: 60 },
                  { name: 'GForceLong', unit: 'g', sampleRate: 60 },
                ],
                laps: [],
                frames: sessionTelemetryBuffer,
              };
              
              // Save to AxisLog/LMU/
              const exportPath = axisLogPath.saveExport(
                'lmu',
                exportData.metadata.track,
                exportData.metadata.sessionType,
                JSON.stringify(exportData, null, 2),
                'ddre'
              );
              
              console.log(`[AxisLog] ✅ Exported: ${exportPath}`);
              console.log(`[AxisLog]    Frames: ${sessionTelemetryBuffer.length}`);
              console.log(`[AxisLog]    Size: ${(JSON.stringify(exportData).length / 1024 / 1024).toFixed(2)} MB`);
              
              // Broadcast export notification to WebSocket clients
              broadcast('axisLogExport', {
                path: exportPath,
                track: exportData.metadata.track,
                sessionType: exportData.metadata.sessionType,
                frameCount: sessionTelemetryBuffer.length,
              });
            } catch (exportError) {
              console.error('[AxisLog] ❌ Export failed:', exportError?.message || exportError);
            }
            
            // Clear buffer for next session
            sessionTelemetryBuffer = [];
            sessionStartTime = null;
            sessionMetadata = null;
          }
          
          // End session in database
          const endTime = Date.now();
          if (db) {
            dbRun(`UPDATE lmu_sessions SET end_time = ? WHERE session_id = ?`, [endTime, currentSessionId]);
          }
          if (mongoEnabled && mongoDB) {
            mongoDB.collection('lmu_sessions').updateOne(
              { session_id: currentSessionId },
              { $set: { end_time: new Date(endTime) } }
            ).catch(err => console.warn('[MongoDB] Failed to end session:', err.message));
          }
          
          // Stop lap capture and flush data
          lapCapture.stopSession();
          
          // Stop incident logging and flush evidence
          incidentLogger.stopSession();
          
          // Reset session state
          sessionStarted = false;
          currentSessionId = null;
          lastTrackName = null;
          detectedVehicles.clear();
          
          console.log(`[lmu] ✅ Session flushed, waiting for next track load...`);
          return; // Exit early, don't process track change logic
        }
        
        // Only proceed with track detection if we have a valid session
        if (!rawTrackName) {
          return; // No track loaded, wait for next poll
        }
        
        // Detect session/track change (reuse rawTrackName from above)
        const trackInfo = trackResolver.resolve(rawTrackName);
        const trackName = trackInfo?.displayName || rawTrackName;
        
        // Check if track has changed (new session)
        if (sessionStarted && lastTrackName && lastTrackName !== trackName) {
          console.log(`[lmu] 🔄 Track change detected: ${lastTrackName} → ${trackName}`);
          console.log(`[lmu] 📝 Ending previous session: ${currentSessionId}`);
          
          // AxisLog: Auto-export on track change (save previous session)
          if (AXIS_LOG_AUTO_EXPORT && sessionTelemetryBuffer.length > 0) {
            try {
              console.log(`[AxisLog] 🔄 Track change - exporting ${sessionTelemetryBuffer.length} frames from ${lastTrackName}...`);
              
              const exportData = {
                version: '1.0',
                metadata: {
                  sessionId: currentSessionId || `lmu_${Date.now()}`,
                  sim: 'lmu',
                  track: sessionMetadata?.track || lastTrackName || 'Unknown Track',
                  car: sessionMetadata?.car || 'Unknown Car',
                  driver: sessionMetadata?.driver || 'Player',
                  sessionType: sessionMetadata?.sessionType || 'Practice',
                  startTime: new Date(sessionStartTime || Date.now()).toISOString(),
                  endTime: new Date().toISOString(),
                  totalLaps: 0,
                  duration: (Date.now() - (sessionStartTime || Date.now())) / 1000,
                  ddreVersion: '0.3.0',
                  exportedAt: new Date().toISOString(),
                },
                channels: [
                  { name: 'Speed', unit: 'km/h', sampleRate: 60 },
                  { name: 'Throttle', unit: '%', sampleRate: 60 },
                  { name: 'Brake', unit: '%', sampleRate: 60 },
                  { name: 'Steering', unit: 'deg', sampleRate: 60 },
                  { name: 'RPM', unit: 'rpm', sampleRate: 60 },
                  { name: 'Gear', unit: '', sampleRate: 60 },
                  { name: 'GForceLat', unit: 'g', sampleRate: 60 },
                  { name: 'GForceLong', unit: 'g', sampleRate: 60 },
                ],
                laps: [],
                frames: sessionTelemetryBuffer,
              };
              
              const exportPath = axisLogPath.saveExport(
                'lmu',
                exportData.metadata.track,
                exportData.metadata.sessionType,
                JSON.stringify(exportData, null, 2),
                'ddre'
              );
              
              console.log(`[AxisLog] ✅ Exported: ${exportPath}`);
              broadcast('axisLogExport', {
                path: exportPath,
                track: exportData.metadata.track,
                sessionType: exportData.metadata.sessionType,
                frameCount: sessionTelemetryBuffer.length,
              });
            } catch (exportError) {
              console.error('[AxisLog] ❌ Export failed:', exportError?.message || exportError);
            }
            
            // Clear buffer (will be re-initialized for new track)
            sessionTelemetryBuffer = [];
            sessionStartTime = null;
            sessionMetadata = null;
          }
          
          // End previous session
          const endTime = Date.now();
          if (db) {
            dbRun(`UPDATE lmu_sessions SET end_time = ? WHERE session_id = ?`, [endTime, currentSessionId]);
          }
          if (mongoEnabled && mongoDB) {
            mongoDB.collection('lmu_sessions').updateOne(
              { session_id: currentSessionId },
              { $set: { end_time: new Date(endTime) } }
            ).catch(err => console.warn('[MongoDB] Failed to end session:', err.message));
          }
          
          // Stop lap capture for old session
          lapCapture.stopSession();
          
          // Stop incident logging for old session
          incidentLogger.stopSession();
          
          // Reset session flags to allow new session creation
          sessionStarted = false;
          currentSessionId = null;
          detectedVehicles.clear(); // Clear vehicle cache for new session
        }
        
        // Start database session if not already started
        if (!sessionStarted && sessionCache && (db || mongoEnabled)) {
          const sessionType = sessionCache.session || sessionCache.SessionType || sessionCache.sessionType || 'Unknown';
          currentSessionId = `${trackName}-${Date.now()}`;
          
          // console.log(`[Track Resolver] ${rawTrackName} → ${trackName}${trackInfo ? ` (${trackInfo.country})` : ''}`); // Disabled spam
          
          // SQL.js session insert (only if SQL.js is enabled)
          let success = false;
          if (db) {
            success = dbRun(`
              INSERT INTO lmu_sessions (session_id, track_name, session_type, driver_name, car_class, start_time)
              VALUES (?, ?, ?, ?, ?, ?)
            `, [currentSessionId, trackName, sessionType, 'Player', 'Unknown', Date.now()]);
          }
          
          // MongoDB session insert (MongoDB-only or dual-write)
          if (mongoEnabled) {
            mongoDB.collection('lmu_sessions')
              .insertOne({
                session_id: currentSessionId,
                track_name: trackName,
                raw_track_name: rawTrackName,
                track_info: trackInfo || {},
                session_type: sessionType,
                driver_name: 'Player',
                car_class: 'Unknown',
                start_time: new Date(),
                session_info: sessionCache // Store full session object
              })
              .then(() => {
                sessionStarted = true;
                lastTrackName = trackName; // Store track name for change detection
                console.log(`[lmu] 📝 MongoDB session started: ${currentSessionId}`);
                
                // AxisLog: Initialize buffer for new session
                sessionTelemetryBuffer = [];
                sessionStartTime = Date.now();
                sessionMetadata = {
                  sim: 'lmu',
                  track: trackName,
                  sessionType: sessionType,
                  car: null, // Set when player car is detected
                  driver: 'Player',
                };
                console.log(`[AxisLog] 📼 Recording started for: ${trackName}`);
                
                // Start lap capture
                lapCapture.startSession({
                  sessionId: currentSessionId,
                  trackName: trackName,
                  carName: 'Unknown', // Will be updated from telemetry
                  carClass: 'Unknown',
                  driverName: 'Player',
                  trackLength: sessionCache.trackLength || 5000
                });
                
                // Start incident logging (multiplayer accountability)
                incidentLogger.startSession({
                  sessionId: currentSessionId,
                  trackName: trackName,
                  sessionType: sessionCache.session || 'PRACTICE'
                });
              })
              .catch(err => {
                console.warn('[MongoDB] ⚠️ Session insert failed:', err.message);
              });
          } else if (success) {
            sessionStarted = true;
            lastTrackName = trackName; // Store track name for change detection
            console.log(`[lmu] 📝 Database session started: ${currentSessionId}`);
            
            // AxisLog: Initialize buffer for new session (SQL.js path)
            sessionTelemetryBuffer = [];
            sessionStartTime = Date.now();
            sessionMetadata = {
              sim: 'lmu',
              track: trackName,
              sessionType: sessionType,
              car: null,
              driver: 'Player',
            };
            console.log(`[AxisLog] 📼 Recording started for: ${trackName}`);
            
            // Start lap capture
            lapCapture.startSession({
              sessionId: currentSessionId,
              trackName: trackName,
              carName: 'Unknown',
              carClass: 'Unknown',
              driverName: 'Player',
              trackLength: sessionCache.trackLength || 5000
            });
            
            // Start incident logging (multiplayer accountability)
            incidentLogger.startSession({
              sessionId: currentSessionId,
              trackName: trackName,
              sessionType: sessionCache.session || 'PRACTICE'
            });
          }
        }
      } catch (e) {
        console.error('[lmu] Session fetch failed:', e.message);
      }
    };

    const pollTelemetry = async () => {
      try {
        const resp = await axios.get(`${baseUrl}${DEFAULT_TELEM_PATH}`, { timeout: 2000 });
        const rawData = resp.data;
        
        // Update latest standings for live track map
        if (Array.isArray(rawData)) {
          latestStandings = rawData;
        }
        
        // Identify player car using robust validation (FIXED: replaces simple player flag)
        const sessionInfo = sessionCache || {};
        const steamId = sessionInfo.steam_id || null; // From Steam authentication if available
        const playerCar = identityValidator.identify(rawData, sessionInfo, steamId);
        
        // Validate player identity consistency
        if (playerCar && !identityValidator.validate(playerCar)) {
          console.warn('[lmu] ⚠️ Player identity validation failed - re-identifying');
        }
        
        // Log identity status for debugging (only when it changes)
        const identityStatus = identityValidator.getStatus();
        if (identityStatus.method !== 'unidentified' && Math.random() < 0.01) { // 1% sample rate
          // console.log(`[DriverIdentity] Method: ${identityStatus.method}, Confidence: ${identityStatus.confidence}%, Car: ${identityStatus.driverName || 'Unknown'}`); // Disabled spam
        }
        
        if (playerCar) {
          // Calculate speed from velocity vector (m/s to km/h)
          const speedMs = playerCar.carVelocity?.velocity || 0;
          const speedKph = speedMs * 3.6;
          
          // Resolve car name and class from registry
          const resolvedCar = resolveLMUCar(playerCar.vehicleName);
          const carName = resolvedCar?.car_name || playerCar.vehicleName || 'Unknown Car';
          const carClass = resolvedCar?.car_class || playerCar.carClass || 'GT3';
          
          // Update lap capture session info with resolved car data (once per session)
          if (lapCapture.sessionInfo && lapCapture.sessionInfo.carName === 'Unknown') {
            lapCapture.sessionInfo.carName = carName;
            lapCapture.sessionInfo.carClass = carClass;
          }
          
          // Extract telemetry summary in format UI expects
          const summary = {
            Speed: speedKph,
            RPM: 0, // Not available in standings endpoint
            Gear: 0, // Not available in standings endpoint
            Throttle: 0, // Not available in standings endpoint
            Brake: 0, // Not available in standings endpoint
            Lap: playerCar.lapsCompleted || 0,
            LapDistPct: (playerCar.lapDistance || 0) / (sessionCache?.trackLength || 7004) * 100, // Estimate
            LapLastLapTime: playerCar.lastLapTime || null,
            LapBestLapTime: playerCar.bestLapTime || null,
            Position: playerCar.position || 0,
            DriverName: playerCar.driverName || 'Unknown',
            CarModel: carName, // Use resolved car name
            CarClass: carClass, // Use resolved class
            
            // Sector timing
            Sector: playerCar.sector || null,
            Sector1Time: playerCar.currentSectorTime1 >= 0 ? playerCar.currentSectorTime1 : null,
            Sector2Time: playerCar.currentSectorTime2 >= 0 ? playerCar.currentSectorTime2 : null,
            LastSector1Time: playerCar.lastSectorTime1 || null,
            LastSector2Time: playerCar.lastSectorTime2 || null,
            BestSector1Time: playerCar.bestSectorTime1 || null,
            BestSector2Time: playerCar.bestSectorTime2 || null,
            
            // Pit state
            InPits: playerCar.pitting || playerCar.inGarageStall || false,
            PitState: playerCar.pitState || 'NONE',
            OnPitRoad: playerCar.pitting || false,
            
            // Fuel
            FuelFraction: playerCar.fuelFraction || null,
            
            // Track position
            PathLateral: playerCar.pathLateral || null,
            TrackEdge: playerCar.trackEdge || null,
            
            // Session context (for UI auto-population)
            Track: sessionCache?.TrackName || sessionCache?.trackName || 'Unknown Track',
            
            // Flags
            Flag: playerCar.flag || 'GREEN',
            UnderYellow: playerCar.underYellow || false,
            
            // Other
            Penalties: playerCar.penalties || 0,
            Pitstops: playerCar.pitstops || 0,
            DRSActive: playerCar.drsActive || false,
          };
          
          // Enrich with UDP player inputs if available (hybrid mode)
          if (playerInputs && playerInputs.lastUpdated) {
            const age = Date.now() - playerInputs.lastUpdated;
            if (age < 2000) { // Use UDP data if less than 2 seconds old
              summary.RPM = playerInputs.rpm;
              summary.Gear = playerInputs.gear;
              summary.Throttle = playerInputs.throttle;
              summary.Brake = playerInputs.brake;
              summary.Clutch = playerInputs.clutch;
              summary.Steering = playerInputs.steering;
              summary.FuelFraction = playerInputs.fuel;
              summary.LapLastLapTime = playerInputs.lapTime || summary.LapLastLapTime;
              summary._udpEnriched = true;
            }
          }
          
          const frame = { summary, ts: Date.now(), raw: rawData };
          packetsReceived += 1;
          try {
            lastPacketSize = JSON.stringify(summary).length;
          } catch {
            lastPacketSize = null;
          }
          status = {
            source: 'lmutools-rest',
            connected: true,
            lastTs: Date.now(),
            session: sessionCache,
            packetsReceived,
            adapterVersion,
            lastPacketSize,
          };
          broadcast('telemetry', frame);
          
          // AxisLog: Buffer telemetry frames for auto-export
          if (AXIS_LOG_AUTO_EXPORT && sessionStarted && sessionTelemetryBuffer.length < MAX_BUFFER_FRAMES) {
            const axisFrame = {
              index: sessionTelemetryBuffer.length,
              timestamp: Date.now() - (sessionStartTime || Date.now()),
              lap: summary.Lap || 0,
              distance: summary.LapDistPct || 0,
              channels: {
                Speed: summary.Speed || 0,
                Throttle: (summary.Throttle || 0) * 100,
                Brake: (summary.Brake || 0) * 100,
                Steering: summary.Steering || 0,
                RPM: summary.RPM || 0,
                Gear: summary.Gear || 0,
                GForceLat: playerCar?.carVelocity?.x || 0,
                GForceLong: playerCar?.carVelocity?.z || 0,
              }
            };
            sessionTelemetryBuffer.push(axisFrame);
            
            // Update car metadata if we have it
            if (!sessionMetadata.car && playerCar?.carName) {
              sessionMetadata.car = playerCar.carName;
            }
          }
          
          // Persist enriched telemetry to MongoDB for playback
          if (mongoEnabled && currentSessionId) {
            const telemetryDoc = {
              session_id: currentSessionId,
              timestamp: new Date(),
              driver_name: summary.DriverName,
              car_number: playerCar.carNumber || null,
              position: summary.Position,
              lap_number: summary.Lap,
              lap_distance_pct: summary.LapDistPct,
              
              // Core vehicle telemetry
              speed: summary.Speed,
              rpm: summary.RPM || null,
              gear: summary.Gear || null,
              
              // Driver inputs (from UDP enrichment)
              throttle: summary.Throttle || null,
              brake: summary.Brake || null,
              clutch: summary.Clutch || null,
              steering: summary.Steering || null,
              
              // Position data (for corner analysis & racing line)
              car_position: playerCar.carPosition || null, // {x, y, z}
              car_velocity: playerCar.carVelocity || null, // {x, y, z}
              car_orientation: playerCar.carOrientation || null, // {pitch, yaw, roll}
              
              // Additional coaching data
              fuel_fraction: summary.FuelFraction,
              sector: summary.Sector,
              in_pits: summary.InPits,
              flag: summary.Flag,
              
              // Tyre data (if available from UDP or REST)
              tyre_temps: {
                fl: playerCar.tyreTempFL || null,
                fr: playerCar.tyreTempFR || null,
                rl: playerCar.tyreTempRL || null,
                rr: playerCar.tyreTempRR || null
              },
              tyre_wear: {
                fl: playerCar.tyreWearFL || null,
                fr: playerCar.tyreWearFR || null,
                rl: playerCar.tyreWearRL || null,
                rr: playerCar.tyreWearRR || null
              },
              tyre_pressures: {
                fl: playerCar.tyrePressureFL || null,
                fr: playerCar.tyrePressureFR || null,
                rl: playerCar.tyrePressureRL || null,
                rr: playerCar.tyrePressureRR || null
              },
              
              // Suspension data (for setup advisor)
              suspension_travel: {
                fl: playerCar.suspensionTravelFL || null,
                fr: playerCar.suspensionTravelFR || null,
                rl: playerCar.suspensionTravelRL || null,
                rr: playerCar.suspensionTravelRR || null
              },
              
              // Aerodynamics (for setup correlation)
              downforce: playerCar.downforce || null,
              drag: playerCar.drag || null,
              
              // Data quality metadata
              udp_enriched: summary._udpEnriched || false,
              data_quality: assessTelemetryQuality(summary)
            };
            
            // Non-blocking insert (fire and forget for performance)
            mongoDB.collection('lmu_telemetry')
              .insertOne(telemetryDoc)
              .catch(err => {
                // Suppress spam, only log occasionally
                if (Math.random() < 0.01) {
                  console.warn('[lmu] ⚠️ Telemetry insert failed:', err.message);
                }
              });
          }
          
          // Record track positions if recording is active
          if (trackRecorder.isRecording && playerCar.carPosition) {
            trackRecorder.recordSample({
              x: playerCar.carPosition.x,
              y: playerCar.carPosition.y,
              z: playerCar.carPosition.z,
              lapDistance: playerCar.lapDistance || 0,
              velocity: speedMs
            });
          }

          // Geometry generator now feeds from ALL cars (see loop below)

          
          // Auto-create session if telemetry arrives before session info
          if (!currentSessionId && (db || mongoEnabled) && !sessionStarted) {
            currentSessionId = `auto-session-${Date.now()}`;
            
            // SQL.js session insert (only if enabled)
            let success = false;
            if (db) {
              success = dbRun(`
                INSERT INTO lmu_sessions (session_id, track_name, session_type, driver_name, car_class, start_time)
                VALUES (?, ?, ?, ?, ?, ?)
              `, [currentSessionId, 'Unknown', 'Unknown', summary.DriverName || 'Player', summary.CarClass || 'Unknown', Date.now()]);
            }
            
            // MongoDB session insert (MongoDB-only or dual-write)
            if (mongoEnabled) {
              mongoDB.collection('lmu_sessions')
                .insertOne({
                  session_id: currentSessionId,
                  track_name: 'Unknown',
                  session_type: 'Unknown',
                  driver_name: summary.DriverName || 'Player',
                  car_class: summary.CarClass || 'Unknown',
                  start_time: new Date(),
                  auto_created: true
                })
                .then(() => {
                  sessionStarted = true;
                  console.log(`[lmu] 📝 Auto-created MongoDB session (no session info yet): ${currentSessionId}`);
                })
                .catch(err => {
                  console.warn('[MongoDB] ⚠️ Auto-session insert failed:', err.message);
                });
            } else if (success) {
              sessionStarted = true;
              console.log(`[lmu] 📝 Auto-created database session (no session info yet): ${currentSessionId}`);
            }
          }
          
          // Log telemetry for ALL cars in the session (AI learns from entire field)
          if (currentSessionId && Array.isArray(rawData) && (db || mongoEnabled)) {
            const timestamp = Date.now();
            const mongoDocuments = []; // Batch for MongoDB insert
            
            rawData.forEach(car => {
              const isPlayer = car.player === true || car.focus === true;
              const carSpeed = (car.carVelocity?.velocity || 0) * 3.6; // m/h to km/h
              const speedMs = carSpeed / 3.6; // km/h to m/s for lap capture
              
              // Resolve car info for this driver
              const resolvedCar = resolveLMUCar(car.vehicleName);
              const vehicleName = car.vehicleName || 'Unknown Vehicle';
              const carName = resolvedCar?.car_name || vehicleName;
              const carClass = resolvedCar?.car_class || car.carClass || 'Unknown';
              
              // Log vehicle detection only once per unique vehicle (avoid spam)
              if (isPlayer && vehicleName && !detectedVehicles.has(vehicleName)) {
                detectedVehicles.add(vehicleName);
                console.log(`[Vehicle Detection] New car detected: "${vehicleName}" → "${carName}" | Class: ${carClass}`);
              }
              
              // Process lap capture for this driver (all cars, not just player)
              if (currentSessionId && car.carPosition) {
                lapCapture.processSample({
                  lapDistance: car.lapDistance || 0,
                  lapsCompleted: car.lapsCompleted || 0,
                  speed: speedMs,
                  carPosition: car.carPosition,
                  carVelocity: car.carVelocity || { x: 0, y: 0, z: 0 },
                  sector: car.sector || 0,
                  fuel: car.fuel || 0,
                  penalties: car.penalties || 0,
                  flag: car.flag || 'GREEN'
                }, {
                  driverId: car.driverName || `driver-${car.position}`,
                  driverName: car.driverName || 'Unknown',
                  carName: carName,
                  carClass: carClass,
                  carNumber: car.carNumber || null,
                  position: car.position || 0,
                  isPlayer: isPlayer
                });
                
                // Register driver and log inputs for incident tracking (multiplayer accountability)
                incidentLogger.registerDriver({
                  driverId: car.driverName || `driver-${car.position}`,
                  driverName: car.driverName || 'Unknown',
                  carClass: carClass,
                  carModel: carName,
                  carNumber: car.carNumber || null,
                  teamName: car.teamName || null,
                  isPlayer: isPlayer,
                  steamId: car.steamId || null
                });
                
                // Log raw inputs for this driver
                incidentLogger.logInput({
                  driverId: car.driverName || `driver-${car.position}`,
                  driverName: car.driverName || 'Unknown',
                  carClass: carClass,
                  carModel: carName,
                  carNumber: car.carNumber || null,
                  lap: car.lapsCompleted || 0,
                  lapDistance: car.lapDistance || 0,
                  timestamp: timestamp,
                  
                  // Raw inputs (from UDP/SHM if available, else 0)
                  throttle: car.throttle || 0,
                  brake: car.brake || 0,
                  steering: car.steering || 0,
                  clutch: car.clutch || 0,
                  
                  // Vehicle state
                  rpm: car.rpm || 0,
                  gear: car.gear || 0,
                  speedKmh: carSpeed,
                  
                  // Position & velocity
                  position: car.carPosition,
                  velocity: car.carVelocity || { x: 0, y: 0, z: 0 },
                  orientation: car.carOrientation || { pitch: 0, yaw: 0, roll: 0 },
                  
                  isPlayer: isPlayer
                });
              }
              
              // Feed ALL cars to geometry generator (much faster track mapping)
              const currentTrackName = sessionCache?.TrackName || sessionCache?.trackName || sessionCache?.session_info?.trackName;
              
              // DEBUG: Log ALWAYS for first car to diagnose
              if (!globalThis._geoFirstCarLogged) {
                console.log(`[TrackGeometry DEBUG] === FIRST CAR CHECK ===`);
                console.log(`[TrackGeometry DEBUG] sessionCache exists:`, !!sessionCache);
                console.log(`[TrackGeometry DEBUG] sessionCache keys:`, sessionCache ? Object.keys(sessionCache) : 'null');
                console.log(`[TrackGeometry DEBUG] currentTrackName: "${currentTrackName}"`);
                console.log(`[TrackGeometry DEBUG] car.carPosition:`, !!car.carPosition);
                console.log(`[TrackGeometry DEBUG] Condition result:`, !!(car.carPosition && currentTrackName));
                globalThis._geoFirstCarLogged = true;
              }
              
              if (car.carPosition && currentTrackName) {
                // Use raw track name directly (geometry generator handles normalization)
                const trackName = currentTrackName;
                
                // Initialize geometry generation session if not started
                const status = geometryGenerator.getStatus(trackName);
                
                // DEBUG: Log first time we check status
                if (!globalThis._geoDebugLogged) {
                  console.log(`[TrackGeometry DEBUG] First check - trackName: "${trackName}", status: "${status.status}"`);
                  globalThis._geoDebugLogged = true;
                }
                
                if (status.status === 'not-started') {
                  geometryGenerator.startSession(trackName);
                  console.log(`[TrackGeometry] 🎯 Starting auto-generation for ${trackName} (ALL CARS)`);
                }

                // Create unique car identifier (driverName + class for multi-class racing)
                const carId = `${car.driverName || 'Unknown'}_${carClass || 'Unknown'}`;

                // DEBUG: Log every 100 addSample attempts to track activity
                if (!globalThis._addSampleAttempts) globalThis._addSampleAttempts = 0;
                globalThis._addSampleAttempts++;
                if (globalThis._addSampleAttempts % 100 === 0) {
                  // console.log(`[TrackGeometry DEBUG] addSample call #${globalThis._addSampleAttempts} - status: "${status.status}", carId: ${carId}, lapsCompleted: ${car.lapsCompleted || 0}`); // Disabled spam
                }

                // Add telemetry sample from ANY car on track
                if (status.status === 'collecting') {
                  geometryGenerator.addSample(trackName, {
                    carPosition: car.carPosition,
                    carVelocity: car.carVelocity || { velocity: speedMs, x: 0, y: 0, z: 0 },
                    lapDistance: car.lapDistance || 0,
                    lapsCompleted: car.lapsCompleted || 0, // Use lap number for reliable detection
                    steering: car.steering || 0,
                    throttle: car.throttle || 0,
                    brake: car.brake || 0,
                    gear: car.gear || 1,
                    pitState: car.pitState || 'None'
                  }, carId); // Pass carId to track per-car laps
                }
              }
              
              // SQL.js insert (legacy compatibility)
              dbRun(`
                INSERT INTO lmu_telemetry (session_id, timestamp, lap_number, driver_name, is_player, speed, position, fuel_fraction, data_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              `, [
                currentSessionId,
                timestamp,
                car.lapsCompleted || 0,
                car.driverName || 'Unknown',
                isPlayer ? 1 : 0,
                carSpeed,
                car.position || 0,
                car.fuelFraction || 0,
                JSON.stringify({
                  driverName: car.driverName,
                  position: car.position,
                  lapsCompleted: car.lapsCompleted,
                  lastLapTime: car.lastLapTime,
                  bestLapTime: car.bestLapTime,
                  vehicleName: vehicleName,
                  carName: carName,
                  carClass: carClass,
                  speed: carSpeed,
                  isPlayer
                })
              ]);
              
              // MongoDB document (scalable analytics)
              if (mongoEnabled) {
                mongoDocuments.push({
                  session_id: currentSessionId,
                  timestamp: new Date(timestamp),
                  lap_number: car.lapsCompleted || 0,
                  driver_name: car.driverName || 'Unknown',
                  is_player: isPlayer,
                  speed: carSpeed,
                  position: car.position || 0,
                  fuel_fraction: car.fuelFraction || 0,
                  vehicle_name: vehicleName,          // Raw vehicle name from LMU
                  car_name: carName,                  // Resolved display name
                  car_class: carClass,                // Resolved class (Hypercar, LMP2, LMGT3, etc.)
                  // Expanded telemetry fields for advanced analytics
                  last_lap_time: car.lastLapTime || null,
                  best_lap_time: car.bestLapTime || null,
                  current_sector_time_1: car.currentSectorTime1 >= 0 ? car.currentSectorTime1 : null,
                  current_sector_time_2: car.currentSectorTime2 >= 0 ? car.currentSectorTime2 : null,
                  tire_wear_fl: car.tireWear?.fl || null,
                  tire_wear_fr: car.tireWear?.fr || null,
                  tire_wear_rl: car.tireWear?.rl || null,
                  tire_wear_rr: car.tireWear?.rr || null,
                  pitting: car.pitting || false,
                  in_garage: car.inGarageStall || false,
                  flag: car.flag || 'GREEN',
                  penalties: car.penalties || 0,
                  pitstops: car.pitstops || 0,
                  // Store full object for future-proofing
                  raw_data: car
                });
              }
            });
            
            // MongoDB batch insert (non-blocking, fire-and-forget)
            if (mongoEnabled && mongoDocuments.length > 0) {
              mongoDB.collection('lmu_telemetry')
                .insertMany(mongoDocuments, { ordered: false })
                .catch(err => {
                  console.warn('[MongoDB] ⚠️ Telemetry insert failed:', err.message);
                  // Don't crash - SQL.js is still working
                });
            }
          }
        } else {
          status = {
            source: 'lmutools-rest',
            connected: false,
            lastTs: null,
            session: null,
            packetsReceived,
            adapterVersion,
            lastPacketSize,
          };
        }
      } catch {
        status = {
          source: 'lmutools-rest',
          connected: false,
          lastTs: null,
          session: null,
          packetsReceived,
          adapterVersion,
          lastPacketSize,
        };
      }
    };

    fetchSession();
    setInterval(fetchSession, 10000);
    setInterval(pollTelemetry, pollInterval);
  }

  // =====================================
  // API ENDPOINTS FOR POST-RACE ANALYSIS
  // =====================================

  // Get recent sessions
  app.get('/api/telemetry/sessions/recent', (req, res) => {
    if (!db) {
      return res.status(503).json({ error: 'Database not available' });
    }

    try {
      const limit = parseInt(req.query.limit) || 10;
      const query = `
        SELECT session_id, track_name, session_type, start_time, total_laps, best_lap_time
        FROM lmu_sessions
        ORDER BY start_time DESC
        LIMIT ?
      `;
      const sessions = dbAll(query, [limit]);
      res.json(sessions);
    } catch (err) {
      console.error('[lmu] Failed to fetch sessions:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Compare player vs fastest in class (for DriverComparisonWidget)
  app.get('/api/comparison/class', (req, res) => {
    if (!db) {
      return res.status(503).json({ error: 'Database not available' });
    }

    try {
      // Check cache first
      const currentLap = getCurrentLap();
      const cached = getCachedResult('/api/comparison/class', currentLap);
      if (cached) {
        return res.json(cached);
      }

      // Get latest player telemetry
      const player = dbGet(`
        SELECT * FROM lmu_telemetry
        WHERE is_player = 1
        ORDER BY timestamp DESC
        LIMIT 1
      `);

      if (!player) {
        return res.status(404).json({ error: 'Player car not found' });
      }

      // Get fastest car in same class (best lap time)
      const fastest = dbGet(`
        SELECT * FROM lmu_telemetry
        WHERE car_class = ? AND is_player = 0
        ORDER BY lap_time ASC
        LIMIT 1
      `, [player.car_class]);

      const result = { player, fastest };
      
      // Cache result for this lap
      setCachedResult('/api/comparison/class', currentLap, result);
      
      res.json(result);
    } catch (err) {
      console.error('[lmu] Comparison API error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get live battle radar data (for LiveBattleRadarWidget)
  app.get('/api/battles/live', (req, res) => {
    if (!db) {
      return res.status(503).json({ error: 'Database not available' });
    }

    try {
      // Check cache first
      const currentLap = getCurrentLap();
      const cached = getCachedResult('/api/battles/live', currentLap);
      if (cached) {
        return res.json(cached);
      }

      // Get latest player telemetry
      const player = dbGet(`
        SELECT * FROM lmu_telemetry
        WHERE is_player = 1
        ORDER BY timestamp DESC
        LIMIT 1
      `);

      if (!player) {
        return res.status(404).json({ error: 'Player car not found' });
      }

      // Get all cars in player's class from recent telemetry (last 5 seconds)
      const recentThreshold = Date.now() - 5000;
      const allCars = dbAll(`
        SELECT 
          driver_name,
          position,
          lap_time,
          gap_to_leader,
          pit_status,
          timestamp
        FROM lmu_telemetry
        WHERE car_class = ? 
          AND timestamp > ?
          AND is_player = 0
        ORDER BY timestamp DESC
      `, [player.car_class, recentThreshold]);

      // Get historical positions (10s ago) for position delta calculation
      const historyThreshold = Date.now() - 10000;
      const historicalPositions = {};
      const historyRows = dbAll(`
        SELECT driver_name, position, timestamp
        FROM lmu_telemetry
        WHERE car_class = ? AND timestamp BETWEEN ? AND ?
        ORDER BY timestamp ASC
      `, [player.car_class, historyThreshold, recentThreshold]);

      historyRows.forEach(row => {
        if (!historicalPositions[row.driver_name]) {
          historicalPositions[row.driver_name] = row.position;
        }
      });

      // Calculate battle data
      const battles = allCars
        .filter((car, index, self) => 
          // Deduplicate by driver_name (keep most recent)
          index === self.findIndex(c => c.driver_name === car.driver_name)
        )
        .map(car => {
          // Calculate gap to player
          const gapToPlayer = car.gap_to_leader - player.gap_to_leader;
          const absGap = Math.abs(gapToPlayer);
          
          // Calculate position change
          const oldPosition = historicalPositions[car.driver_name];
          const positionDelta = oldPosition ? oldPosition - car.position : 0;
          
          // Determine threat level
          let threatLevel = 'none';
          if (absGap < 1.0) {
            threatLevel = gapToPlayer > 0 ? 'defending' : 'attacking';
          } else if (absGap < 3.0) {
            threatLevel = 'watching';
          }

          // Generate coaching tip based on threat
          let coachingTip = null;
          if (threatLevel === 'defending') {
            coachingTip = 'Defend inside line, late braking zones';
          } else if (threatLevel === 'attacking') {
            coachingTip = 'DRS opportunity, watch for counterattack';
          } else if (positionDelta > 0) {
            coachingTip = `${car.driver_name} gaining ${positionDelta} positions`;
          }

          return {
            driver_name: car.driver_name,
            position: car.position,
            gap: parseFloat(gapToPlayer.toFixed(3)),
            absGap: parseFloat(absGap.toFixed(3)),
            positionDelta,
            pitStatus: car.pit_status || 'on_track',
            threatLevel,
            coachingTip,
            timestamp: car.timestamp
          };
        })
        .sort((a, b) => a.absGap - b.absGap) // Sort by closest first
        .slice(0, 10); // Top 10 closest battles

      const result = {
        playerPosition: player.position,
        playerClass: player.car_class,
        battles,
        timestamp: Date.now()
      };

      // Cache result for this lap
      setCachedResult('/api/battles/live', currentLap, result);

      res.json(result);
    } catch (err) {
      console.error('[lmu] Battle radar API error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get class leaderboards (for ClassLeaderboardWidget)
  app.get('/api/leaderboard/classes', (req, res) => {
    if (!db) {
      return res.status(503).json({ error: 'Database not available' });
    }

    try {
      // Check cache first
      const currentLap = getCurrentLap();
      const cached = getCachedResult('/api/leaderboard/classes', currentLap);
      if (cached) {
        return res.json(cached);
      }

      // Get recent telemetry (last 5 seconds) to find active session
      const recentThreshold = Date.now() - 5000;
      
      // Get top 3 in each class, ordered by position
      const classes = ['Hypercar', 'LMP2', 'LMGT3'];
      const leaderboards = {};

      for (const carClass of classes) {
        // Get unique drivers by position (most recent telemetry per driver)
        const classLeaders = dbAll(`
          SELECT 
            t1.driver_name,
            t1.car_name,
            t1.car_class,
            t1.position,
            t1.lap_time,
            t1.gap_to_leader,
            t1.is_player,
            t1.timestamp
          FROM lmu_telemetry t1
          INNER JOIN (
            SELECT driver_name, MAX(timestamp) as max_timestamp
            FROM lmu_telemetry
            WHERE car_class = ? AND timestamp > ?
            GROUP BY driver_name
          ) t2 ON t1.driver_name = t2.driver_name AND t1.timestamp = t2.max_timestamp
          WHERE t1.car_class = ?
          ORDER BY t1.position ASC
          LIMIT 3
        `, [carClass, recentThreshold, carClass]);

        leaderboards[carClass] = classLeaders.map((driver, idx) => ({
          position: idx + 1,
          driverName: driver.driver_name,
          carModel: driver.car_name,
          lapTime: driver.lap_time,
          gapToLeader: driver.gap_to_leader,
          isPlayer: driver.is_player === 1,
          timestamp: driver.timestamp
        }));
      }

      const result = {
        leaderboards,
        timestamp: Date.now()
      };

      // Cache result for this lap
      setCachedResult('/api/leaderboard/classes', currentLap, result);

      res.json(result);
    } catch (err) {
      console.error('[lmu] Leaderboard API error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get setup effectiveness metrics (for SetupEffectivenessWidget)
  app.get('/api/setup/effectiveness', (req, res) => {
    if (!db) {
      return res.status(503).json({ error: 'Database not available' });
    }

    try {
      // Check cache first
      const currentLap = getCurrentLap();
      const cached = getCachedResult('/api/setup/effectiveness', currentLap);
      if (cached) {
        return res.json(cached);
      }

      // Get latest player telemetry
      const player = dbGet(`
        SELECT * FROM lmu_telemetry
        WHERE is_player = 1
        ORDER BY timestamp DESC
        LIMIT 1
      `);

      if (!player) {
        return res.status(404).json({ error: 'Player car not found' });
      }

      // Get player's stint data (last 20 laps or 5 minutes)
      const stintThreshold = Date.now() - 300000; // 5 minutes
      const playerStint = dbAll(`
        SELECT 
          lap_number,
          lap_time,
          tire_wear_lf, tire_wear_rf, tire_wear_lr, tire_wear_rr,
          tire_temp_lf, tire_temp_rf, tire_temp_lr, tire_temp_rr,
          fuel_remaining,
          timestamp
        FROM lmu_telemetry
        WHERE is_player = 1 AND timestamp > ?
        ORDER BY lap_number ASC
        LIMIT 20
      `, [stintThreshold]);

      // Get field average data for same class
      const fieldData = dbAll(`
        SELECT 
          lap_number,
          lap_time,
          tire_wear_lf, tire_wear_rf, tire_wear_lr, tire_wear_rr,
          fuel_remaining,
          timestamp
        FROM lmu_telemetry
        WHERE car_class = ? AND is_player = 0 AND timestamp > ?
        ORDER BY timestamp DESC
        LIMIT 100
      `, [player.car_class, stintThreshold]);

      // Calculate player metrics
      const playerMetrics = calculateStintMetrics(playerStint);
      const fieldMetrics = calculateFieldAverages(fieldData);

      // Generate setup recommendations
      const recommendations = generateSetupRecommendations(playerMetrics, fieldMetrics);

      const result = {
        player: playerMetrics,
        field: fieldMetrics,
        recommendations,
        timestamp: Date.now()
      };

      // Cache result for this lap
      setCachedResult('/api/setup/effectiveness', currentLap, result);

      res.json(result);
    } catch (err) {
      console.error('[lmu] Setup effectiveness API error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Get cache statistics (for monitoring/debugging)
  app.get('/api/cache/stats', (req, res) => {
    try {
      const stats = getCacheStats();
      const currentLap = getCurrentLap();
      res.json({
        ...stats,
        currentLap,
        hitRate: stats.hits + stats.misses > 0 
          ? ((stats.hits / (stats.hits + stats.misses)) * 100).toFixed(2) + '%'
          : '0%'
      });
    } catch (err) {
      console.error('[lmu] Cache stats API error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // =====================================
  // MONGODB-SPECIFIC ENDPOINTS
  // =====================================

  // Get recent sessions from MongoDB
  app.get('/api/lmu/sessions', async (req, res) => {
    if (!mongoEnabled || !mongoDB) {
      return res.status(503).json({ error: 'MongoDB not available' });
    }

    try {
      const limit = parseInt(req.query.limit) || 10;
      const sessions = await mongoDB.collection('lmu_sessions')
        .find()
        .sort({ start_time: -1 })
        .limit(limit)
        .toArray();
      res.json(sessions);
    } catch (err) {
      console.error('[lmu] Failed to fetch MongoDB sessions:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get laps from MongoDB
  app.get('/api/lmu/laps', async (req, res) => {
    if (!mongoEnabled || !mongoDB) {
      return res.status(503).json({ error: 'MongoDB not available' });
    }

    try {
      const limit = parseInt(req.query.limit) || 20;
      const track = req.query.track;
      const sessionId = req.query.session_id;

      let query = {};
      if (sessionId) query.session_id = sessionId;
      if (track) query.track_name = track;

      const laps = await mongoDB.collection('lmu_laps')
        .find(query)
        .sort({ created_at: -1 })
        .limit(limit)
        .toArray();
      res.json(laps);
    } catch (err) {
      console.error('[lmu] Failed to fetch MongoDB laps:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get current session details
  app.get('/api/lmu/session/current', async (req, res) => {
    if (!mongoEnabled || !mongoDB) {
      return res.json({ session: sessionCache, sessionId: currentSessionId });
    }

    try {
      if (!currentSessionId) {
        return res.json({ error: 'No active session' });
      }

      const session = await mongoDB.collection('lmu_sessions')
        .findOne({ session_id: currentSessionId });
      
      const lapCount = await mongoDB.collection('lmu_laps')
        .countDocuments({ session_id: currentSessionId });

      res.json({ session, lapCount, sessionId: currentSessionId });
    } catch (err) {
      console.error('[lmu] Failed to fetch current session:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET /api/lmu/standings - Real-time standings with car positions
  // Used by LiveTrackMap widget to show all 25 cars on track
  app.get('/api/lmu/standings', (req, res) => {
    try {
      if (!latestStandings || latestStandings.length === 0) {
        return res.json([]);
      }
      
      // Transform standings to match UI expectations
      const formattedStandings = latestStandings.map(car => ({
        driverName: car.driverName || 'Unknown',
        position: car.position || 0,
        carNumber: car.carNumber || '0',
        carClass: car.carClass || 'GT3',
        carPosition: {
          x: car.carPosition?.x || 0,
          y: car.carPosition?.y || 0,
          z: car.carPosition?.z || 0
        },
        carVelocity: {
          velocity: car.velocity || 0,
          x: car.carVelocity?.x || 0,
          y: car.carVelocity?.y || 0,
          z: car.carVelocity?.z || 0
        },
        lapDistance: car.lapDistance || 0,
        pathLateral: car.pathLateral || 0,
        sector: car.sector || 'S1',
        pitState: car.pitState || 'NONE',
        flag: car.flag || 'GREEN',
        lapsCompleted: car.lapsCompleted || 0,
        lastLapTime: car.lastLapTime || null,
        bestLapTime: car.bestLapTime || null,
        currentLapTime: car.currentLapTime || null,
        player: car.player || false
      }));
      
      res.json(formattedStandings);
    } catch (err) {
      console.error('[api] /api/lmu/standings error:', err);
      res.status(500).json({ error: 'Failed to fetch standings' });
    }
  });

  // GET /api/lmu/track/geometry/:trackName - Get generated track geometry
  // Used by LMU Track Map widgets to show rich circuit visualization
  app.get('/api/lmu/track/geometry/:trackName', (req, res) => {
    try {
      const trackName = req.params.trackName;
      const geometry = geometryGenerator.getGeometry(trackName);
      
      if (!geometry) {
        // Return status if geometry not ready yet
        const status = geometryGenerator.getStatus(trackName);
        return res.status(404).json({
          error: 'Geometry not generated yet',
          status: status.status,
          progress: status.progress,
          lapsCollected: status.lapsCollected,
          lapsNeeded: status.lapsNeeded
        });
      }

      res.json(geometry);
    } catch (err) {
      console.error('[api] /api/lmu/track/geometry error:', err);
      res.status(500).json({ error: 'Failed to fetch track geometry' });
    }
  });

  // GET /api/lmu/track/geometry/:trackName/svg - Generate SVG from track geometry
  app.get('/api/lmu/track/geometry/:trackName/svg', (req, res) => {
    try {
      const trackName = req.params.trackName;
      
      // First, try to serve pre-generated SVG from file system (public/track-maps)
      const fs = require('fs');
      const path = require('path');
      const kebab = String(trackName).trim().toLowerCase().replace(/\s+/g, '-');
      const filename = `track-${kebab}.svg`;
      const projectRoot = path.join(__dirname, '..', '..');
      const publicSvg = path.join(projectRoot, 'public', 'track-maps', filename);

      // Known aliases to bridge sim naming vs asset naming
      const TRACK_ALIASES = {
        'bahrain-international-circuit': 'bahrain-paddock-circuit'
      };

      const trySendSvg = (fullPath, displayName) => {
        if (fs.existsSync(fullPath)) {
          console.log(`[api] Serving pre-generated SVG: ${displayName || path.basename(fullPath)}`);
          res.setHeader('Content-Type', 'image/svg+xml');
          res.setHeader('Cache-Control', 'public, max-age=60');
          return res.sendFile(fullPath);
        }
        return false;
      };

      // 1) Exact match in public/track-maps
      if (trySendSvg(publicSvg, filename)) return;

      // 2) Alias match in public/track-maps
      const alias = TRACK_ALIASES[kebab];
      if (alias) {
        const aliasFile = path.join(projectRoot, 'public', 'track-maps', `track-${alias}.svg`);
        if (trySendSvg(aliasFile, `track-${alias}.svg`)) return;
      }

      // 3) Legacy root fallback (older builds may have placed files at repo root)
      const legacyRoot = path.join(projectRoot, `track-${kebab}.svg`);
      if (trySendSvg(legacyRoot, path.basename(legacyRoot))) return;

      // Fallback to live geometry if available
      const geometry = geometryGenerator.getGeometry(trackName);
      
      if (!geometry || !geometry.centerline || geometry.centerline.length === 0) {
        return res.status(404).send('<!-- Track geometry not available yet -->');
      }

      const centerline = geometry.centerline;
      
      // Calculate bounds from centerline
      const xs = centerline.map(p => p.x);
      const ys = centerline.map(p => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      
      // Add padding
      const padding = 50;
      const viewBoxWidth = (maxX - minX) + padding * 2;
      const viewBoxHeight = (maxY - minY) + padding * 2;
      const viewBoxX = minX - padding;
      const viewBoxY = minY - padding;
      
      // Build SVG path from centerline
      const pathData = centerline.map((point, idx) => {
        const x = point.x;
        const y = point.y;
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
      }).join(' ') + ' Z'; // Close the path
      
      // Generate SVG
      const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" 
     viewBox="${viewBoxX.toFixed(2)} ${viewBoxY.toFixed(2)} ${viewBoxWidth.toFixed(2)} ${viewBoxHeight.toFixed(2)}"
     width="1600" height="1000">
  <title>${trackName}</title>
  <defs>
    <style>
      .track-outline { fill: none; stroke: #2d3748; stroke-width: 80; stroke-linecap: round; stroke-linejoin: round; }
      .track-surface { fill: none; stroke: #1a202c; stroke-width: 60; stroke-linecap: round; stroke-linejoin: round; }
      .racing-line { fill: none; stroke: #4a5568; stroke-width: 3; stroke-dasharray: 10,5; opacity: 0.5; }
    </style>
  </defs>
  
  <!-- Track outline (wider stroke for border effect) -->
  <path class="track-outline" d="${pathData}" />
  
  <!-- Track surface -->
  <path class="track-surface" d="${pathData}" />
  
  <!-- Racing line (centerline) -->
  <path class="racing-line" d="${pathData}" />
</svg>`;

      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Cache-Control', 'no-cache'); // Allow real-time updates
      res.send(svg);
    } catch (err) {
      console.error('[api] /api/lmu/track/geometry/:trackName/svg error:', err);
      res.status(500).send('<!-- SVG generation failed -->');
    }
  });

  // GET /api/lmu/track/geometry-status - Get generation status for all tracks
  app.get('/api/lmu/track/geometry-status', (_req, res) => {
    try {
      const tracks = {};
      
      // Get status for current track if known
      if (latestStandings && latestStandings.length > 0) {
        const summary = latestStandings.find(c => c.player)?.summary || {};
        if (summary.TrackName) {
          const trackName = trackResolver.resolve(summary.TrackName);
          tracks[trackName] = geometryGenerator.getStatus(trackName);
        }
      }

      res.json(tracks);
    } catch (err) {
      console.error('[api] /api/lmu/track/geometry-status error:', err);
      res.status(500).json({ error: 'Failed to fetch geometry status' });
    }
  });

  // GET /api/lmu/driver/identity-debug - Debug driver identity validation
  // CRITICAL: Use this to diagnose "YOU" marker misidentification
  app.get('/api/lmu/driver/identity-debug', (_req, res) => {
    try {
      const debugInfo = identityValidator.getDebugInfo(latestStandings || []);
      
      // Add pit state validation for identified car
      if (debugInfo.identifiedCar) {
        const playerCar = latestStandings[identityValidator.identity.carIndex];
        if (playerCar) {
          debugInfo.pitStateValidation = identityValidator.validatePitState(playerCar);
        }
      }

      res.json(debugInfo);
    } catch (err) {
      console.error('[api] /api/lmu/driver/identity-debug error:', err);
      res.status(500).json({ error: 'Failed to fetch identity debug info' });
    }
  });

  // GET /api/diagnostics - System status for overlay diagnostics
  // Returns: plugin status, telemetry stats, session info
  app.get('/api/diagnostics', (_req, res) => {
    try {
      const now = Date.now();
      const lmuRestApiPort = Number(process.env.LMU_TOOLS_PORT || 6397);
      const pollIntervalMs = Number(process.env.LMU_POLL_MS || 33);
      const udpPort = process.env.LMU_UDP_PORT ? Number(process.env.LMU_UDP_PORT) : null;
      
      // Calculate telemetry health based on status.lastTs
      const telemetryAge = typeof status.lastTs === 'number' ? now - status.lastTs : null;
      const telemetryHealthy = telemetryAge !== null && telemetryAge < 5000;
      
      const diagnostics = {
        plugins: {
          lmu: {
            status: telemetryHealthy ? 'connected' : 'disconnected',
            port: lmuRestApiPort,
            lastUpdate: typeof status.lastTs === 'number' ? new Date(status.lastTs).toISOString() : null,
            udpEnabled: !!udpPort,
            udpPort: udpPort,
            restPollInterval: pollIntervalMs
          }
        },
        telemetry: {
          fps: telemetryHealthy ? Math.round(1000 / pollIntervalMs) : 0,
          lastUpdate: typeof status.lastTs === 'number' ? new Date(status.lastTs).toISOString() : null,
          ageMs: telemetryAge,
          healthy: telemetryHealthy
        },
        session: {
          trackName: sessionCache?.TrackName || sessionCache?.trackName || null,
          sessionType: sessionCache?.SessionType || sessionCache?.sessionType || null,
          carCount: latestStandings?.length || 0,
          playerIdentified: identityValidator.identity?.confidence > 0 || false,
          playerConfidence: identityValidator.identity?.confidence || 0
        },
        database: {
          mongoEnabled,
          sqliteEnabled: !!db
        },
        timestamp: now
      };

      res.json(diagnostics);
    } catch (err) {
      console.error('[api] /api/diagnostics error:', err);
      res.status(500).json({ error: 'Failed to fetch diagnostics' });
    }
  });

  // POST /api/lmu/driver/select - Manually set player identity
  app.post('/api/lmu/driver/select', (req, res) => {
    try {
      const { carIndex } = req.body;
      
      if (typeof carIndex !== 'number' || !latestStandings[carIndex]) {
        return res.status(400).json({ error: 'Invalid car index' });
      }

      const car = latestStandings[carIndex];
      identityValidator.setManual(carIndex, car);

      console.log(`[DriverIdentity] 👤 Manual selection: ${car.driverName} (#${car.carNumber})`);

      res.json({
        success: true,
        identity: identityValidator.getStatus()
      });
    } catch (err) {
      console.error('[api] /api/lmu/driver/select error:', err);
      res.status(500).json({ error: 'Failed to set driver identity' });
    }
  });


  // =====================================
  // LEGACY SQL.JS ENDPOINTS (kept for backwards compatibility)
  // =====================================

  // Helper: Calculate stint metrics from telemetry data
  function calculateStintMetrics(stintData) {
    if (!stintData || stintData.length === 0) {
      return {
        avgTireWear: 0,
        tireWearRate: 0,
        avgTireTemp: 0,
        fuelBurnRate: 0,
        paceCurve: [],
        lapCount: 0
      };
    }

    const avgTireWear = stintData.reduce((sum, lap) => {
      const tireAvg = (lap.tire_wear_lf + lap.tire_wear_rf + lap.tire_wear_lr + lap.tire_wear_rr) / 4;
      return sum + tireAvg;
    }, 0) / stintData.length;

    const avgTireTemp = stintData.reduce((sum, lap) => {
      const tempAvg = (lap.tire_temp_lf + lap.tire_temp_rf + lap.tire_temp_lr + lap.tire_temp_rr) / 4;
      return sum + tempAvg;
    }, 0) / stintData.length;

    // Calculate fuel burn rate (liters per lap)
    let fuelBurnRate = 0;
    if (stintData.length > 1) {
      const fuelStart = stintData[0].fuel_remaining;
      const fuelEnd = stintData[stintData.length - 1].fuel_remaining;
      const lapsDriven = stintData.length;
      fuelBurnRate = (fuelStart - fuelEnd) / lapsDriven;
    }

    // Calculate tire wear rate (% per lap)
    let tireWearRate = 0;
    if (stintData.length > 1) {
      const wearStart = (stintData[0].tire_wear_lf + stintData[0].tire_wear_rf + 
                         stintData[0].tire_wear_lr + stintData[0].tire_wear_rr) / 4;
      const wearEnd = (stintData[stintData.length - 1].tire_wear_lf + 
                       stintData[stintData.length - 1].tire_wear_rf +
                       stintData[stintData.length - 1].tire_wear_lr + 
                       stintData[stintData.length - 1].tire_wear_rr) / 4;
      tireWearRate = (wearStart - wearEnd) / stintData.length;
    }

    // Pace curve (lap times over stint)
    const paceCurve = stintData.map(lap => ({
      lap: lap.lap_number,
      time: lap.lap_time
    }));

    return {
      avgTireWear: parseFloat(avgTireWear.toFixed(2)),
      tireWearRate: parseFloat(tireWearRate.toFixed(3)),
      avgTireTemp: parseFloat(avgTireTemp.toFixed(2)),
      fuelBurnRate: parseFloat(fuelBurnRate.toFixed(3)),
      paceCurve,
      lapCount: stintData.length
    };
  }

  // Helper: Calculate field averages
  function calculateFieldAverages(fieldData) {
    if (!fieldData || fieldData.length === 0) {
      return {
        avgTireWear: 0,
        tireWearRate: 0,
        fuelBurnRate: 0,
        avgLapTime: 0,
        sampleSize: 0
      };
    }

    const avgTireWear = fieldData.reduce((sum, lap) => {
      const tireAvg = (lap.tire_wear_lf + lap.tire_wear_rf + lap.tire_wear_lr + lap.tire_wear_rr) / 4;
      return sum + tireAvg;
    }, 0) / fieldData.length;

    const avgLapTime = fieldData.reduce((sum, lap) => sum + lap.lap_time, 0) / fieldData.length;

    // Estimate field tire wear rate
    const tireWearRate = 1.2; // Default estimate (adjust based on data)

    // Estimate field fuel burn
    const fuelBurnRate = 1.6; // Default estimate

    return {
      avgTireWear: parseFloat(avgTireWear.toFixed(2)),
      tireWearRate: parseFloat(tireWearRate.toFixed(3)),
      fuelBurnRate: parseFloat(fuelBurnRate.toFixed(3)),
      avgLapTime: parseFloat(avgLapTime.toFixed(3)),
      sampleSize: fieldData.length
    };
  }

  // Helper: Generate setup recommendations
  function generateSetupRecommendations(player, field) {
    const recommendations = [];

    // Tire wear analysis
    if (player.tireWearRate > field.tireWearRate * 1.15) {
      recommendations.push({
        category: 'Tire Management',
        severity: 'high',
        issue: 'Tire wear rate 15%+ above field average',
        suggestion: 'Consider softer suspension settings or reducing camber aggression'
      });
    } else if (player.tireWearRate < field.tireWearRate * 0.85) {
      recommendations.push({
        category: 'Tire Management',
        severity: 'low',
        issue: 'Excellent tire preservation',
        suggestion: 'You could push harder - potential pace available'
      });
    }

    // Tire temperature analysis
    if (player.avgTireTemp > 105) {
      recommendations.push({
        category: 'Tire Temperature',
        severity: 'high',
        issue: 'Tire temps above optimal range',
        suggestion: 'Increase brake duct cooling or reduce camber angle'
      });
    } else if (player.avgTireTemp < 85) {
      recommendations.push({
        category: 'Tire Temperature',
        severity: 'medium',
        issue: 'Tire temps below optimal range',
        suggestion: 'Reduce brake duct cooling or increase tire pressure'
      });
    }

    // Fuel efficiency analysis
    if (player.fuelBurnRate > field.fuelBurnRate * 1.1) {
      recommendations.push({
        category: 'Fuel Strategy',
        severity: 'medium',
        issue: 'Fuel burn 10%+ above field average',
        suggestion: 'Consider lower engine mapping or smoother throttle application'
      });
    }

    return recommendations;
  }

  // Analyze a session (post-race debrief)
  app.post('/api/telemetry/analyze', (req, res) => {
    if (!db) {
      return res.status(503).json({ error: 'Database not available' });
    }

    try {
      const { sessionId } = req.body;
      
      if (!sessionId) {
        return res.status(400).json({ error: 'sessionId required' });
      }

      // Get session metadata
      const sessionRow = dbGet('SELECT * FROM lmu_sessions WHERE session_id = ?', [sessionId]);
      
      if (!sessionRow) {
        return res.status(404).json({ error: 'Session not found' });
      }

      // Get all telemetry for this session
      const telemetryRows = dbAll(`
        SELECT * FROM lmu_telemetry 
        WHERE session_id = ? 
        ORDER BY lap_number ASC, timestamp ASC
      `, [sessionId]);

      if (telemetryRows.length === 0) {
        return res.status(404).json({ error: 'No telemetry data for session' });
      }

      // Group by lap and calculate metrics
      const lapData = new Map();
      for (const row of telemetryRows) {
        if (!lapData.has(row.lap_number)) {
          lapData.set(row.lap_number, []);
        }
        lapData.get(row.lap_number).push(row);
      }

      const lapTimes = [];
      const lapSpeeds = [];
      const lapFuel = [];
      let totalFuelUsed = 0;
      let pitStops = 0;
      let bestLap = Infinity;
      let worstLap = 0;
      const flags = new Set();

      for (const [_lapNum, packets] of lapData.entries()) {
        if (packets.length < 2) continue;

        const firstPacket = packets[0];
        const lastPacket = packets[packets.length - 1];
        const lapTime = (lastPacket.timestamp - firstPacket.timestamp) / 1000;

        // Skip outlier laps
        if (lapTime < 30 || lapTime > 300) continue;

        lapTimes.push(lapTime);

        const avgSpeed = packets.reduce((sum, p) => sum + (p.speed || 0), 0) / packets.length;
        lapSpeeds.push(avgSpeed);

        const fuelStart = firstPacket.fuel_fraction || 0;
        const fuelEnd = lastPacket.fuel_fraction || 0;
        const fuelUsed = fuelStart - fuelEnd;
        if (fuelUsed > 0) {
          lapFuel.push(fuelUsed);
          totalFuelUsed += fuelUsed;
        }

        for (const packet of packets) {
          const dataJson = JSON.parse(packet.data_json || '{}');
          if (dataJson.Flag && dataJson.Flag !== 'GREEN') {
            flags.add(dataJson.Flag);
          }
          if (dataJson.InPits) {
            pitStops++;
          }
        }

        if (lapTime < bestLap) bestLap = lapTime;
        if (lapTime > worstLap) worstLap = lapTime;
      }

      if (lapTimes.length === 0) {
        return res.status(404).json({ error: 'No valid laps found' });
      }

      // Calculate consistency
      const avgLapTime = lapTimes.reduce((sum, t) => sum + t, 0) / lapTimes.length;
      const variance = lapTimes.reduce((sum, t) => sum + Math.pow(t - avgLapTime, 2), 0) / lapTimes.length;
      const stdDev = Math.sqrt(variance);
      const consistency = Math.max(0, 100 - (stdDev * 10));

      // Calculate degradation (linear regression)
      const n = lapTimes.length;
      const sumX = lapTimes.reduce((sum, _, i) => sum + i, 0);
      const sumY = lapTimes.reduce((sum, t) => sum + t, 0);
      const sumXY = lapTimes.reduce((sum, t, i) => sum + (i * t), 0);
      const sumX2 = lapTimes.reduce((sum, _, i) => sum + (i * i), 0);
      const stintDegradation = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);

      const summary = {
        sessionId,
        trackName: sessionRow.track_name,
        sessionType: sessionRow.session_type,
        totalLaps: lapTimes.length,
        bestLap,
        averageLap: avgLapTime,
        worstLap,
        consistency,
        stintDegradation,
        fuelUsed: totalFuelUsed,
        avgFuelPerLap: totalFuelUsed / lapTimes.length,
        topSpeed: Math.max(...lapSpeeds),
        avgSpeed: lapSpeeds.reduce((sum, s) => sum + s, 0) / lapSpeeds.length,
        pitStops,
        flags: Array.from(flags),
        duration: sessionRow.end_time - sessionRow.start_time,
      };

      // Generate highlights
      const highlights = [];

      const bestLapIndex = lapTimes.indexOf(bestLap);
      if (bestLapIndex >= 0) {
        highlights.push({
          lapNumber: bestLapIndex + 1,
          type: 'personal_best',
          description: `Personal best: ${formatTime(bestLap)} — strong pace throughout`,
          delta: 0,
        });
      }

      lapTimes.forEach((time, index) => {
        if (time > avgLapTime + 2) {
          highlights.push({
            lapNumber: index + 1,
            type: 'mistake',
            description: `Lost ${(time - avgLapTime).toFixed(1)}s — review sector times for errors`,
            delta: time - avgLapTime,
          });
        }
      });

      if (lapFuel.length > 0) {
        const lowFuelLap = telemetryRows.findIndex(row => {
          const fuelFraction = row.fuel_fraction || 0;
          return fuelFraction < 0.1 && fuelFraction > 0;
        });

        if (lowFuelLap >= 0) {
          const lapNum = telemetryRows[lowFuelLap].lap_number;
          highlights.push({
            lapNumber: lapNum,
            type: 'fuel_warning',
            description: `Fuel dropped below 10% — strategic pit call needed`,
          });
        }
      }

      highlights.sort((a, b) => a.lapNumber - b.lapNumber);

      // Setup insights
      const setupInsights = [];
      
      if (consistency < 85) {
        setupInsights.push('Lap time variance suggests setup instability or driver inconsistency');
      }
      
      if (stintDegradation > 0.1) {
        setupInsights.push(`Pace degrading ${stintDegradation.toFixed(3)}s/lap — review tyre pressures and suspension`);
      } else if (stintDegradation < -0.05) {
        setupInsights.push('Pace improving throughout stint — good setup adaptation or tyre warm-up');
      }

      // Strategic notes
      const strategicNotes = [];
      
      if (pitStops === 0 && summary.totalLaps > 10) {
        strategicNotes.push('No pit stops recorded — fuel management was critical');
      }
      
      if (flags.size > 0) {
        strategicNotes.push(`Session affected by: ${Array.from(flags).join(', ')}`);
      }
      
      const sessionMinutes = Math.round(summary.duration / 60000);
      strategicNotes.push(`Session duration: ${sessionMinutes} minutes (${summary.totalLaps} laps)`);

      res.json({
        summary,
        highlights: highlights.slice(0, 5),
        setupInsights,
        strategicNotes,
      });
    } catch (err) {
      console.error('[lmu] Failed to analyze session:', err);
      res.status(500).json({ error: err.message });
    }
  });

  function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '--';
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(3);
    return mins > 0 ? `${mins}:${secs.padStart(6, '0')}` : `${secs}s`;
  }

  // =====================================
  // START SERVER
  // =====================================

  const server = app.listen(httpPort, httpHost, () => {
    console.log(`[lmu] HTTP API on http://${httpHost}:${httpPort}`);
    console.log(`[lmu] WebSocket on ws://${wsHost}:${port}`);
  });

  return { 
    wss, 
    server, 
    stop: () => { 
      // End database session if active
      if (sessionStarted && currentSessionId && db) {
        const totalLaps = status.session?.totalLaps || 0;
        const endTime = Date.now();
        
        // SQL.js session end
        const success = dbRun(`UPDATE lmu_sessions SET end_time = ?, total_laps = ? WHERE session_id = ?`, 
          [endTime, totalLaps, currentSessionId]);
        if (success) {
          console.log(`[lmu] ✅ Database session ended: ${currentSessionId}`);
        }
        
        // MongoDB session end (dual-write)
        if (mongoEnabled) {
          mongoDB.collection('lmu_sessions')
            .updateOne(
              { session_id: currentSessionId },
              { 
                $set: { 
                  end_time: new Date(endTime),
                  total_laps: totalLaps,
                  final_session_info: status.session
                }
              }
            )
            .catch(err => {
              console.warn('[MongoDB] ⚠️ Session end update failed:', err.message);
            });
        }
        
        saveDatabase(); // Final save before shutdown
      }
      server.close(); 
      wss.close(); 
    } 
  };
}

module.exports = { start };

// Auto-start if run directly (not imported as module)
if (require.main === module) {
  (async () => {
    try {
      await start();
    } catch (err) {
      console.error('[lmu] ❌ Failed to start server:', err);
      process.exit(1);
    }
  })();
}

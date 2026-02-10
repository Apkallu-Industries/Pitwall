// iracing-plugin/db.js
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, 'ddre-plugin.db');

export const db = new Database(dbPath);
console.log(`Database connected at: ${dbPath}`);

// Helper to safely add a column to a table if it doesn't already exist.
function addColumnIfNotExists(tableName, columnName, columnDefinition) {
  try {
    const info = db.pragma(`table_info(${tableName})`);
    if (!info.some(col => col.name === columnName)) {
        console.log(`[DB Migration] Adding column '${columnName}' to table '${tableName}'...`);
        db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`);
    }
  } catch (e) {
      console.error(`[DB Migration] Failed to add column '${columnName}' to '${tableName}':`, e.message);
  }
}

// Schema Initialization
db.exec(`
  CREATE TABLE IF NOT EXISTS preferences (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS evolutions (key TEXT PRIMARY KEY, evolution_json TEXT);
  CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, date TEXT, car TEXT, track TEXT, summary_json TEXT);
  CREATE TABLE IF NOT EXISTS journals (id TEXT PRIMARY KEY, car TEXT, track TEXT, date TEXT, content TEXT, tags_json TEXT);
  CREATE TABLE IF NOT EXISTS coaching_plans (id TEXT PRIMARY KEY, car TEXT, track TEXT, date TEXT, themes_json TEXT, plan_json TEXT);
  CREATE TABLE IF NOT EXISTS reflections (id TEXT PRIMARY KEY, reflection_text TEXT);
  CREATE TABLE IF NOT EXISTS telemetry_log (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp INTEGER, session_num INTEGER, lap_num INTEGER, lap_dist_pct REAL, data_json TEXT);
  CREATE TABLE IF NOT EXISTS track_maps (track_hash TEXT PRIMARY KEY, track_name TEXT, geometry_json TEXT, pit_json TEXT, source TEXT, created_at INTEGER);
  CREATE TABLE IF NOT EXISTS marketplace_presets (id TEXT PRIMARY KEY, preset_json TEXT, created_at INTEGER);
  CREATE TABLE IF NOT EXISTS radio_history (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp INTEGER, car TEXT, track TEXT, message TEXT);
  CREATE TABLE IF NOT EXISTS user_profile (id INTEGER PRIMARY KEY DEFAULT 1, name TEXT, persona TEXT, skill TEXT);
  CREATE TABLE IF NOT EXISTS setup_impact (
    id TEXT PRIMARY KEY,
    setupId TEXT,
    userId INTEGER,
    lapTimeDelta REAL,
    symmetryScore REAL,
    offtrackCount INTEGER,
    sessionDate TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES user_profile(id)
  );
  CREATE TABLE IF NOT EXISTS voice_clips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    persona TEXT NOT NULL,
    cueId TEXT NOT NULL,
    filePath TEXT NOT NULL,
    createdAt INTEGER,
    UNIQUE(persona, cueId)
  );
  CREATE TABLE IF NOT EXISTS completed_milestones (id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS track_segments (
    track_name TEXT NOT NULL,
    segment_id TEXT NOT NULL,
    segment_json TEXT NOT NULL,
    PRIMARY KEY (track_name, segment_id)
  );
  CREATE TABLE IF NOT EXISTS completed_easter_eggs (id TEXT PRIMARY KEY);
`);

// --- Schema Migrations ---
console.log('[DB Migration] Checking for schema updates...');
// Expand user_profile table
addColumnIfNotExists('user_profile', 'preferredDrivingStyle', 'TEXT');
addColumnIfNotExists('user_profile', 'favoriteTracks', 'TEXT');
addColumnIfNotExists('user_profile', 'setupPreferences', 'TEXT');
addColumnIfNotExists('user_profile', 'joinedAt', 'TIMESTAMP');

// Expand coaching_plans table
addColumnIfNotExists('coaching_plans', 'userId', 'INTEGER');
addColumnIfNotExists('coaching_plans', 'title', 'TEXT');
addColumnIfNotExists('coaching_plans', 'phase', 'TEXT');
addColumnIfNotExists('coaching_plans', 'focusArea', 'TEXT');

// Expand radio_history table
addColumnIfNotExists('radio_history', 'tone', 'TEXT');
addColumnIfNotExists('radio_history', 'context', 'TEXT');
console.log('[DB Migration] Schema check complete.');


// Preferences Proxy for easy get/set
const preferencesData = {};
const selectPrefsStmt = db.prepare('SELECT key, value FROM preferences');
const insertPrefStmt = db.prepare('INSERT OR REPLACE INTO preferences (key, value) VALUES (?, ?)');

for (const row of selectPrefsStmt.all()) {
    try {
        preferencesData[row.key] = JSON.parse(row.value);
    } catch {
        preferencesData[row.key] = row.value;
    }
}

export const preferences = new Proxy(preferencesData, {
    set: (obj, prop, value) => {
        obj[prop] = value;
        // Store all values as JSON strings for consistency
        insertPrefStmt.run(prop, JSON.stringify(value));
        return true;
    },
});

// Prepared statement for high-frequency telemetry logging
export const telemetryInsertStmt = db.prepare(
  'INSERT INTO telemetry_log (timestamp, session_num, lap_num, lap_dist_pct, data_json) VALUES (?, ?, ?, ?, ?)'
);

console.log('DB schema and preferences initialized.');
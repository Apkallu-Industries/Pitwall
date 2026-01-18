// Database Schema Definitions
// Defines the structure of collections and documents
// Ported to CommonJS

/**
 * Session Document
 * Represents a racing session (practice, qualifying, race)
 */
const SessionSchema = {
  sessionId: String,
  trackName: String,
  game: String,
  sessionType: String,
  driverName: String,
  carModel: String,
  carClass: String,
  startTime: Date,
  endTime: Date,
  totalLaps: Number,
  bestLapTime: Number,
  weather: {
    airTemp: Number,
    trackTemp: Number,
    conditions: String,
  },
  notes: String,
  markers: Object,
  createdAt: Date,
  updatedAt: Date,
};

/**
 * Lap Document
 */
const LapSchema = {
  lapId: String,
  sessionId: String,
  lapNumber: Number,
  lapTimeMs: Number,
  sector1Ms: Number,
  sector2Ms: Number,
  sector3Ms: Number,
  isValid: Boolean,
  isOutlap: Boolean,
  isInlap: Boolean,
  trackName: String,
  carModel: String,
  driverName: String,
  fuelUsed: Number,
  tireCompound: String,
  tireWear: { fl: Number, fr: Number, rl: Number, rr: Number },
  avgSpeed: Number,
  maxSpeed: Number,
  markers: Object,
  timestamp: Date,
  createdAt: Date,
};

/**
 * Telemetry Document
 */
const TelemetrySchema = {
  sessionId: String,
  lapNumber: Number,
  timestamp: Number,
  lapDistPct: Number,
  speed: Number,
  rpm: Number,
  gear: Number,
  throttle: Number,
  brake: Number,
  steering: Number,
  clutch: Number,
  gForceLat: Number,
  gForceLong: Number,
  positionX: Number,
  positionY: Number,
  positionZ: Number,
  fuelLevel: Number,
  waterTemp: Number,
  oilTemp: Number,
  tirePressureFL: Number,
  tirePressureFR: Number,
  tirePressureRL: Number,
  tirePressureRR: Number,
  tireTempFL: Number,
  tireTempFR: Number,
  tireTempRL: Number,
  tireTempRR: Number,
  createdAt: Date,
};

/**
 * Car Document
 */
const CarSchema = {
  carId: String,
  game: String,
  carModel: String,
  carClass: String,
  setup: Object,
  notes: String,
  createdAt: Date,
  updatedAt: Date,
};

/**
 * Driver Document
 */
const DriverSchema = {
  driverName: String,
  email: String,
  preferences: { units: String, theme: String },
  stats: { totalSessions: Number, totalLaps: Number, totalDistance: Number },
  createdAt: Date,
  updatedAt: Date,
};

/**
 * Saved Work Document
 */
const SavedWorkSchema = {
  id: String,
  title: String,
  tags: [String],
  notes: String,
  payload: Object,
  provenance: { version: Number, source: String, schema: String, lastEditor: String },
  createdAt: Date,
  updatedAt: Date,
};

/**
 * Replay Sync Document
 */
const ReplaySyncSchema = {
  createdAt: Date,
  updatedAt: Date,
};

/**
 * Driver Progress Document
 * Intelligence Layer meta-progression tracking
 */
const DriverProgressSchema = {
  steamId: String,
  experience: Number,
  milestones: [{ name: String, achievedAt: Date }],
  skillScores: {
    braking: Number,
    cornering: Number,
    throttleControl: Number,
    consistency: Number,
  },
  updatedAt: Date,
};

/**
 * User Settings Document
 * Keyed by Steam ID - stores all user-specific preferences
 * Cathedral Law: "User identity governs persistence"
 */
const UserSettingsSchema = {
  steamId: String,           // Primary key
  voice: {
    enabled: Boolean,
    apiKey: String,          // ElevenLabs API key (encrypted at rest)
    voiceId: String,
  },
  intelligence: {
    apiUrl: String,          // LM Studio endpoint
    defaultModel: String,
    persona: String,         // AI persona (Adrian Newey, etc.)
  },
  driver: {
    preferredName: String,
    gender: String,
    coachingMode: String,    // 'gentle', 'targeted', 'aggressive'
  },
  lms: {
    exePath: String,
    modelsPath: String,
  },
  auth: {
    iracingClientId: String,
  },
  games: Object,             // Per-game settings
  createdAt: Date,
  updatedAt: Date,
};

/**
 * Dashboard Config Document
 */
const DashboardConfigSchema = {
  id: String,
  userId: String,
  name: String,
  widgets: [{ type: String, x: Number, y: Number, w: Number, h: Number, config: Object }],
  isDefault: Boolean,
  createdAt: Date,
  updatedAt: Date,
};

// Collection names
const COLLECTIONS = {
  SESSIONS: 'sessions',
  LAPS: 'laps',
  TELEMETRY: 'telemetry',
  CARS: 'cars',
  DRIVERS: 'drivers',
  SAVED_WORK: 'saved_work',
  REPLAY_SYNC: 'replay_sync',
  DASHBOARDS: 'dashboards',
  USER_SETTINGS: 'user_settings',
  DRIVER_PROGRESS: 'driver_progress',
};

module.exports = {
  SessionSchema,
  LapSchema,
  TelemetrySchema,
  CarSchema,
  DriverSchema,
  SavedWorkSchema,
  ReplaySyncSchema,
  DashboardConfigSchema,
  UserSettingsSchema,
  DriverProgressSchema,
  COLLECTIONS
};

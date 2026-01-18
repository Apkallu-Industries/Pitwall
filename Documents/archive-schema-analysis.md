# Archive Database Schema Analysis

## Overview

Analysis of existing game adapter database schemas in the Archive folder. Each game uses its own prefixed collections in MongoDB.

## Collection Naming Pattern

**Pattern**: `{game}_collections`

- ACC: `acc_sessions`, `acc_participants`, `acc_laps`, `acc_telemetry_samples`
- PMR: `pmr_sessions`, `pmr_participants`, `pmr_laps`, `pmr_telemetry_samples`
- LMU: Likely follows same pattern (C++ plugin, needs investigation)

## Detailed Schema Comparison

### Sessions Collection

#### ACC (`acc_sessions`)
```javascript
{
  session_id: String (unique),
  track_name: String,
  session_type: String,
  car_class: String (default: 'GT3'),
  session_state: String ('Active', etc.),
  start_time: Date,
  end_time: Date | null,
  total_laps: Number,
  total_participants: Number,
  created_at: Date
}
```

#### PMR (`pmr_sessions`)
```javascript
{
  session_id: String (unique),
  track_name: String,
  session_type: String,
  session_state: String,
  start_time: Number (Unix timestamp),
  end_time: Number | null,
  total_laps: Number,
  total_participants: Number,
  created_at: Date
}
```

**Key Differences**:
- PMR uses Unix timestamps (seconds) for start_time
- ACC uses Date objects
- PMR doesn't have car_class at session level

---

### Participants Collection

#### ACC (`acc_participants`)
```javascript
{
  session_id: String,
  driver_name: String,
  car_model_id: Number,
  car_model_name: String,
  car_class: String (default: 'GT3'),
  car_number: Number,
  team_name: String,
  nationality: String,
  is_player: Boolean,
  best_lap_ms: Number | null,
  total_laps: Number,
  updated_at: Date,
  created_at: Date
}
```

**Indexes**:
- `{ session_id: 1, driver_name: 1 }` (unique)
- `{ driver_name: 1 }`
- `{ car_model_id: 1 }`

#### PMR (`pmr_participants`)
```javascript
{
  session_id: String,
  driver_name: String,
  vehicle_id: Number,
  vehicle_name: String,
  vehicle_class: String,
  livery_id: Number | null,
  is_player: Number (0/1),
  is_ai: Number (0/1),
  first_seen: Number (Unix timestamp),
  last_seen: Number (Unix timestamp)
}
```

**Indexes**:
- `{ session_id: 1, driver_name: 1 }` (unique)
- `{ driver_name: 1 }`
- `{ vehicle_id: 1 }`

**Key Differences**:
- PMR uses `vehicle_*` instead of `car_*`
- PMR has `is_ai` field
- PMR uses `first_seen`/`last_seen` timestamps
- ACC has more metadata (team, nationality, car_number)

---

### Laps Collection

#### ACC (`acc_laps`)
```javascript
{
  session_id: String,
  driver_name: String,
  lap_number: Number,
  lap_time_ms: Number,
  sector1_ms: Number | null,
  sector2_ms: Number | null,
  sector3_ms: Number | null,
  is_valid: Boolean,
  is_outlap: Boolean,
  is_inlap: Boolean,
  track_name: String,
  car_class: String,
  car_model_id: Number | null,
  fuel_used: Number | null,
  tire_compound: String (default: 'dry'),
  timestamp: Date
}
```

**Indexes**:
- `{ session_id: 1, driver_name: 1, lap_number: 1 }` (unique)
- `{ track_name: 1, car_class: 1 }`
- `{ driver_name: 1 }`
- `{ lap_time_ms: 1 }`

#### PMR (`pmr_laps`)
```javascript
{
  session_id: String,
  driver_name: String,
  participant_id: ObjectId,
  lap_number: Number,
  vehicle_id: Number,
  vehicle_class: String,
  track_name: String,
  lap_time_ms: Number,
  best_lap_time_ms: Number,
  sector_times: Array<Number>,
  race_position: Number,
  lap_progress: Number,
  in_pits: Number (0/1),
  session_finished: Number (0/1),
  timestamp: Number (Unix timestamp)
}
```

**Indexes**:
- `{ session_id: 1, driver_name: 1, lap_number: 1 }` (unique)
- `{ track_name: 1, vehicle_class: 1 }`
- `{ driver_name: 1 }`
- `{ lap_time_ms: 1 }`

**Key Differences**:
- PMR uses `sector_times` array instead of individual sector fields
- PMR has `race_position` and `lap_progress`
- PMR has `in_pits` and `session_finished` flags
- PMR references `participant_id`

---

### Telemetry Samples Collection

#### ACC (`acc_telemetry_samples`)
```javascript
{
  session_id: String,
  timestamp: Number,
  lap_number: Number,
  lap_dist_pct: Number,
  driver_name: String,
  
  // Core telemetry
  speed: Number,
  rpm: Number,
  gear: Number,
  throttle: Number,
  brake: Number,
  steering: Number,
  
  // Physics
  g_force_lat: Number,
  g_force_long: Number,
  
  // Position
  position_x: Number,
  position_y: Number,
  position_z: Number,
  
  // Calibrated values
  rpm_pct: Number,
  steer_pct: Number,
  brake_bias: Number,
  
  // Extras
  fuel_level: Number,
  water_temp: Number,
  tire_pressure_fl: Number,
  tire_pressure_fr: Number,
  tire_pressure_rl: Number,
  tire_pressure_rr: Number,
  
  // Raw data
  raw_json: Object | null
}
```

**Indexes**:
- `{ session_id: 1, timestamp: 1 }`
- `{ session_id: 1, lap_number: 1 }`
- `{ driver_name: 1 }`

#### PMR (`pmr_telemetry_samples`)
```javascript
{
  session_id: String,
  participant_id: ObjectId,
  vehicle_id: Number,
  lap_number: Number,
  lap_progress: Number,
  timestamp: Number (Unix timestamp),
  
  // Core telemetry
  speed: Number,
  rpm: Number,
  gear: Number,
  throttle: Number,
  brake: Number,
  steer: Number,
  clutch: Number,
  
  // Engine
  fuel_remaining: Number | null,
  engine_oil_temp: Number | null,
  engine_coolant_temp: Number | null,
  engine_oil_pressure: Number | null,
  turbo_boost: Number | null,
  
  // Setup
  brake_bias: Number | null,
  front_arb: Number | null,
  rear_arb: Number | null,
  abs_level: Number | null,
  tcs_level: Number | null,
  
  // Physics
  gforce_lat: Number | null,
  gforce_long: Number | null,
  gforce_vert: Number | null,
  
  // Arrays
  tyre_temps: Array<Number>,
  brake_temps: Array<Number>,
  suspension_travel: Array<Number>
}
```

**Indexes**:
- `{ session_id: 1, lap_number: 1 }`
- `{ participant_id: 1 }`
- `{ timestamp: 1 }`

**Key Differences**:
- PMR has more engine telemetry (oil pressure, turbo boost)
- PMR has setup adjustments (ARB, ABS, TCS levels)
- PMR uses arrays for tire/brake temps and suspension
- ACC has position coordinates (X, Y, Z)
- PMR has vertical G-force

---

## Unified Schema Recommendation

For the new Electron app, we should use a **unified schema** without game prefixes:

### Proposed Collections
- `sessions` - All games
- `laps` - All games  
- `telemetry` - All games
- `participants` - All games (optional, can be embedded in sessions)

### Benefits
1. **Simpler queries**: No need to know game prefix
2. **Cross-game analysis**: Compare laps across different sims
3. **Unified UI**: One set of components for all games
4. **Game field**: Add `game: String` to identify source

### Schema Design

```javascript
// Unified Session
{
  sessionId: String (unique),
  game: String, // 'ACC', 'PMR', 'LMU', etc.
  trackName: String,
  sessionType: String,
  carModel: String,
  carClass: String,
  driverName: String,
  startTime: Date,
  endTime: Date | null,
  totalLaps: Number,
  bestLapTime: Number | null,
  weather: Object,
  notes: String,
  createdAt: Date,
  updatedAt: Date
}

// Unified Lap
{
  lapId: String (unique),
  sessionId: String,
  game: String,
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
  avgSpeed: Number,
  maxSpeed: Number,
  timestamp: Date,
  createdAt: Date
}

// Unified Telemetry
{
  sessionId: String,
  game: String,
  lapNumber: Number,
  timestamp: Number,
  lapDistPct: Number,
  
  // Motion (all games)
  speed: Number,
  rpm: Number,
  gear: Number,
  
  // Inputs (all games)
  throttle: Number,
  brake: Number,
  steering: Number,
  clutch: Number,
  
  // Physics (all games)
  gForceLat: Number,
  gForceLong: Number,
  gForceVert: Number,
  
  // Position (optional, not all games)
  positionX: Number,
  positionY: Number,
  positionZ: Number,
  
  // Car state
  fuelLevel: Number,
  waterTemp: Number,
  oilTemp: Number,
  oilPressure: Number,
  
  // Tires
  tirePressureFL: Number,
  tirePressureFR: Number,
  tirePressureRL: Number,
  tirePressureRR: Number,
  tireTempFL: Number,
  tireTempFR: Number,
  tireTempRL: Number,
  tireTempRR: Number,
  
  // Game-specific data (JSON)
  gameData: Object,
  
  createdAt: Date
}
```

## Migration Strategy

1. **Keep Archive adapters as-is** (game-prefixed collections)
2. **New Electron app uses unified schema**
3. **Create migration scripts** to convert old data if needed
4. **Adapters write to both** during transition period (optional)

## Next Steps

1. Update `electron/database/schema.js` with unified schema
2. Update repositories to use unified collections
3. Create adapter wrappers that normalize game data to unified format
4. Document game-specific field mappings in each game's `/Documents` folder

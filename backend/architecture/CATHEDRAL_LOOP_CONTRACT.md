# Cathedral Loop Contract (Sovereign Law)

This document defines the **immutable contracts** that govern how simulators integrate with the Cathedral. These are not guidelines—they are **architectural law**.

## The Canonical Loop

Every simulator must implement this exact loop:

```
Raw Telemetry
  → Adapter
    → Normalizer
      → TelemetryFrame (Cathedral Standard)
        → SessionEngine
          → SignalsEngine
            → LapScorer
              → AchievementEngine
                → RacecraftEngine
                  → HistoricalArchive
                    → Coaching / UI
```

**Contract**: No sim-specific branching is allowed beyond `Adapter` + `Normalizer`.

If anything below `TelemetryFrame` cares about "pmr vs iracing", the contract is **broken**.

---

## Layer Contracts

### 1. Adapter Contract

**Responsibility**: Raw intake only.

- **Input**: Shared memory / UDP / SDK / Moza / SimHub
- **Output**: Decoded raw objects (game-specific shape)
- **Forbidden**:
  - No scoring
  - No signals
  - No achievements
  - No racecraft
  - No UI logic

If you see "driving logic" here, it's wrong.

---

### 2. Normalizer Contract

**Responsibility**: `raw → TelemetryFrame`

**Input**: Decoded sim-specific structures

**Output**: Strict `TelemetryFrame` object:

```javascript
{
  source: 'iracing' | 'pmr' | 'acc' | ...,
  timestampSim: number,
  timestampHost: number,

  session: {
    trackName: string,
    carName: string,
    driverId: string,
    driverName: string
  },

  carState: {
    speedKph: number,
    gear: number | 'N' | 'R',
    rpm: number,
    throttle: number,  // 0.0–1.0
    brake: number,     // 0.0–1.0
    clutch: number,    // 0.0–1.0
    steeringAngle: number // degrees
  },

  position: {
    lap: number,
    lapDistPct: number, // 0.0–1.0
    coordinates: { x: number, y: number, z: number }
  },

  weather: {
    airTemp: number,
    trackTemp: number,
    rainIntensity: number
  },

  flags: {
    onTrack: boolean,
    inPits: boolean,
    isReplay: boolean,
    greenFlag: boolean,
    yellowFlag?: boolean,
    blueFlag?: boolean,
    blackFlag?: boolean
  },

  signals?: {
    braking: { pedal, raw, lockup, bias },
    throttle: { pedal, raw },
    steering: { angle, torque },
    dynamics: { speed, rpm, gear, yawRate, latAccel, longAccel },
    tyres: { LF, RF, LR, RR }
  },

  racecraft?: {
    gaps: { front, rear },
    combat: { sideBySide, overlapFront, overlapRear, inTraffic },
    pressure: 'low' | 'moderate' | 'high'
  },

  timing?: {
    currentLapTime: number,
    lastLapTime: number
  },

  hardware?: {
    source: 'moza' | 'fanatec' | ...,
    steeringAngle?: number,
    steeringVelocity?: number,
    steeringAcceleration?: number,
    throttleRaw?: number,
    brakeRaw?: number,
    clutchRaw?: number,
    gear?: number | 'N' | 'R'
  }
}
```

**Only here are sim-specific decisions allowed.**

---

### 3. SessionEngine Contract

**Responsibility**: From frames → session state

**Maintains**:
- Current lap index
- Lap start/end timestamps
- Sector boundaries
- Pit state
- Replay state
- Session resets (teleport to pits, restarts)
- Per-driver state (for multi-driver sims)

**Input**: Stream of `TelemetryFrame`s

**Output**:
- Stable lap events
- Sector events
- Corner windows (by lap + lapDistPct segments)
- "lap complete" events with timing metadata

**No sim-specific branching allowed here.**

---

### 4. SignalsEngine Contract

**Responsibility**: Corner-phase semantics

Given SessionEngine's corner windows + physics, it must build per-corner:

- **Braking signal**: onset point, peak brake, release slope, lockup/ABS
- **Rotation signal**: steering profile, yaw behavior, mid-corner speed stability
- **Exit signal**: throttle pickup point, throttle ramp, corrections

**Output shape** (conceptual):
```javascript
signal = {
  lap: number,
  cornerIndex: number,
  braking: { score, peak, smoothness, duration, … },
  rotation: { score, stability, steeringProfile, … },
  exit: { score, throttleDiscipline, corrections, … }
}
```

iRacing drives this; PMR must feed it enough clean physics/position for the same logic to work.

---

### 5. LapScorer Contract

**Responsibility**: 0–100 scoring for each lap

**Input**:
- Signals per corner
- Lap timings
- Session context (track, car, conditions)

**Output**:
- Overall lap score (0–100)
- Per-corner scores
- Per-phase scores (Braking/Rotation/Exit)

If PMR frames and signals are correct, LapScorer must work **unchanged**.

---

### 6. AchievementEngine Contract

**Responsibility**: Rituals and milestones

**Input**:
- Lap complete events
- Lap scores
- Streaks / improvements
- Consistency metrics
- Track/car metadata

**Output**:
- Triggered achievements
- Progression events
- Training plan unlocks

**No sim-specific logic.** It listens to events; if PMR is wired right, it just works.

---

### 7. RacecraftEngine Contract

**Responsibility**: Combat and traffic analysis

**Input**:
- Per-driver positions
- Gaps to ahead/behind
- Overlap (side-by-side)
- Pass/repass events

**Output**:
- Attacking vs defending phases
- Under-pressure states
- Racecraft metrics

PMR must feed a `participants + gaps` model identical in semantics to iRacing.

---

### 8. HistoricalArchive Contract

**Responsibility**: Long-term memory

**Input**:
- LapScorer outputs
- Signals
- Racecraft events
- Session metadata

**Output**:
- Persisted "skill snapshots"
- Retrievable history per driver / per track / per car

See [HISTORICAL_ARCHIVER_CONTRACT.md](./HISTORICAL_ARCHIVER_CONTRACT.md) for full specification.

---

### 9. Coaching / UI Contract

Coaching layers consume:
- Current frame
- Current signals
- Current lap score
- Driver profile

If upstream contracts are satisfied, coaching is **sim-agnostic**.

---

## Implementation Sequence

For PMR (or any new sim):

1. **Adapter + Normalizer** → produce correct `TelemetryFrame` shape
2. Ensure **SessionEngine** runs unmodified
3. Confirm **Signals** are produced (no sim-branches)
4. Confirm **LapScorer** scores PMR laps without PMR-specific code
5. Confirm **Achievements** trigger naturally
6. Wire **Racecraft** once participants/gaps are mapped
7. Hook into **HistoricalArchive** via `LapCompleted` events
8. Verify **Replay** does not pollute history
9. Verify **Flags** behave same as iRacing under equivalent conditions

**If any layer needs to know "this is PMR", the contract is broken and the issue belongs in the Normalizer, not downstream.**

# Cathedral Integration Playbook

**The Constitution for Adding a New Simulator**

This document defines the **sovereign law** for integrating a new racing simulator into the Cathedral. Any sim that does not satisfy these contracts is not a citizen—it is a visitor.

---

## The Six Sovereign Sims

The Cathedral recognizes **six and only six** racing simulators as first-class citizens:

1. **iRacing** - The gold reference
2. **Project Motor Racing (PMR)** - Contract-verified ✅
3. **Assetto Corsa Competizione (ACC)** - Pending
4. **Assetto Corsa Evo (AC Evo)** - Pending
5. **Le Mans Ultimate (LMU)** - Pending
6. **Rennsport** - Pending

**Law**: Only these six sims may be integrated. Any new sim must be approved and must satisfy the full Cathedral Loop Contract.

---

## The Cathedral Loop Contract (10 Layers)

Every sim must implement this exact loop:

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

---

## Layer Contracts

### 1. Adapter Contract

**Responsibility**: Raw intake only.

**Forbidden**:
- No scoring
- No signals
- No achievements
- No racecraft
- No UI logic

**Output**: Decoded raw objects (game-specific shape)

---

### 2. Normalizer Contract

**Responsibility**: `raw → TelemetryFrame`

**Required Fields**:
```javascript
{
  source: 'iracing' | 'pmr' | 'acc' | 'ac_evo' | 'lmu' | 'rennsport',
  timestampSim: number,
  timestampHost: number,
  session: { trackName, carName, driverId, driverName },
  carState: { speedKph, gear, rpm, throttle, brake, clutch, steeringAngle },
  position: { lap, lapDistPct, coordinates },
  weather: { airTemp, trackTemp, rainIntensity },
  flags: { onTrack, inPits, isReplay, greenFlag, yellowFlag, blueFlag, blackFlag },
  signals: { braking, throttle, steering, dynamics, tyres },
  racecraft: { gaps, combat, pressure },
  timing: { currentLapTime, lastLapTime }
}
```

**Only here are sim-specific decisions allowed.**

---

### 3. SessionEngine Contract

**Responsibility**: From frames → session state

**Invariants**:
- Lap numbers must be monotonic
- Session resets must be detected
- Pit entry/exit must be tracked
- Replay frames must be rejected
- Multi-driver indexing must be unified

**No sim-specific branching allowed.**

---

### 4. Signals Contract

**Responsibility**: Corner-phase semantics

**Required Signals**:
- Braking (onset, peak, release, lockup)
- Rotation (steering profile, yaw behavior)
- Exit (throttle pickup, ramp, corrections)

**Output**: Per-corner signal profiles for LapScorer

---

### 5. LapScorer Contract

**Responsibility**: 0–100 scoring for each lap

**Required Scores**:
- Overall (0–100)
- Braking (0–100)
- Rotation (0–100)
- Exit (0–100)
- Consistency (0–100)

**No sim-specific logic allowed.**

---

### 6. Achievement Contract

**Responsibility**: Rituals and milestones

**Triggers**:
- Lap complete events
- Lap scores
- Streaks / improvements
- Consistency metrics

**No sim-specific logic allowed.**

---

### 7. Racecraft Contract

**Responsibility**: Combat and traffic analysis

**Required Data**:
- Per-driver positions
- Gaps to ahead/behind
- Overlap (side-by-side)
- Pass/repass events

**Output**: Attacking vs defending classification

---

### 8. Replay Contract

**Responsibility**: Isolate replay from history

**Detection**: `flags.isReplay` must be set correctly

**Behavior**:
- SessionEngine must not score replay laps
- Achievements must not trigger during replay
- Historical Archive must not store replay laps

**This is the firewall that protects history.**

---

### 9. Flag Mapping Contract

**Responsibility**: Normalize flags to Cathedral schema

**Required Flags**:
```javascript
{
  greenFlag: boolean,
  yellowFlag: boolean,
  blueFlag: boolean,
  blackFlag: boolean,
  whiteFlag: boolean,
  checkeredFlag: boolean,
  meatballFlag: boolean
}
```

**Downstream**: Racecraft and Coaching consume these flags

---

### 10. Historical Archiver Contract

**Responsibility**: Long-term memory

**Required Storage**:
- Lap summaries (lapNumber, lapTime, scores)
- Full signal buffers (per-frame braking/throttle/steering/dynamics/tyres)
- Session metadata (sessionId, source, track, car)
- Driver registry (driverId, displayName)

**No sim-specific logic allowed.**

---

## The PMR Blueprint (The Proven Pattern)

PMR is the **reference implementation** for all future sims. Study these files:

1. **Adapter**: [pmr-adapter.cjs](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/PMR/adapter/standard/pmr-adapter.cjs)
2. **Normalizer**: [pmr-normalizer.cjs](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/PMR/adapter/pmr-normalizer.cjs)
3. **Replay Detection**: Time-based inference + session restart detection
4. **Flag Mapping**: Bitmask → Cathedral schema
5. **Signals**: Full semantic mapping (braking, dynamics, tyres)
6. **Racecraft**: Real-time gap calculation via participant tracking

**Key Insight**: PMR has **zero special-casing** in SessionEngine, LapScorer, Achievements, or Racecraft.

---

## The Integration Ritual (Step-by-Step)

Follow this sequence **exactly**:

### Phase 1: Adapter + Normalizer
1. Create `[sim]/adapter/[sim]-adapter.cjs`
2. Decode raw telemetry packets
3. Create `[sim]/adapter/[sim]-normalizer.cjs`
4. Map raw → `TelemetryFrame`
5. Verify all required fields are populated

### Phase 2: SessionEngine Integration
6. Wire adapter to SessionEngine
7. Verify lap boundaries are detected
8. Verify session resets are handled
9. Verify pit entry/exit is tracked

### Phase 3: Replay Contract
10. Implement replay detection in Normalizer
11. Set `flags.isReplay` correctly
12. Verify SessionEngine rejects replay frames

### Phase 4: Flag Mapping
13. Map sim flags → Cathedral schema
14. Verify racecraft responds to flags
15. Verify coaching responds to flags

### Phase 5: Signals + Scoring
16. Implement semantic signal mapping
17. Verify LapScorer produces 0-100 scores
18. Verify scores are non-zero for live laps

### Phase 6: Achievements + Racecraft
19. Verify achievements trigger naturally
20. Verify racecraft gaps are calculated
21. Verify combat classification works

### Phase 7: Historical Archiver
22. Verify laps are stored in `cathedral_laps`
23. Verify signals are stored in `cathedral_signals`
24. Verify no replay laps are archived

---

## The Verification Checklist

Use [PMR_LOOP_PARITY_CHECKLIST.md](file:///c:/Users/danym/.gemini/antigravity/brain/f0435eb2-081c-4ed9-8646-6f41cac98089/PMR_LOOP_PARITY_CHECKLIST.md) as the canonical verification template.

**Merge Gate**: A sim is not sovereign until **all** checklist items pass.

---

## Common Pitfalls & How to Avoid Them

### ❌ Misaligned Lap Boundaries
**Problem**: Lap number increments don't match `lapDistPct` wraps  
**Solution**: Use PMR's dual detection (lap number + lapDistPct wrap)

### ❌ Incorrect Replay Detection
**Problem**: Replay laps pollute history  
**Solution**: Implement time-based inference + session restart detection

### ❌ Missing Flag Mapping
**Problem**: Racecraft/coaching behave incorrectly  
**Solution**: Map all flags in Normalizer, never downstream

### ❌ Incorrect Throttle/Brake Scaling
**Problem**: Signals are out of range (not 0.0–1.0)  
**Solution**: Normalize in Normalizer, verify with LapScorer

### ❌ Wrong Gear Semantics
**Problem**: Gear is string when it should be number  
**Solution**: Standardize to `number | 'N' | 'R'`

### ❌ Missing Driver Identity
**Problem**: Laps can't be attributed to drivers  
**Solution**: Always populate `session.driverId` and `session.driverName`

### ❌ SessionEngine Drift
**Problem**: Adding `if (source === 'sim')` branches  
**Solution**: Fix the Normalizer, never the SessionEngine

### ❌ Storing Replay Laps
**Problem**: Historical archive is corrupted  
**Solution**: Implement replay firewall in SessionEngine

### ❌ Sim-Specific Hacks
**Problem**: Breaking the Cathedral's sovereignty  
**Solution**: If you need special logic, it belongs in the Normalizer

---

## Sovereign Compliance

A sim is **sovereign** when:

✅ It produces valid `TelemetryFrame`s  
✅ SessionEngine processes it without branching  
✅ LapScorer produces 0-100 scores  
✅ Achievements trigger naturally  
✅ Racecraft classifies correctly  
✅ Replay laps are isolated  
✅ Flags are normalized  
✅ Full signal buffers are archived  
✅ No sim-specific logic exists in core engines  

**From the Cathedral's perspective, it is indistinguishable from iRacing.**

---

## References

- [Cathedral Loop Contract](./CATHEDRAL_LOOP_CONTRACT.md)
- [Historical Archiver Contract](./HISTORICAL_ARCHIVER_CONTRACT.md)
- [SessionEngine Invariants](./SESSION_ENGINE_INVARIANTS.md)
- [Replay Contract](./REPLAY_CONTRACT.md)
- [Flag Mapping Schema](./FLAG_MAPPING_SCHEMA.md)
- [PMR Loop Parity Checklist](../../../.gemini/antigravity/brain/f0435eb2-081c-4ed9-8646-6f41cac98089/PMR_LOOP_PARITY_CHECKLIST.md)

---

**The Cathedral is sovereign. The contracts are law. Obey them.**

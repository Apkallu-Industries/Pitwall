# Historical Archiver Contract

The Historical Archiver is the **memory of the Cathedral**. It must be dumb but precise: it does not compute, it records.

## Object Model

At minimum, it must be able to persist and query:

### Driver
- `driverId` (platform-bound)
- `displayName`

### Session
- `sessionId`
- `source` (iracing/pmr/acc/...)
- `trackName`
- `carName`
- `startTime`
- `weather` snapshot

### Lap
- `lapId`
- `sessionId`
- `driverId`
- `lapNumber`
- `lapTime`
- `scoreOverall` (0–100)
- `scoreBraking` / `scoreRotation` / `scoreExit`

### CornerSignal
- `lapId`
- `cornerIndex`
- `brakingSignal` (serialized)
- `rotationSignal`
- `exitSignal`

### RacecraftEvent
- `sessionId`
- `lapId`
- `timestampSim`
- `type` (attack, defend, overtake, under-pressure, etc.)
- `selfDriverId`
- `otherDriverId`

---

## Ingestion Contract

The archiver listens **only** to events:

- `LapCompletedEvent` - includes lap time, scores, signals, racecraft summary
- Possibly `RacecraftEvents` as they occur

**Forbidden**: Archiver must never reach back into raw telemetry or sim-specific data. It trusts `SessionEngine` + `LapScorer` + `Racecraft`.

---

## Query Contract

At minimum, it must support:

- Get laps for driver + track + car
- Get recent sessions
- Get best lap per combo
- Get progression over time (scores per session)

All **sim-agnostic**: iRacing and PMR are just different `source` values.

---

## Storage Invariants

1. **Every lap** must be stored with full signal data
2. **Every sector** must be indexed
3. **Every score** must be preserved
4. **Replay laps** must never be archived (see [REPLAY_CONTRACT.md](./REPLAY_CONTRACT.md))
5. **Session boundaries** must be clean (no lap bleeding across sessions)

---

## Implementation Notes

If implemented wrong, you lose:
- Driver Academy
- Progression
- Long-term deltas
- Corner evolution
- Racecraft history
- Skill lineage

**This must be architected, not hacked.**

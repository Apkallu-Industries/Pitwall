# Replay Contract Specification

Replay is **poison to history** if mishandled. The Replay Contract exists to protect the archive.

## 1. Replay Detection Contract

### 1.1 Definition
`flags.isReplay` in `TelemetryFrame` must mean:
- `true` = the sim is currently playing back a recorded state, **not live driving**
- `false` = **live driving**

### 1.2 Detection Methods
If a sim doesn't expose replay state, the Normalizer must infer from:
- Time going backwards while `carState` changes in non-reset ways
- Sim-provided replay flags

**Inference must be conservative**: better to mark "live as live" than replay incorrectly.

---

## 2. Replay Behavior Invariants

### 2.1 When `isReplay === true`

SessionEngine **must not**:
- Increment "real laps"
- Update historical laps
- Feed LapScorer with real scoring
- Trigger achievements
- Write to Historical Archive

### 2.2 Allowed Behavior
Instead:
- Replay may be used for **visualization only**
- Optional: an explicit "replay analysis" mode can exist, but it is **distinct** from standard history

---

## 3. Transition Invariants

### 3.1 Replay → Live
When switching from replay → live:
- Current replay context must be **discarded**
- Next live `TelemetryFrame` starts a **fresh live timeline**
- **No replay data may be merged into live history**

---

## Consequences of Breaking This Contract

If PMR's `isReplay` is wrong:
- SessionEngine will misclassify laps
- Historical archive will store garbage
- Achievements will fire incorrectly
- Coaching will activate during replays
- Racecraft will misfire

**This must be done with precision.**

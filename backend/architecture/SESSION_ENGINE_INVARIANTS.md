# SessionEngine Invariant Specification

These are the **sacred laws** of the Cathedral. If broken, the entire loop collapses.

## 1. Lap Invariants

### 1.1 Monotonicity
- Lap numbers must be **monotonic** per driver within a continuous session
- Lap boundaries must be inferred by either:
  - Lap number increment, OR
  - `lapDistPct` wrap (e.g. near 1 → near 0)

### 1.2 Stability
- `LapTime` for a completed lap must be **stable** and not retroactively changed
- If a sim's raw behavior is weird, the **Normalizer compensates**
- SessionEngine doesn't hack per sim

---

## 2. Session Reset Invariants

### 2.1 Reset Detection
A session reset is when:
- Sim time jumps backwards, OR
- Lap number resets to 0/1 unexpectedly, OR
- Track/car identity changes

### 2.2 Reset Behavior
When this happens:
- Current open lap must be **discarded or finalized as invalid**
- History for that `sessionId` **closes**
- A new session context is **started**

**No lap from one session may bleed into another.**

---

## 3. Multi-Driver Indexing Invariants

### 3.1 Identity Stability
For sims that expose multiple participants:
- Every frame must include a stable `driverId` and `driverName` for the local driver
- If opponents are supported at telemetry level, a consistent `driverId` per opponent must be tracked

### 3.2 Per-Driver State
SessionEngine must maintain a per-driver map:
- Current lap number
- Current `lapDistPct`
- Current gaps (via Racecraft layer)

**No "magic indexes" tied to sim-specific internals are allowed beyond the Normalizer.**

---

## 4. Delta Smoothing Invariants

Deltas (gap to best, gap to opponent, etc.) must:
- Change **smoothly** over time
- Never jump unless forced by a session reset or teleport
- Use a **consistent smoothing kernel** (e.g. EMA over N frames)

iRacing's delta behavior is the reference; PMR must normalize to match **feel**, not raw values.

---

## 5. Corner Segmentation Invariants

### 5.1 Definition
Corners are defined by:
- Threshold behaviors in steering angle + `lapDistPct`
- Possibly track-specific maps (later)

### 5.2 Invariants
- A corner must have **one** Braking → Rotation → Exit sequence
- Overlapping corners must be consistently segmented (no "double braking" unless intended)
- Corner indices must be **stable** across laps for the same track

**The same segmentation logic must work for all sims, given clean TelemetryFrames.**

---

## Consequences of Breaking These Invariants

If these are wrong, everything downstream collapses:
- Lap scoring
- Achievements
- Racecraft
- Replay sync
- Historical storage
- Coaching timing

**These invariants are sacred.**

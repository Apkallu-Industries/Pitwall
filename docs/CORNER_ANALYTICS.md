# Corner Analytics System

## Overview

The Corner Analytics system provides per-corner telemetry metrics for supported tracks (currently Monza). It computes entry, apex, and exit speeds, track times, and scores corners against session bests to identify improvement opportunities.

## Architecture

### Data Flow

``` text
SessionEngine (lap completion)
  → CornerAnalyzer.computeCornerMetrics()
  → telemetry:corners event (backendEmitter)
  → router.cjs (validates payload)
  → Electron main process (broadcasts to renderer)
  → useIRacingSession hook (exposes lastCorners)
  → CornerAnalyticsPanel (sorted UI cards)
```

### Key Components

- **CornerAnalyzer.cjs**: Core metrics computation (entry/apex/exit speeds, time, score, braking/throttle points)
- **corner-maps/monza.cjs**: Static LapDistPct windows for Monza's 11 corners
- **CornerPayloadValidator.cjs**: Schema validation for telemetry:corners payloads
- **CornerAnalyticsPanel.jsx**: React UI component displaying sorted corner cards
- **SessionEngine.cjs**: Triggers corner analysis on lap completion and maintains session bests

## Corner Map Format

Corner maps define LapDistPct windows for each corner segment. Example (Monza):

```javascript
[
  { 
    id: 'T1-T2', 
    name: 'Rettifilo chicane', 
    startPct: 0.98, 
    endPct: 0.06, 
    wrap: true,  // Crosses 100% → 0%
    notes: 'Heavy braking; crosses finish line' 
  },
  { 
    id: 'T3', 
    name: 'Curva Grande', 
    startPct: 0.06, 
    endPct: 0.16, 
    wrap: false, 
    notes: 'Fast right; exit speed matters' 
  },
  // ... more corners
]
```

### Wrap Handling

Corners crossing the lap start/finish line (e.g., Rettifilo at Monza) have `wrap: true`. The frame matching logic treats such segments as two ranges: `[startPct, 1.0]` and `[0.0, endPct]`.

## Payload Schema

### telemetry:corners

Emitted on lap completion when clean telemetry frames are available.

```typescript
{
  sessionId: string;      // Unique session identifier
  lapNumber: number;      // 1-based lap index
  corners: Array<{
    id: string;           // Corner ID from map (e.g., 'T1-T2')
    name: string;         // Display name (e.g., 'Rettifilo chicane')
    timeMs: number;       // Time through corner (ms)
    entrySpeed: number;   // Avg speed in first 20% of segment (km/h)
    apexSpeed: number;    // Minimum speed in segment (km/h)
    exitSpeed: number;    // Avg speed in last 20% of segment (km/h)
    score: number;        // 0-100 score vs session best (100 = best)
    deltaMs: number|null; // Delta vs session best (ms, null if first lap)
    brakingStartPct: number|null;   // LapDistPct where braking starts
    throttleOnPct: number|null;     // LapDistPct where throttle resumes
  }>;
}
```

**Validation**: Router validates all payloads via `CornerPayloadValidator.cjs` before forwarding to renderer. Invalid payloads are logged and dropped.

## Metrics Computation

### Entry/Apex/Exit Speeds

- **Entry**: Average speed of first 20% of frames in corner segment
- **Apex**: Minimum speed across all frames in segment
- **Exit**: Average speed of last 20% of frames in segment

### Time Calculation

Summed delta-time (`timestampSim`) across all frames in segment. Fallback: `0.016s` per frame if timestamps unavailable.

### Score & Delta

- **Score**: `(bestTimeMs / currentTimeMs) * 100`, clamped to 0–100
- **Delta**: `currentTimeMs - bestTimeMs` (negative = faster than best)

First lap sets baseline (score = 100, delta = null).

### Braking & Throttle Points

- **Braking Start**: First frame where `brake > 0.05`
- **Throttle On**: First frame after entry zone where `throttle > 0.05`

## Configuration

### Tunable Parameters (future)

Planned config file for:

- Brake/throttle detection thresholds (default: 0.05)
- Entry/exit zone percentages (default: 20%)
- Scoring weights (time vs speed components)
- Minimum clean frames per corner (default: 3)

### Track Support

Currently: **Monza only**. To add new tracks:

1. Create new corner map in `shared/services/corner-maps/<track>.cjs`
2. Update `selectCornerMap()` in `CornerAnalyzer.cjs`
3. Run auto-derive pass (future) to refine windows from clean laps

## UI Behavior

### CornerAnalyticsPanel

- **Sorting**: Lowest score first (biggest improvement opportunity)
- **Buffer**: Rolling 10-lap window per session+driver
- **Debounce**: Updates throttled to 500ms to prevent UI thrash
- **Display**: Shows entry/apex/exit speeds, score badge, delta vs best, and corner time

### Insufficient Data

Panel shows "Complete a lap to see corner data" when:

- No telemetry received yet
- No clean laps (all frames filtered by replay/pit/offTrack checks)
- Corner map not available for current track

## Testing

### Unit Tests

- `tests/CornerAnalyzer.test.cjs`: Wrap matching, slicing, metrics, best tracking
- `tests/CornerPayloadValidator.test.cjs`: Schema validation coverage

Run: `npm test` (if Jest configured) or manually via Node.

### Integration Tests (future)

- SessionEngine emits `telemetry:corners` after lap completion
- Router forwards payload to renderer unchanged
- Hook exposes `lastCorners` to React components

## Refinement Workflow

### Current: Static Windows

Monza map uses coarse LapDistPct windows suitable for typical lines. May include overlap/gaps.

### Future: Auto-Derive

1. Filter clean laps (onTrack, !inPits, !isReplay)
2. Detect corner centers via speed/steering local extrema
3. Cluster centers across laps (DBSCAN, eps=0.8% LapDistPct)
4. Set `startPct = min(cluster) - 1%`, `endPct = max(cluster) + 1%`
5. Validate: require N clusters matching expected corner count
6. Update map and commit refined windows

Parameters:

- Smoothing window: 3–5 frames
- DBSCAN eps: 0.8% LapDistPct
- Cluster minSamples: 3 laps
- Expansion margin: ±1.0%

## Diagnostics (future)

Planned `diagnostics:corners` event when:

- Corner has < minCleanLaps data
- Overlapping windows exceed threshold
- Track unsupported but analysis attempted

## Version History

- **v1.0.0**: Initial release with Monza static map, schema validation, UI wiring, and tests

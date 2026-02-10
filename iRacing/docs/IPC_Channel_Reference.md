# IPC Channel Reference — iRacing Telemetry Pipeline

**Date:** 2026-02-10  
**Updated for:** Phase 2C Coaching Integration

---

## Channel Flow

```
Backend Worker          Main Process            Renderer
────────────────        ──────────────          ────────
parentPort              backend.on('message')   ipcRenderer
  .postMessage()  ───►  broadcastToRenderers()  .on(channel)
  { type, data }            ───►                  ───►
                        webContents.send()      window.electronAPI.*
```

---

## iRacing-Specific Channels

### Telemetry

| Backend type               | Relay channel             | Preload API                       |
|----------------------------|---------------------------|-----------------------------------|
| `telemetry:frame`          | `iracing:telemetryFrame`  | `liveTelemetry.onFrame(…)`        |
| `telemetry:sessionContext`  | `iracing:sessionContext`  | `liveTelemetry.onContext(…)`      |
| `telemetry:lapCompleted`   | `iracing:lapComplete`     | `iracing.onLapComplete(cb)`       |
| `telemetry:corners`        | `iracing:corners`         | `iracing.onCorners(cb)`           |
| `telemetry:ffb:clipping`   | `iracing:ffb:clipping`    | `iracing.onFFBClipping(cb)`       |

### Corner Analytics

| Backend type                  | Relay channel                | Preload API                        |
|-------------------------------|------------------------------|------------------------------------||
| `iracing:cornerPerformance`   | `iracing:cornerPerformance`  | `iracing.onCornerPerformance(cb)`  |
| **`iracing:cornerTimelines`** | **`iracing:cornerTimelines`**| **`iracing.onCornerTimelines(cb)`**|
| **`iracing:coachingHooks`**   | **`iracing:coachingHooks`**  | **`iracing.onCoachingHooks(cb)`**  |

### Driver / Analysis

| Backend type                | Relay channel                     | Preload API                              |
|-----------------------------|-----------------------------------|------------------------------------------|
| `driver:updated`            | `iracing:driverUpdated`           | `iracing.onDriverUpdated(cb)`            |
| `driver:skillUpdated`       | `iracing:driverSkillUpdated`      | `iracing.onDriverSkillUpdated(cb)`       |
| `driver:progressionUpdate`  | `iracing:driverProgressionUpdated`| `iracing.onDriverProgressionUpdated(cb)` |
| `analysis:setupResult`      | `iracing:analysisUpdated`         | `iracing.onAnalysisUpdated(cb)`          |

**Bold** = Added in Phase 2C

---

## Valid Channels Allowlist

The preload `on()` generic listener validates against a `validChannels` array. New channels must be added to both:
1. The `iracing: { ... }` block (dedicated subscription methods)
2. The `validChannels` array (for generic `on()` usage)

---

## Payload Shapes

### `iracing:cornerTimelines`
```js
{
  sessionId: 'abc123',
  lapNumber: 5,
  timelines: [
    {
      cornerNumber: 1,
      cornerID: 'T1',
      cornerType: 'HAIRPIN',
      metrics: { importanceScore, speedLoss, entrySpeed, apexSpeed, exitSpeed, ... },
      phases: { confidence, braking, apex, exit, approach, departure },
      fingerprint: { brakingSmootness, steeringPrecision, lineOptimality, carrySpeed, efficiency }
    },
    // ... one per corner
  ]
}
```

### `iracing:coachingHooks`
```js
{
  sessionId: 'abc123',
  lapNumber: 5,
  hooks: [
    {
      cornerNumber: 3,
      cornerType: 'HAIRPIN',
      importance: 72.5,
      coachingValue: 48.3,
      confidenceScore: 0.85,
      brakePoint: { brakingForce, brakingStyle, trailBrakingDepth, hasTrailBraking, efficiency, ... },
      apex: { apexType, offsetDirection, lineOptimality, speedKph, ... },
      exit: { exitStyle, speedRecoveryKph, speedRecoveryPct, timeOptimality, ... },
      quickTip: "Corner 3: Running wide at apex. Tighten line for better exit speed.",
      _cornerID: 'T3'
    },
    // ... sorted by coachingValue, top 10
  ]
}
```

---

## Hook Consumption

In `useIracingTelemetry.js`:
- `cornerTimelines` stored as `{ [cornerID]: CornerTimeline }` map for O(1) lookup
- `coachingHooks` stored as `{ [cornerID]: CoachingHook }` map for O(1) lookup
- Both reset to `null` on session change
- Both passed through `SovereignShell → CornerAnalyticsPanel → SectorCornerTabs → CornerDeepDive`

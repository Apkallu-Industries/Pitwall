# Phase 2C — Coaching Integration Pipeline

**Date:** 2026-02-10  
**Author:** Sovereign Architecture (AI-assisted)  
**Status:** Implemented — awaiting live data validation

---

## Overview

Phase 2C completes the Corner Deep Dive data pipeline by wiring
**CornerTimelines** (Layer 3) and **CoachingHooks** (Layer 4) from the
backend's corner detection engine through to the React UI. This enables the
Deep Dive panel to show micro-telemetry traces, fingerprint radar charts,
brake/apex/exit coaching insights, and quickTip coaching sentences.

---

## Architecture: The Complete Data Spine

```
Backend (lap completes)
  │
  ├── corner-detector.cjs ──► CornerTimeline objects
  │                              │
  ├── coaching-hooks.cjs ──────► CoachingHook objects (sorted by coachingValue)
  │                              │
  └── SessionEngine.cjs ────────┤
        │                        │
        ├── backendEmitter.emit('corner:timelines', { timelines })
        └── backendEmitter.emit('corner:coachingHooks', { hooks })
              │
              ▼
        router.cjs
        ├── postMessage({ type: 'iracing:cornerTimelines' })
        └── postMessage({ type: 'iracing:coachingHooks' })
              │
              ▼
        main.cjs (relay)
        ├── broadcastToRenderers('iracing:cornerTimelines', data)
        └── broadcastToRenderers('iracing:coachingHooks', data)
              │
              ▼
        preload.cjs (IPC bridge)
        ├── electronAPI.iracing.onCornerTimelines(cb)
        └── electronAPI.iracing.onCoachingHooks(cb)
              │
              ▼
        useIracingTelemetry.js (React hook)
        ├── cornerTimelines state (Map keyed by cornerID)
        └── coachingHooks state (Map keyed by cornerID)
              │
              ▼
        SovereignShell.jsx (destructure + pass)
              │
              ▼
        CornerAnalyticsPanel.jsx (accept + forward)
              │
              ▼
        SectorCornerTabs.jsx (already wired — resolves per-corner)
              │
              ▼
        CornerDeepDive.jsx (already renders all 4 layers)
```

---

## Files Modified

### 1. `electron/preload.cjs`
- **Added:** `onCornerTimelines(callback)` — subscribes to `iracing:cornerTimelines` IPC channel
- **Added:** `onCoachingHooks(callback)` — subscribes to `iracing:coachingHooks` IPC channel
- **Added:** Both channels to the `validChannels` allowlist for the generic `on()` listener

### 2. `electron/main.cjs`
- **Added:** Relay for `iracing:cornerPerformance` (was missing — silent drop bug fixed)
- **Added:** Relay for `iracing:cornerTimelines` → `broadcastToRenderers`
- **Added:** Relay for `iracing:coachingHooks` → `broadcastToRenderers`
- Diagnostic logging for both new channels

### 3. `backend/router.cjs`
- **Added:** `emitter.on('corner:timelines')` → `postMessage({ type: 'iracing:cornerTimelines' })`
- **Added:** `emitter.on('corner:coachingHooks')` → `postMessage({ type: 'iracing:coachingHooks' })`

### 4. `shared/services/SessionEngine.cjs`
- **Added:** After `telemetry:corners` emission for a completed lap:
  - Builds lightweight `CornerTimeline` objects from corner analysis data
  - Calls `extractCoachingHooks()` from `coaching-hooks.cjs`
  - Emits `corner:timelines` with timeline map
  - Emits `corner:coachingHooks` with sorted coaching hooks (top 10)
- Wrapped in try/catch for graceful degradation if coaching module has issues

### 5. `src/sims/iRacing/hooks/useIracingTelemetry.js`
- **Added state:** `cornerTimelines` (default `null`) — stored as `{ [cornerID]: CornerTimeline }` map
- **Added state:** `coachingHooks` (default `null`) — stored as `{ [cornerID]: CoachingHook }` map
- **Added subscriptions:** `onCornerTimelines` and `onCoachingHooks` with O(1) map construction
- **Added to return object:** Both new state values
- **Session reset:** Both cleared on session change

### 6. `src/sims/iRacing/SovereignShell.jsx`
- **Destructured:** `cornerTimelines` and `coachingHooks` from `useIracingTelemetry()`
- **Passed to:** `<CornerAnalyticsPanel cornerTimelines={...} coachingHooks={...} />`

### 7. `src/sims/iRacing/widgets/CornerAnalyticsPanel.jsx`
- **Added props:** `cornerTimelines = null`, `coachingHooks = null`
- **Forward to:** `<SectorCornerTabs cornerTimelines={...} coachingHooks={...} />`

### 8. `src/sims/iRacing/utils/cornerPerformanceAdapter.ts`
- **Enriched `CornerPerformance` interface:** Added optional `score` breakdown (`optimization`, `stability`, `exit`) and `opportunity` data (`timeLossMs`, `exitDeltaKph`, `straightLength`)
- **Enriched `BackendCornerPayload`:** Added optional `scoreBreakdown` and `opportunity` fields
- **Mapping function:** Carries enriched fields when present from backend

---

## Data Shapes

### CornerTimeline (Layer 3)
Stored in `cornerTimelines[cornerID]`:
```js
{
  cornerNumber: 3,
  cornerID: 'T3',
  cornerType: 'HAIRPIN',
  metrics: {
    importanceScore, speedLoss, entrySpeed, apexSpeed, exitSpeed,
    minSpeed, brakingDistance, brakingForce, lineOptimality,
    lineDeviation, timeOptimality, brakingEfficiency, riskLevel
  },
  phases: {
    confidence, braking, apex, exit, approach, departure
  },
  fingerprint: {
    brakingSmootness, steeringPrecision, lineOptimality,
    carrySpeed, efficiency, exitPriority
  }
}
```

### CoachingHook (Layer 4)
Stored in `coachingHooks[cornerID]`:
```js
{
  cornerNumber: 3,
  cornerType: 'HAIRPIN',
  importance: 72.5,
  coachingValue: 48.3,
  confidenceScore: 0.85,
  brakePoint: {
    trackPositionKm, distanceM, entrySpeedKph, targetSpeedKph,
    speedReductionKph, brakingForce, brakingStyle,
    trailBrakingDepth, hasTrailBraking, efficiency
  },
  apex: {
    trackPositionKm, speedKph, minSpeedKph, lateralOffsetM,
    lineOptimality, apexType, offsetDirection, confidence
  },
  exit: {
    trackPositionKm, exitSpeedKph, speedRecoveryKph,
    speedRecoveryPct, exitPriority, exitStyle,
    energyLossKJ, timeOptimality
  },
  quickTip: "Corner 3: Running wide at apex. Tighten line for better exit speed.",
  _cornerID: 'T3'
}
```

---

## What Lights Up in CornerDeepDive

| Layer | Component | Data Source | Status |
|-------|-----------|-------------|--------|
| **L1** Card | Speed triplet, score, delta, type | `corner` prop (cornerCards) | ✅ Always available |
| **L2** Performance | Phase bars, opportunity badge | `performance` prop (cornerPerformances) | ✅ Enriched adapter |
| **L3** Timeline | MicroTelemetry sparklines, FingerprintRadar | `timeline` prop (cornerTimelines) | ✅ Now wired |
| **L4** Coaching | InsightBlock ×3, quickTip sentence | `coaching` prop (coachingHooks) | ✅ Now wired |

The **DataDot** indicators at the bottom of CornerDeepDive will now show green for all 4 layers when data flows.

---

## Bug Fix: Missing cornerPerformance Relay

During this work, a silent bug was discovered and fixed:
- `backend/router.cjs` emitted `iracing:cornerPerformance` via `postMessage`
- `electron/main.cjs` had **no relay branch** for this message type
- Messages were silently dropped by the catch-all handler
- **Fix:** Added `else if (msg.type === 'iracing:cornerPerformance')` relay branch

This means real-time per-corner Stage 3 scoring (entry/apex/exit scores as you drive through each corner) now reaches the UI for the first time.

---

## Graceful Degradation

All additions are designed to degrade gracefully:
- If `coaching-hooks.cjs` throws, the error is caught and logged — no crash
- If IPC channels never fire, `cornerTimelines` and `coachingHooks` remain `null`
- `SectorCornerTabs` already handles `null` with optional chaining
- `CornerDeepDive` renders available layers and greys out unavailable ones
- `DataDot` indicators show which layers are active

---

## Next Steps (Phase 2C+)

1. **Enrich fingerprint data** — Currently using heuristic values. Multi-lap accumulation will improve radar chart accuracy.
2. **Voice bridge** — Wire `coaching-hooks.cjs` quickTips to `electronAPI.coaching.onPitChiefMessage` for Pit Chief voice callouts.
3. **Opportunity Stack** — Add a "Fix Next" component to SectorCornerTabs showing top-3 corners by `coachingValue`.
4. **Unify CornerSurgeryPanel** — Replace ad-hoc coaching in PitCanopy with canonical `coaching-hooks.cjs` output.
5. **Phase 3: Predictive Callouts** — Use coaching hooks to trigger "brake in 100m" voice warnings before corner entry.

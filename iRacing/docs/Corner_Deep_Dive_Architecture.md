# Corner Deep Dive — 4-Layer Architecture

**Date:** 2026-02-10  
**Component:** `src/sims/iRacing/widgets/CornerDeepDive.jsx`

---

## Purpose

CornerDeepDive is the "surgery panel" for a single corner. When a driver clicks
a corner pin on the track map, heatmap, or grid, this panel opens and shows
everything we know about that corner — from basic metrics to coaching insights.

It uses a **4-layer graceful degradation** pattern: each layer renders
independently, and the panel shows whatever data is available while
greying out what isn't.

---

## The 4 Layers

### Layer 1 — Corner Card (always available)
- **Source:** `corner` prop (from `cornerCards` mapped in CornerAnalyticsPanel)
- **Data:** id, name, score, entrySpeed, apexSpeed, exitSpeed, deltaMs, timeMs, type
- **UI:** Header with corner name + type icon, speed triplet, delta badge, overall score

### Layer 2 — CornerPerformance (available after Stage 3 scoring)
- **Source:** `performance` prop (from `cornerPerformances` via adapter)
- **Data:** score.{optimization, stability, exit, overall}, opportunity.{timeLossMs, exitDeltaKph, straightLength}
- **UI:** Phase breakdown bars (APEX / STABILITY / EXIT), difficulty badge, risk badge, opportunity tooltip

### Layer 3 — CornerTimeline (available after corner-detector processes lap)
- **Source:** `timeline` prop (from `cornerTimelines` map)
- **Data:** phases.{braking, turnIn, apex, exit}, fingerprint.{brakingSmoothness, steeringPrecision, lineOptimality, carrySpeed, efficiency}, telemetry.{speed[], brake[], throttle[]}
- **UI:** MicroTelemetry sparklines (speed/brake/throttle traces), phase duration markers, FingerprintRadar (5-dimension radar chart)

### Layer 4 — CoachingHook (available after coaching-hooks processes timelines)
- **Source:** `coaching` prop (from `coachingHooks` map)
- **Data:** brakePoint.{brakingForce, trailBrakingDepth, brakingStyle, efficiency}, apex.{apexType, offsetDirection, lineOptimality}, exit.{exitStyle, speedRecoveryKph, timeOptimality}, quickTip
- **UI:** InsightBlock ×3 (brake/apex/exit cards), coaching tip sentence with amber highlight

---

## DataDot Status Indicators

At the bottom of the panel, 4 dots show which layers are active:

```
● Card     ● Perf     ● Timeline     ● Coaching
```

- Green dot = data available for this layer
- Grey dot = awaiting pipeline (data hasn't arrived yet)

---

## Data Flow (complete pipeline)

```
iRacing shared memory
  → Native adapter (N-API)
    → SessionEngine.cjs (lap complete handler)
      → CornerAnalyzer.computeCornerMetrics()  ──► Layer 1 data
      → CornerPerformanceService._finalizeCorner() ──► Layer 2 data
      → coaching-hooks.cjs.extractCoachingHooks() ──► Layer 3+4 data
        → IPC channels
          → useIracingTelemetry() hook
            → SovereignShell
              → CornerAnalyticsPanel
                → SectorCornerTabs (resolves per-corner by focusedCornerId)
                  → CornerDeepDive (renders all available layers)
```

---

## Key Sub-Components

### MicroTelemetry
- Renders speed/brake/throttle SVG sparklines when timeline telemetry traces are available
- Falls back to a 3-bar speed strip (entry/apex/exit) when raw telemetry isn't available
- Shows phase duration markers (Braking, Turn-In, Apex, Exit) with colour coding

### FingerprintRadar  
- 5-dimension radar chart: Brake, Steer, Line, Carry, Efficiency
- Only renders when `timeline.fingerprint` is present
- SVG-based with grid rings and axis labels

### InsightBlock
- Compact key-value card for brake/apex/exit analysis
- Shows coaching-derived metrics (braking style, trail braking depth, apex type, etc.)
- Only renders when Layer 4 coaching data is available

### Coaching Tip
- Single amber-highlighted sentence at the bottom
- Sources: `coaching.quickTip` (preferred) → heuristic based on phase scores (fallback)
- Designed for voice delivery — same text can be sent to Pit Chief TTS

---

## Corner Focus Sync

CornerDeepDive is opened by `SectorCornerTabs` when `focusedCornerId` is set. Focus can be triggered from:

1. **SchematicTrackMap** — click a corner pin
2. **SectorDifficultyHeatmap** — click a heatmap cell
3. **Corner grid** — click a corner card in the sector tabs

All three surfaces sync through `focusedCornerId` state in SectorCornerTabs, which resolves the matching data from all 4 layers and passes it to CornerDeepDive.

# Sector Time Capture Audit Report

**Date**: 2026-02-08  
**Issue**: Only 2 of 3 sectors being captured from iRacing telemetry

---

## Executive Summary

The sector time capture issue stems from **two fundamental problems**:

1. **iRacing SDK Limitation**: iRacing does NOT expose individual sector times (`Sector1Time`, `Sector2Time`, `Sector3Time`) as real-time telemetry variables
2. **Implementation Gap**: The current code attempts to reference non-existent variables and uses incomplete fallback logic

---

## Current Implementation Analysis

### 1. Native Addon Client (`native-addon/client.cjs`)

**Lines 257-260** show the problematic implementation:

```javascript
// Sector times for corner analytics (cumulative from lap start)
sector_1: (rawTelemetry.LapCurrentLapTime > 0 && rawTelemetry.LapDistPct > 0) 
          ? rawTelemetry.LapCurrentLapTime : 0,
sector_2: 0, // iRacing doesn't expose individual sector splits this way
sector_3: 0,
```

> [!CAUTION]
> `sector_1` is incorrectly using `LapCurrentLapTime` (total elapsed time in current lap), NOT the actual Sector 1 split time. `sector_2` and `sector_3` are hardcoded to 0.

### 2. Golden Seal Registry (`adapter/iracing-golden-seal.cjs`)

**Lines 41-44** reference variables that don't exist in iRacing's telemetry:

```javascript
// 🏁 Sector Timing (Raw)
{ simVar: 'Sector1Time', uiPin: 'sector_1', type: 'float' },
{ simVar: 'Sector2Time', uiPin: 'sector_2', type: 'float' },
{ simVar: 'Sector3Time', uiPin: 'sector_3', type: 'float' }
```

> [!WARNING]
> These `SectorXTime` variables do **not exist** in iRacing's shared memory. The SDK documentation confirms iRacing only provides `LapCurrentLapTime`, `LapLastLapTime`, and `LapBestLapTime`.

### 3. UI Lap Tracker Hook (`hooks/useLapTracker.ts`)

**Lines 8-9 and 63-65** show a different approach using calculated sectors:

```typescript
const SECTORS = 3;
const SECTOR_PCTS = [1/3, 2/3, 1]; // Fixed percentages at 33.3%, 66.6%, 100%

const nextSectorIdxRef = useRef(0);
const sectorBoundaryTimesRef = useRef<number[]>([0, NaN, NaN, NaN]);
```

This implementation **calculates** sector times based on lap distance percentage, which is the **correct approach** for iRacing.

---

## Root Cause: iRacing SDK Does Not Expose Sector Times

After reviewing the official iRacing SDK documentation, the **only timing variables available** are:

| Variable | Type | Description |
|----------|------|-------------|

| `LapCurrentLapTime` | float | Current lap elapsed time |
| `LapLastLapTime` | float | Last completed lap time |
| `LapBestLapTime` | float | Best lap time this session |
| `LapDistPct` | float | Distance around lap (0.0 - 1.0) |

There are **no** `Sector1Time`, `Sector2Time`, or `Sector3Time` variables in iRacing's telemetry stream.

---

## Solution: Use Session YAML Results

Sector times ARE available in the Session YAML results data after each lap is completed:

```yaml
SessionInfo:
  Sessions:
    - ResultsPositions:
        - LapsSector1Best: 28.123
        - LapsSector2Best: 35.456
        - LapsSector3Best: 27.890
```

This is only available **after** the lap is completed, which is perfect for:

- Lap History review
- Best sector tracking (purple sectors)
- Predicted Best Time calculation

---

## Files Involved

| File | Role | Status |
|------|------|--------|

| `native-addon/client.cjs` | Telemetry frame construction | Hardcoded sector_2/sector_3 = 0 |
| `adapter/iracing-golden-seal.cjs` | Variable registry | References non-existent vars |
| `hooks/useLapTracker.ts` | UI sector calculation | ✅ Working correctly |
| `shared/services/SessionEngine.cjs` | Sector detection via lapDistPct | ✅ Working correctly |
| `src/core/legend-engine/LapHistoryList.jsx` | Sector display & purple highlighting | ✅ Working correctly |

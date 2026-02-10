# Sector Time Capture Fix - Implementation Plan

**Objective**: Ensure all 3 sector times are captured and displayed in lap history with purple best-sector highlighting and "Predicted Best" calculation.

---

## Current State Analysis

**What's Working:**

- ✅ `SessionEngine.cjs` lines 850-868: Correctly calculates sectors using `lapDistPct` thresholds (33%, 66%, 100%)
- ✅ `LapHistoryList.jsx`: Already displays sectors with purple highlighting and calculates "Predicted Best" (theoretical best lap)
- ✅ Purple sector logic exists in `_onSectorComplete()` at line 891

**What's Broken:**

- ❌ `client.cjs` lines 257-260: `sector_2` and `sector_3` hardcoded to 0
- ❌ Session YAML sector data not being extracted for historical reference

---

## Proposed Changes

### Component 1: iRacing Native Client

#### [MODIFY] `native-addon/client.cjs` lines 257-260

Remove the misleading hardcoded sector values. The `SessionEngine.cjs` fallback calculates sectors correctly from `lapDistPct`.

**Current (broken):**

```javascript
sector_1: (rawTelemetry.LapCurrentLapTime > 0 && rawTelemetry.LapDistPct > 0) ? rawTelemetry.LapCurrentLapTime : 0,
sector_2: 0, // iRacing doesn't expose individual sector splits this way
sector_3: 0,
```

**New (fixed):**

```javascript
// Sector times - iRacing SDK doesn't expose individual sector times.
// SessionEngine calculates sectors from lapDistPct thresholds (33%, 66%, 100%)
sector_1: 0,
sector_2: 0,
sector_3: 0,
```

---

### Component 2: Session Engine (Already Working)

The sector calculation logic via `lapDistPct` at lines 850-868 is correct:

- **Sector 1** triggers at 33% lap distance
- **Sector 2** triggers at 66% lap distance  
- **Sector 3** is finalized when lap completes (100%)

---

### Component 3: Lap History Display (Already Working)

`LapHistoryList.jsx` already:

1. Calculates `sessionBestSectors` from all laps (lines 16-28)
2. Computes `theoreticalBest` (Predicted Best) from summing best sectors (lines 31-41)
3. Displays purple highlighting for best sectors (line 145, 151-153)

---

## Verification

**Console logs to look for:**

```text
[SessionEngine] 🏁 Sector 1 Complete (lapDistPct fallback): X.XXXs at 33.X%
[SessionEngine] 🏁 Sector 2 Complete (lapDistPct fallback): X.XXXs at 66.X%
[SessionEngine] Sector 3 finalized from lapTime: X.XXXs
```

**UI verification:**

- Each lap row shows 3 sector boxes (not '--' for sectors 2 and 3)
- Best sectors highlighted in **purple**
- **"Predicted" banner** appears with theoretical best lap time

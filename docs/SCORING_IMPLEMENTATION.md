# Cathedral Scoring System & iRacing Golden Standard

## 🎯 Overview

The Cathedral Scoring System quantifies driver performance into a **Driver DNA Score (0-100)**. This score is not just about lap time; it evaluates the *quality* of driving inputs, measuring smoothness, consistency, and vehicle control.

This document serves as the **Golden Standard** for integrating new simulators, using **iRacing** as the reference implementation.

---

## 🏗️ Architecture Pipeline

The data flows through the following stages:

1. **Simulator (Source)**: Raw telemetry output (shared memory/UDP).
2. **Adapter Layer**: N-API or Node.js adapter normalizes data into `TelemetryFrame`.
3. **SessionEngine**: Buffers frames for the current lap.
4. **LapScorer**: Analyzes the buffered frames upon lap completion to generate a score.
5. **Persistence**: Stores the lap score and vectors in MongoDB (`laps` collection).
6. **IPC Layer**: Aggregates scores per game/source.
7. **UI (Switchboard)**:Visualizes the data in `CollectiveScorePanel`.

---

## 🏎️ iRacing Implementation (Reference)

### 1. Data Source Adapter (`iRacing/native-addon/client.cjs`)

The adapter transforms raw C++ SDK data into a normalized JavaScript object.

**Critical Data Structure (`signals` object):**
The `LapScorer` relies on a specific nested structure. New adapters **MUST** replicate this exactly.

```javascript
// From client.cjs
signals: {
  throttle: { 
    pedal: rawTelemetry.Throttle || 0 // Range: 0.0 to 1.0 (float)
  },
  braking: { 
    pedal: rawTelemetry.Brake || 0, // Range: 0.0 to 1.0 (float)
    lockup: (rawTelemetry.LFwearL > 0.9) // Boolean or 0-1 confidence
  },
  clutch: { 
    pedal: rawTelemetry.Clutch || 0 
  },
  dynamics: {
    speed: rawTelemetry.Speed || 0,     // Units: Meters per Second (m/s)
    yawRate: rawTelemetry.YawRate || 0, // Units: Radians per Second
    latAccel: rawTelemetry.LatAccel || 0,
    longAccel: rawTelemetry.LongAccel || 0
  },
  steering: {
    angle: rawTelemetry.SteeringWheelAngle || 0 // Units: Radians
  }
}
```

> **⚠️ Implementation Note:** Ensure `speed` is in **m/s**. Many sims provide KPH or MPH which must be converted before the `signals` object is populated.

---

## 🧠 LapScorer Logic (`shared/services/LapScorer.cjs`)

The `LapScorer` is a deterministic engine that analyzes an array of `TelemetryFrame` objects representing one full lap.

### 5-Vector DNA System

The overall score is a weighted average of 5 distinct performance vectors:

| Vector | Weight | Description | Key Signals Used |
| :--- | :--- | :--- | :--- |
| **Braking** | 20% | Threshold braking pressure, trail braking smoothness, lack of lockups. | `braking.pedal`, `dynamics.speed` |
| **Entry** | 20% | Speed carried into the corner (Apex speed). | `dynamics.speed` |
| **Rotation** | 20% | Efficiency of turning car vs steering input (Slip angle/Yaw). | `dynamics.yawRate`, `steering.angle` |
| **Exit** | 25% | Smoothness and earliness of throttle application. | `throttle.pedal` |
| **Consistency** | 15% | Deviation from best lap time. | `lapTime`, `bestLap` |

### Hardware Bias (Gear Tier)

The system adjusts expectations based on the user's hardware profile (`gearTier` 1-5).

- **Lower Tier (1-2):** "Resolution Bias" softens consistency checks to account for noisy potentiometers.
- **High Tier (4-5):** "Jitter Penalty" is applied if braking pressure fluctuates unnaturally (loadcell expectation).

---

## 💾 Persistence Layer (`electron/database`)

### Storage (`laps` collection)

Reference: `shared/services/PersistenceService.cjs`

Scores are stored with the lap record. The `source` field is critical for multi-sim aggregation.

```json
{
  "_id": "67a3...",
  "sessionId": "ir_monza_ferrari_...",
  "source": "iracing",           // <--- CRITICAL for multi-sim
  "driverId": "ir_123456",
  "lapNumber": 5,
  "scoreOverall": 85,
  "scoreBraking": 82,
  "scoreRotation": 88,
  ...
}
```

### Aggregation (`scores:getPerGame`)

The IPC handler aggregates these scores directly from the `laps` collection to ensure 100% accuracy.

```javascript
// Aggregation Pipeline Logic
{
  $group: {
    _id: '$source',             // Group by game (iracing, acc, etc.)
    avgScore: { $avg: '$scoreOverall' },
    bestScore: { $max: '$scoreOverall' },
    totalLaps: { $sum: 1 }
  }
}
```

---

## 🖥️ UI Integration (`src/pages/Launcher.jsx`)

### Data Retrieval

The UI pulls data via `window.electronAPI.scores.getPerGame(steamId)`.

### Visualization

**Component:** `src/core/components/dashboard/CollectiveScorePanel.jsx`

- **Hexagonal/Radial Graph:** Represents the "Collective Score".
- **Segments:** Each game gets a slice of the chart.
- **Colors:**
  - iRacing: `#10b981` (Emerald)
  - PMR: `#f59e0b` (Amber)
  - ACC: `#a855f7` (Purple)

### Adding a New Game to UI

1. Ensure adapter outputs `source` correctly (e.g., `lmu`).
2. Update `CollectiveScorePanel.jsx` constants:

    ```javascript
    const DEFAULT_SUPPORTED_GAMES = [
        { id: 'iracing', ... },
        { id: 'newgame', name: 'New Game', color: '#abcdef' } // Add new game here
    ];
    ```

3. Backend aggregation handles the rest automatically.

---

## ✅ Checklist for Adding New Sims

To achieve "Golden Standard" parity with iRacing:

1. [ ] **Adapter Output**: Ensure `signals` object exists and matches the structure above.
2. [ ] **Units Check**: Verify Speed is m/s, Angles are Radians, Pedals are 0.0-1.0.
3. [ ] **Source Tagging**: Ensure `TelemetryFrame.source` is set (e.g., `acc`).
4. [ ] **Session ID**: Use `sessionRepository.generateSessionId('acc', ...)` to get `acc_` prefix.
5. [ ] **UI Config**: Add game color/ID to `CollectiveScorePanel.jsx`.

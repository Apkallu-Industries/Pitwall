# 🏛️ The Sovereign Intelligence Architecture

> **STATUS**: ACTIVE & DEPLOYED (January 29, 2026)  
> **DOMAIN**: SHARED INTELLIGENCE LAYER  
> **SCOPE**: PHYSICS INTERPRETATION, ENVIRONMENT AWARENESS, DRIVER FORENSICS

---

## 1. The Philosophy: From Observer to Interpreter
Historically, DDRE was a **Recorder**. It accepted telemetry, displayed it on a gauge, and saved it to a database. It did not *know* what the data meant.

The **Sovereign Intelligence Architecture** transforms the system into an **Interpreter**. It does not just record that you pulled 1.2G in T1; it understands *why* that matters, whether it was good, and how the track surface permitted it.

This is achieved through a **3-Stage Nervous System**:
1.  **Sovereign Ingest**: Lossless, high-fidelity native signal (N-API).
2.  **Contextual Synthesis**: Specialized micro-services that derive meaning from physics.
3.  **Global Integration**: A unified `SessionEngine` that holds the "State of the World."

---

## 2. The Four Pillars of Intelligence

### 🧬 I. Sovereign Ingest (The Nerves)
*   **Source**: `iRacing/native-addon/client.cjs`
*   **Role**: Delivers the "Hybrid Frame" — a simultaneous dual-stream of data.
    *   **The Flat Stream**: Legacy-compatible keys (`Speed`, `RPM`) for UI React components.
    *   **The Sovereign Stream**: Deep physics (`LFshockDefl`, `SolarAltitude`, `YawRate`) for the intelligence layer.
*   **Contract**: Guaranteed Parity. Speed in UI == Speed in DB (+/- 0.0% drift).

### 🧠 II. Corner Intelligence (The Analytical Lobe)
*   **Service**: `shared/services/CornerPerformanceService.cjs`
*   **Role**: Turns a stream of positions into a scored event.
*   **Logic**:
    1.  **Resolver**: Uses track maps to identify "Where am I?" (e.g., "In Lesmo 2").
    2.  **Extractor**: Isolates the *Apex Frame* based on minimum speed.
    3.  **Scorer**: Compares Apex Physics (G-Load, Steering) against Session Bests.
*   **Output Schema**:
    ```json
    {
      "cornerId": "T7",
      "metrics": { "minSpeed": 145.5, "lateralG": 1.24 },
      "score": { "optimization": 94, "stability": 85 }
    }
    ```

### 🌩️ III. Skywatch (The Sensory Lobe)
*   **Service**: `shared/services/WeatherAdvisoryService.cjs`
*   **Role**: Monitors the environment for state changes.
*   **Logic**:
    *   Tracks `AirTemp`, `TrackTemp`, `WindVel`, `SolarAltitude`.
    *   buffer trends to detect "Cooling", "Rubbering", or "Storms".
*   **Trigger**: Emits `weather:condition_change` only when the delta exceeds strategic thresholds (e.g., >0.5°C track shift).

### 🕸️ IV. The Cortex (Grip Evolution Model)
*   **Service**: `shared/services/GripModelService.cjs`
*   **Role**: Synthesizes Environment + Driving to model **Friction**.
*   **Logic**:
    *   **Potential Grip**: Calculated from TrackTemp vs Optimal Temp curve.
    *   **Realized Grip**: Calculated from *Observed Lateral G* in corners.
    *   **Confidence Filter**: Uses `Stability Score` to ignore "bad driving" vs "bad grip".
*   **Output**: A live `Grip Index` (e.g., `0.982`) broadcast to the cockpit.

---

## 3. The Data Flow: The Cathedral Loop

```mermaid
graph TD
    A[iRacing Sim] -->|Shared Memory| B(N-API Addon)
    B -->|Hybrid Frame| C{SessionEngine}
    
    C -->|Frame| D[CornerPerformance]
    C -->|Frame| E[Skywatch Weather]
    
    D -->|Corner Event| F[Grip Cortex]
    E -->|Weather Event| F
    
    F -->|Grip Index| C
    
    C -->|Global State| G[MongoDB Cathedral]
    C -->|Global State| H[UI / Cockpit]
```

## 4. Integration Points

| Consumer | Data Source | Usage |
| :--- | :--- | :--- |
| **Coaching Overlay** | `CornerPerformance` | "You overslowed T1 by 4kph." |
| **Strategy Engine** | `Grip Cortex` | "Grip is falling; box for softs." |
| **Driver Growth** | `Cathedral DB` | "Cornering score improved 12% this month." |
| **Session Score** | `SessionEngine` | Aggregates all Corner Scores into one Lap Score. |

## 5. Future Extensibility
This architecture is sealed but open-ended:
- **New Metrics**: Add `slipAngle` to `CornerPerformance` extraction.
- **New Maps**: Add `spa.cjs` to `corner-maps/`.
- **New Sims**: Write an ACC N-API adapter that emits the same Sovereign Frame structure.

**The Cathedral is now Alive.**

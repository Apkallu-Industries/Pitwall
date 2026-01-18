# 📄 LMU Sovereign Telemetry Contract v1.0

This contract defines the immutable schema and data pipeline for the Le Mans Ultimate Sovereign Integration.

## 1. Hybrid Ingestion Specification
LMU uses a **Dual-Mode Hybrid Strategy** to maximize fidelity and context:

| Stream | Port | Frequency | Primary Responsibility |
| :--- | :--- | :--- | :--- |
| **UDP** | 6973 | 30-100Hz | Physics, Pedal Inputs, Steering, RPM, Speed |
| **REST** | 6397 | 10Hz | Standings, Track Positions, Hybrid Systems, Metadata |

## 2. Mandatory Data Fields
Every `telemetry:frame` emitted by the `LmuAdapter` MUST contain:

### Core Physics
- `speed`, `rpm`, `gear`: Native engine states.
- `throttle`, `brake`, `clutch`, `steering`: Raw normalized inputs (0-1).

### WEC Intelligence (Advanced)
- `ersBatteryLevel`: Battery State of Charge (%)
- `ersRecoveryRate`: Energy harvested per lap (kJ/unit)
- `ersDeployLimit`: Energy deployment allowance remaining (kJ/unit)
- `ersDeployRate`: Real-time power deployment rate.

### Field Commander Metrics
- `standings`: Full-field array of car objects with `{ driverName, position, carPosition, lapDistance }`.
- `trackName`: Normalized track ID matching `LMUTrackResolver`.

## 3. Sovereign Service Routes (Port 3012)
The LMU sidecar serves as a local data authority via the following endpoints:

| Endpoint | Method | Data Type | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/lmu/standings` | GET | JSON | Full multi-car telemetry context. |
| `/api/lmu/track/geometry/:track` | GET | JSON | World-to-Spline path data. |
| `/api/lmu/track/geometry/:track/svg` | GET | SVG | Dynamic track visualization. |

## 4. Normalization Law
- **No Cross-Sim Bleed**: LMU fields remain as LMU sees them. 
- **Unit Fidelity**: Speed is Kmh, Temps are Celsius, Energy is Kilojoules.
- **Identity Integrity**: `carIndex` must be validated against `driverName` to ensure "YOU" markers are accurate.

---
**This contract is the Law of LMU within the Cathedral.**

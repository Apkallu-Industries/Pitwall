# iRacing → AXIS Channel Manifest
**Version**: 1.0 (Sovereign Integration)
**Router**: `i2pro-udp-bridge.cjs` (Port 9992 → 7573)

This document defines the formal data mapping between the iRacing SDK and the MoTeC i2 Pro AXIS Workspace.

## 1. Core Vehicle Dynamics
| iRacing SDK Variable | JSON Key (Sidecar) | MoTeC Channel Name | Scaling / Correction |
|----------------------|-------------------|--------------------|----------------------|
| `Speed`              | `speed`           | `speed`            | x3.6 (m/s → km/h)   |
| `RPM`                | `rpm`             | `rpm`              | 1:1                  |
| `Gear`               | `gear`            | `gear`             | 1:1                  |
| `Throttle`           | `throttle`        | `throttle`         | 1:1                  |
| `Brake`              | `brake`           | `brake`            | 1:1                  |
| `Clutch`             | `clutch`          | `clutch`           | 1:1                  |
| `SteeringWheelAngle` | `steering`        | `steering`         | rad → deg (in DDRE)  |

## 2. AXIS Required Channels (Synchronized)
These channels are specifically mapped to light up the AXIS workbooks.

| iRacing SDK Variable | JSON Key (Sidecar) | MoTeC Channel Name | Scaling / Correction |
|----------------------|-------------------|--------------------|----------------------|
| `LFwheelSpin`        | `lfWheelSpin`     | `Wheel Speed FL`   | x3.6 (rad/s*r approx)|
| `RFwheelSpin`        | `rfWheelSpin`     | `Wheel Speed FR`   | x3.6                 |
| `LRwheelSpin`        | `lrWheelSpin`     | `Wheel Speed RL`   | x3.6                 |
| `RRwheelSpin`        | `rrWheelSpin`     | `Wheel Speed RR`   | x3.6                 |
| `LFshockDefl`        | `lfShockDefl`     | `Susp Pos FL`      | x1000 (m → mm)       |
| `RFshockDefl`        | `rfShockDefl`     | `Susp Pos FR`      | x1000                |
| `LRshockDefl`        | `lrShockDefl`     | `Susp Pos RL`      | x1000                |
| `RRshockDefl`        | `rrShockDefl`     | `Susp Pos RR`      | x1000                |
| `LatAccel`           | `latAccel`        | `G Force Lat`      | 1:1                  |
| `LongAccel`          | `longAccel`       | `G Force Long`     | 1:1                  |
| `VertAccel`          | `vertAccel`       | `G Force Vert`     | 1:1                  |
| `Throttle`           | `throttle`        | `Throttle Pos`     | x100 (%)             |
| `Brake`              | `brake`           | `Brake Pos`        | x100 (%)             |

## 3. Environment & Mechanics
| iRacing SDK Variable | JSON Key (Sidecar) | MoTeC Channel Name |
|----------------------|-------------------|--------------------|
| `FuelLevel`          | `fuelLevel`       | `fuelLevel`        |
| `WaterTemp`          | `waterTemp`       | `engineTemp`       |
| `OilTemp`            | `oilTemp`         | `oilTemp`          |
| `LapDistPct`         | `lapDistPct`      | `lapDistance`      |
| `SessionTime`        | `sessionTime`     | `sessionTime`      |

---
**Cathedral Authority**: Verified
**Sovereign Status**: Compliant

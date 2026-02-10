# DDRE Setup Knowledge Codex

This codex stores the tactical heuristics and engineering logic extracted from the Simulator Controller ecosystem. These represent "Cathedral Law" for how DDRE should calculate pit strategy and automate car setups.

## 🏁 Pit Strategy Heuristics

### 1. Fuel Target Calculation
To ensure the car survives the session and the cool-down lap:
- **Formula**: `Refill = (AvgConsumption * (SessionLapsRemaining + PostRaceLaps)) - CurrentFuel + SafetyFuel`
- **Providence**: Simulator Controller handles "PostRaceLaps" as a buffer for the in-lap after the checkered flag.
- **Safety Buffer**: `SafetyFuel` should be dynamically calculated based on consumption volatility (e.g., `AvgConsumption * 0.5` laps).

### 2. Service Time Benchmarking
Different simulators follow different pit rules. The logic for box time estimation:
- **Simultaneous (ACC/GT3)**: `InBoxTime = max(RefuelTime, TyreChangeTime) + BrakeServiceTime + JackTime`
- **Sequential (iRacing/Classic)**: `InBoxTime = RefuelTime + TyreChangeTime + BrakeServiceTime + JackTime`
- **Refuel Rate**: `RefillTime = (Liters / 10) * SimRefuelConstant` (Default `RefuelConstant` varies per sim).

### 3. Damage Impact Analysis
- **Repair Threshold**: Damage should only be repaired if `TimeLostPerLap * LapsRemaining > RepairTimeCost`.
- **Heuristic**: Total `RepairTime` is estimated as `Σ(ComponentDamage % * ComponentRepairFactor)`.

---

## 🛠️ Setup Intelligence

### 1. Pressure Delta Correction
- **Source**: `Race Engineer.rules` (Simulator Controller)
- **Heuristic**: `NewColdPressure = CurrentColdPressure + (TargetHotPressure - ObservedAverageHot) * DampingFactor`
- **Damping**: Standard `DampingFactor` is between `0.5` and `0.8` to prevent over-correction.
- **Incremental Logic**: DDRE should track `Increment` separate from `AbsoluteValue` to allow "Reset to Setup Default" while maintaining the offsets.

### 2. Temperature Trend Analysis (Linear Regression)
- **Problem**: Instantaneous temperature checks are susceptible to noise (spins, lockups).
- **Heuristic**: Use **Linear Regression** over lap indices: `y = mx + b` where `x` is the lap number.
- **Prediction**: If `PredictedTemp` at `CurrentLap + 5` exceeds `SafeThreshold`, trigger a "Severe Wear" or "Overheating" warning before it actually happens.

### 3. Temperature Windows
- **Ideal Window**: Each tyre compound has a specific `IdealTemp` and `Threshold`.
- **Compound Change**: If `AmbientTemp` or `TrackTemp` moves enough that `IdealTemp` is no longer reachable, suggest a compound swap (e.g., Soft to Medium).

---

## 🏛️ Actuator Navigation (Draft)
*Note: This section defines the 'how' for automation without AHK.*
- **Action Sequence**: Define "Paths" for menu navigation (e.g., `[Down, Down, Right, Enter]`) for each sim.
- **Validation**: Monitor memory/UDP state to confirm the menu selection changed (Closed-Loop Actuation).

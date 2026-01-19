# Research: rF2 Shared Memory Tools for Developers

**Status**: Discovered
**Source**: User / GitHub (TheIronWolfModding)
**Target Sims**: rFactor 2, Le Mans Ultimate (LMU), Rennsport

## 📜 The Discovery
A unified shared memory plugin that exposes real-time telemetry, physics, and FFB data for the entire rFactor 2 lineage. This replaces potential UDP parsing or fragmented solutions with a battle-tested, high-frequency (400Hz) standardized contract.

## 🔗 Resources
- **Repository**: [TheIronWolfModding/rF2SharedMemoryMapPlugin](https://github.com/TheIronWolfModding/rF2SharedMemoryMapPlugin)
- **Port**: Shared Memory (Mapped Buffer) via DLL
- **Default Port (SimHub/Tools)**: 20777 (Reference only, we access memory directly)

## 💎 Tactical Value for DDRE
1.  **Unified Schema**: Solves LMU, Rennsport, and rF2 with a single adapter structure.
2.  **High-Frequency FFB**: Access to 400Hz force feedback data allows for "Hero Moment" detection (catching slides, curb strikes) and deep driver confidence scoring.
3.  **Stability**: Used by SimHub and Tiny Pedal; proven reliability.
4.  **Sovereignty**: Allows us to write a `SovereignrF2Adapter` that reads memory directly, removing dependence on secondary apps.

## ⚔️ Integration Strategy

### 1. Installation Rituals (Automated or Guided)
- **rFactor 2**: Place `rFactor2SharedMemoryMapPlugin64.dll` in `Bin64/Plugins`. Enable in Gameplay options.
- **LMU**: Place in `UserData/player/Plugins`. Enable in `CustomPluginVariables.json`.
- **Rennsport**: Place in `Plugins` folder (verification needed).

### 2. Adapter Architecture (`rF2-adapter.cjs`)
- **Prober**: Scan for the memory map name (standardized by the plugin).
- **Structs**: Port the C++ struct definitions from the repo to our Node.js `structs` format.
- **Mapper**: direct mapping of physics (speed, RPM, temps) and session data (track, car, flags).

### 3. Cathedral Extensions
- **Force Feedback Monitor**: New service to consume the 400Hz buffer for "Feel" analysis.
- **Universal rF2 Driver**: A single driver class that handles LMU, rF2, and Rennsport, switching based on the active `gameId`.

## 📝 Action Items
- [ ] Download and verify plugin DLLs.
- [ ] Create `shared/structs/rF2-structs.cjs`.
- [ ] Implement `rF2-probe.cjs` to detect the buffer.

## 🗺️ Memory Analysis (TheIronWolf Schema)

### 1. Buffer Identifiers
The plugin exposes the following shared memory mappings:
- `$rFactor2SMMP_Telemetry$` (Vehicle physics, inputs, motion)
- `$rFactor2SMMP_Scoring$` (Session limits, lap times, positions, flags)
- `$rFactor2SMMP_Rules$` (Track rules, yellow flags, safety car)
- `$rFactor2SMMP_ForceFeedback$` (Single double value, updated at 400Hz)
- `$rFactor2SMMP_Graphics$` (Camera pos, ID being viewed)
- `$rFactor2SMMP_Extended$` (Plugin version, physics options, damage tracking)

### 2. Header Structure
Every buffer (except FFB) starts with a version block for tearing detection:
```c
struct rF2MappedBufferVersionBlock {
  unsigned long mVersionUpdateBegin; // Incremented before write
  unsigned long mVersionUpdateEnd;   // Incremented after write
};
```
*Strategy*: Read `Begin`, read data, read `End`. If `Begin != End` or `Begin (new) != Begin (old)`, data is torn or updated.

### 3. Key Structs to Port
We need to create `rF2-structs.cjs` mirroring the C++ packing (4-byte alignment):
- `rF2VehicleTelemetry` (matches `TelemInfoV01`)
- `rF2ScoringInfo` (matches `ScoringInfoV01`)
- `rF2VehicleScoring` (matches `VehicleScoringInfoV01`)
- `rF2PhysicsOptions`
- `rF2GraphicsInfo`

### 4. FFB Strategy
The FFB buffer `$rFactor2SMMP_ForceFeedback$` is unique:
- **No Header**: Just a single `double` (8 bytes).
- rate: ~400Hz.
*Strategy*: Poll this in a tight loop (separate worker thread?) for "hero moment" detection, or sample at 60Hz for UI display.

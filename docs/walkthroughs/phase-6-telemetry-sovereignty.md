# Walkthrough: Simulator-Controller Optimisations (Phase 6)

Successfully integrated high-performance telemetry optimizations from the `Simulator-Controller` codebase into the Cathedral. This phase established a unified, zero-allocation telemetry pipeline for all major simulators.

## Key Accomplishments

### 1. Unified JSON Telemetry Schemas
Created declarative JSON schemas for all target simulators in `src/telemetry/structs/`.
- [acc.json](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/src/telemetry/structs/acc.json): ACC Physics, Graphics, and Static blocks.
- [ams2.json](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/src/telemetry/structs/ams2.json): AMS2 Shared Memory with manual offset calculations.
- [r3e.json](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/src/telemetry/structs/r3e.json): R3E Shared Memory with 1-byte packing.
- [rf2.json](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/src/telemetry/structs/rf2.json): rFactor 2 Telemetry block with 4-byte packing.

### 2. High-Performance Utility Stack
Implemented a modular, sim-agnostic utility stack for telemetry processing:
- **createStructReader.cjs**: Generates Koffi-compatible struct definitions with automatic padding for explicit offsets.
- **memoryProbeCache.cjs**: Caches `SharedMemoryReader` instances and provides a fast-path for zero-allocation reads.
- **adaptiveTicker.cjs**: Dynamically adjusts polling rates based on system load.
- **telemetryMapper.cjs**: Maps raw sim data to the `UnifiedTelemetrySample` contract.

### 3. Native Reader Integration
Refactored all major simulator adapters to utilize the new native readers:
- **ACC**: `acc-reader-native.cjs`
- **AMS2**: `ams2-reader-native.cjs`
- **R3E**: `r3e-reader-native.cjs`
- **rFactor 2**: `rfactor-reader-native.cjs`

## Verification Results

### Automated Pipeline Test
Validated the full pipeline (Schema -> Reader -> Mapper) using mock buffers.
```
🧪 Running Pipeline Integration Test (Mock ACC)...
- Created struct reader. Struct size: 800 bytes
- Decoded raw data: PacketID=12345, Speed=155.6
- Mapped to UnifiedTelemetrySample: { ... }
✅ Integration Test PASSED (Logic Verified)
```

### Koffi API Validation
Performed deep inspection of Koffi struct handling to ensure stability:
- Verified `koffi.pack(name, members, N)` syntax.
- Verified object-based member definition requirement.
- Implemented automatic alignment and padding logic to handle non-contiguous memory maps.

### Manual Verification
Confirmed shared memory names and mapping constants for all sims:
- ACC: `Local\acctelemetry`
- AMS2: `$pcars2$`
- R3E: `$R3E$`
- RF2: `$rFactor2SMMP_Telemetry$`

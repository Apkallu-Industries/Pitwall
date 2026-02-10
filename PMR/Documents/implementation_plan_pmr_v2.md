# PMR Adapter 2.0: Protocol Upgrade

This plan outlines the upgrade of the PMR (Project Motor Racing) telemetry adapter to support the "Version 2" protocol extracted during the Simulator Controller audit. This adds critical fields for tyre management, damage analysis, and pit lane status.

## Proposed Changes

### [PMR Adapter Component](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/PMR/adapter)

#### [MODIFY] [pmr-parser.cjs](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/PMR/adapter/pmr-parser.cjs)
- Update `decodeRaceInfo` to handle `sessionTimeElapsed`, `trackGrip`, and `sessionIsLaps` (Protocol V > 1).
- Update `decodeParticipant` to handle:
    - `lastLapTime` and `lastSectorTimes`.
    - `tyreCompoundFront` and `tyreCompoundRear` (Critical for strategy).
    - `inPitLane` and `lapValid`.
    - `aeroDamage`, `suspensionDamage`, and `engineDamage`.
- Ensure all offsets are recalculatd based on the canonical `PMRUDPProtocol.cs`.

#### [MODIFY] [pmr-normalizer.cjs](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/PMR/adapter/standard/pmr-normalizer.cjs)
- Map the new fields (tyre compounds, damage, pit status) to the `UnifiedTelemetrySample`.
- Ensure units are normalized according to Cathedral standards.

## Verification Plan

### Automated Tests
- Run `backend/telemetry/udp/verify-pmr-normalization.cjs` with simulated V2 packets.
- Create a mock PMR UDP stream using the decoded protocol to verify parser stability.

### Manual Verification
- Verify in the DDRE Dashboard that tyre compounds and damage are correctly reported when connected to PMR.

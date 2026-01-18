# Executor Compliance Checklist

Any simulator sidecar or adapter seeking Cathedral compliance must fulfill the following requirements.

## 1. Interface Compliance
- [ ] Connects to `stdin` for command intake.
- [ ] Outputs structured logs to `stdout` with the `[AHK]` or `[SDK]` prefix.
- [ ] Implements the `ddre-sidecar.ahk` command routing pattern or equivalent.

## 2. Command Support
- [ ] Supports `OPEN_MFD` and `CLOSE_MFD`.
- [ ] Implements at least one Core Pitstop command (e.g., `SET_PIT_FUEL`).
- [ ] Handles parameters according to the [UniversalCommandContract.md](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/backend/automation/docs/UniversalCommandContract.md).

## 3. Reliability & Safety
- [ ] Implements state-checking before button presses (e.g., `ImageSearch` for ACC).
- [ ] Provides atomic execution (a command either executes fully or fails cleanly).
- [ ] Includes `Sleep` buffers to prevent input drops during high game load.

## 4. Documentation
- [ ] Entries added to the `CapabilityManifest.cjs`.
- [ ] Hotkeys or specific configuration requirements documented in the per-sim profile.

---
*Compliance ensures the integrity of the cockpit.*

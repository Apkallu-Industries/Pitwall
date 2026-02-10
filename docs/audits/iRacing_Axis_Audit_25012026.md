# iRacing AXIS Workspace Audit
**Date:** 25/01/2026
**Target:** iRacing Integration (Sovereign Tier)
**Auditor:** Antigravity (Deepmind Agentic Assistant)

## Executive Summary
This audit was conducted to prepare the iRacing workspace for the upcoming 3hrs of Monza. The current state of the integration is **Partially Operational**. The core telemetry pipeline satisfies the data flow requirements, but critical **Metadata Extraction** and **Session Identification** systems are failing, leading to the "Unknown Citadel" / "Unknown Track" state observed in the UI.

## 🚨 Critical Findings

### 1. Metadata Extraction Failure (Root Cause)
The primary issue causing "Unknown Track" and "Unknown Car" is the fragile method used to parse iRacing's session data.
- **Location:** `iRacing/adapter/iracing-adapter-native.cjs` -> `_parseSessionYAML`
- **Method:** The current implementation uses Regular Expressions (`match(/TrackName: .../)`) to scrape data from the iRacing Session Info YAML string.
- **Failure Mode:** This is highly brittle. If iRacing changes their YAML formatting (e.g., spacing, quotes, new attributes), the regex fails silently, defaulting values to "Unknown".
- **Evidence:** User screenshots show "ASSIGNED CIRCUIT: UNKNOWN CITADEL" and Launcher history showing "Unknown Track".
- **Solution:** Replace the regex scraping with a proper YAML parser (e.g., `js-yaml` safe load) to robustly ingest the entire Session Info block.

### 2. Session History & Persistence
Because the metadata extraction fails, the **Session History** (Launcher) is corrupted.
- **Symptom:** The Launcher shows a "Resume Session" card for 24/01/2026 but lists it as "Unknown Track" with no telemetry heartbeats.
- **Impact:** The "Legend Engine" and "Oracle Stream" cannot provide historical context or improvement forecasts because they cannot key the data to a specific track/car combo.
- **Risk:** Driving data from the Monza race will be recorded but effectively "lost" in the archive, labeled as "Unknown".

### 3. "Disconnected" State in Dashboard
The dashboard displays "STATUS: DISCONNECTED" and "0 Laps" even when a session might be active or recently active.
- **Analysis:** The connection logic in `useIracingTelemetry.js` relies on `ctx.live.onTrack` OR `ctx.session.trackName`. Since `trackName` is failing (See Finding 1), the UI may flap between Connected/Disconnected or fail to fully initialize the session context.

## ⚠️ Potential Issues & Technical Debt

### 4. Unused Sidecar Capability
The codebase contains a fully implemented `iRacingSidecar.exe` path in `iracing-adapter-native.cjs`, but the system defaults to the `node-koffi` in-process memory mapping.
- **Ref:** `_startSidecar` exists but `_pollTelemetry` is the default.
- **Recommendation:** Evaluate switching to the Sidecar for the endurance race. A separate process is safer; if the adapter crashes, it won't take down the main UI (Electron).

### 5. Regex "Magic String" Dependency
The native adapter extracts variable headers using hardcoded offsets logic which mimics the C++ SDK but in JavaScript.
- **Risk:** While standard for iRacing, any memory layout changes by iRacing updates could break the `_readSample` loop.
- **Mitigation:** Implement a "Golden Standard" validation check that verifies the SDK header version at startup (already present but could be stricter).

## Action Plan: "Golden Standard" Restoration

To prepare for the 3hrs of Monza, the following actions are required immediately:

### Phase 1: Fix the Eyes (Metadata)
1.  **Refactor `iracing-adapter-native.cjs`**: Remove regex parsing. Import `js-yaml`.
2.  **Implement `_parseSessionYAML`**: Parse the full YAML string into a JSON object `sessionInfo`.
3.  **Map Fields**: robustly map `sessionInfo.WeekendInfo.TrackName` and `sessionInfo.DriverInfo.Drivers[playerIdx]` to the Cathedral Context.

### Phase 2: Verify the Flow (Telemetry)
1.  **Audit `SessionEngine.cjs`**: Ensure `updateSessionInfo` correctly handles the standardized output from Phase 1.
2.  **Test Monza Identification**: Verify that "Monza Circuit" (or iRacing's specific name) is correctly identified and displayed in the UI.

### Phase 3: Validation
1.  **Live Test**: Launch iRacing (Test Session). Confirm "Monza" appears in the Dashboard.
2.  **Launcher Check**: End session. Confirm Launcher shows "Monza" in the history.

## Missing Connections List
- [ ] **Bridge:** `iracing-adapter-native.cjs` -> `yaml-parser` (Missing dependency/implementation).
- [ ] **UI:** `Assigned Circuit` -> `Ctx.session.trackName` (Broken link due to null data).
- [ ] **History:** `MongoDB` -> `Session Records` (Records are being saved with `null` keys).

*End of Audit Report*

# Cathedral Application Audit Report
**Date:** January 14, 2026
**Status:** Operational / Active Development

## Executive Summary
The DDRE "Cathedral" application is in an advanced state of development. The core infrastructure for multi-sim integration is established ("Cathedral Loop"), with **Project Motor Racing (PMR)** and **iRacing** achieving high levels of compliance. **Assetto Corsa EVO (ACE)** is currently in the "Archeology" phase, focusing on reverse-engineering shared memory blocks.

## Sim Integration Status

| Simulator | Status | Detail |
| :--- | :--- | :--- |
| **PMR** | ✅ **Standardized** | `pmr-normalizer.cjs` implements full Cathedral Schema v1.0, including Replay firewall, Racecraft logic, and unified signals. |
| **iRacing** | ✅ **Robust** | `DeepAdapter` (Share Memory) + Sidecar Native binary. Full YAML session parsing and replay synchronization. |
| **ACE** | 🚧 **Archeology** | Probes (`ace-probe.cjs`) and Mappers (`ace-mapper.cjs`) are active. Scanning for physics/graphics/static blocks. |
| **ACC** | ⚠️ **Legacy/Stub** | Bridge exists but less active focus recently compared to ACE/PMR. |

## Detailed Module Analysis

### 1. PMR (Project Motor Racing)
**Location:** `PMR/adapter/standard/`
*   **Compliance:** The `pmr-normalizer.cjs` wraps legacy logic to output strict Cathedral Standard telemetry.
*   **Features:**
    *   **Replay Detection:** Time-based inference firewall active.
    *   **Racecraft:** Front/Rear gap logic and "Combat" flags (side-by-side detection).
    *   **Signals:** Unified units (km/h, Celsius) and flattened tire arrays.

### 2. Assetto Corsa EVO (ACE)
**Location:** `ACE/adapter/`
*   **State:** Discovery & Reverse Engineering.
*   **Tools:**
    *   `ace-probe.cjs`: Scans for 16 different shared memory map names.
    *   `ace-mapper.cjs`: Attempts to map found blocks using ACC schemas as a baseline.
    *   **Archeology:** Automating dumping of unidentified blocks (`dump_static.bin`, etc.) for analysis.

### 3. iRacing
**Location:** `backend/telemetry/shared-memory/iracing-adapter.cjs` & `iRacing/`
*   **State:** Mature.
*   **Architecture:** Dual-path (Node.js `koffi` direct memory map + Native C# Sidecar fallback).
*   **Context:** `SessionEngine` fully wired for track/car metadata.
*   **UI:** Widgets ported to `iRacing/ui` (Dashboard, traces, tire panels).

### 4. Backend & AI
**Location:** `backend/router.cjs`
*   **Router:** Central hub wiring all adapters to the Electron IPC.
*   **AI:** `VoiceCoach` and `MCVP` (Micro Control & Visibility Protocol) are responding. AI is aware of session context (Lap, Speed, Inputs).
*   **Hardware:** Moza SDK integration is active (`moza-adapter.cjs`).

## Frontend / UI
**Location:** `ACE/ACE_Template` & `iRacing/ui`
*   **Contrast:** `SovereignLivePanel.jsx` and `ArcheologyPanel.jsx` have been updated for high-contrast visibility (Standardize UI Contrast task).
*   **Structure:** Component library is split between game-specific templates (`ACE_Template`) and shared widgets.

## Recommendations & Next Steps
Based on the audit, the immediate next steps to resume momentum are:

1.  **Resume ACE Archeology**:
    *   Run `ACE/adapter/ace-mapper.cjs` while ACE is running to capture new data.
    *   Analyze `dump_static.bin` for track/car strings.
2.  **Verify UI Contrast**:
    *   Launch the app and visually confirm the readability fixes in `SovereignLivePanel`.
3.  **PMR Verification**:
    *   Run the "Multi-Sim OS" test suite to confirm the `pmr-adapter` is emitting clean data to the UI.

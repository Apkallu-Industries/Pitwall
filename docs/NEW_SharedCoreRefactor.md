# Shared Core Refactor Plan

This document outlines the migration of monolithic backend services into a "Shared Core" to support a multi-simulator architecture.

## 🎯 Objectives
- Centralize agnostic logic (Scoring, Analysis, DB, Hardware) into `shared/services/`.
- Ensure CommonJS/ESM compatibility across Electron and forked backend processes.
- Enable dedicated game entry points (e.g., `iracingApp.cjs`) to import only what they need.

## 🏗️ Architecture
```mermaid
graph TD
    subgraph apps["Applications (Process Layer)"]
        IA[iracingApp.cjs]
        PA[pmrApp.cjs]
    end

    subgraph shared["Shared Core (Logic Layer)"]
        SE[SessionEngine]
        HA[HistoricalArchiver]
        PE[PlaybookEngine]
        DS[DriverSkills]
    end

    subgraph adapters["Adapters (Ingestion Layer)"]
        IR[iRacingAdapter]
        PMR[PmrAdapter]
    end

    IA --> IR
    IA --> SE
    PA --> PMR
    PA --> SE
    SE --> HA
    SE --> PE
```

## 📋 Migration Checklist

### 1. Identify Agnostic Services
Services moved to `shared/services/`:
- [x] `SessionEngine.cjs`
- [x] `HistoricalArchiver.cjs`
- [x] `PlaybookEngine.cjs`
- [x] `FFBMonitor.cjs`
- [x] `LapScorer.cjs`
- [x] `HardwareTier.cjs`

### 2. Update CommonJS/ESM Bridges
- Use `.cjs` for all backend modules to maintain compatibility with Node.js in forked processes.
- Update `require()` paths in `SessionEngine` to point to the new `shared/` directory.

### 3. Verify Dedicated App Entry Points
- [x] Create `apps/iracingApp.cjs`
- [x] Create `apps/pmrApp.cjs`
- [x] Create `apps/accApp.cjs`
- [x] Create `apps/lmuApp.cjs`
- [x] Create `apps/acevoApp.cjs`
- [x] Create `apps/rennsportApp.cjs`

## 🏁 Verification
To verify the refactor:
1. Launch specific apps via the Sovereign Launcher.
2. Ensure telemetry data flows through the shared `SessionEngine`.
3. Confirm session archival in MongoDB via the shared `HistoricalArchiver`.

# Cathedral Multi-Sim Operating System Walkthrough

This document tracks the evolution of the Cathedral's telemetry pipeline and its transformation into a multi-simulator operating system.

## 🏛️ System Overview

The Cathedral has transitioned from a single-sim tool to a universal racing intelligence platform. The architecture is now built on a "Sovereign Launcher" and "Bifurcated Backend" strategy.

```mermaid
graph TD
    Launcher[Sovereign Launcher UI] -->|Select Game| Main[Electron Main Process]
    Main -->|Launch| GameApp[apps/%game%App.cjs]
    GameApp -->|Shared Core| Shared[shared/services]
    GameApp -->|Adapter| Adapter[Telemetry Adapters]
    Adapter -->|Namespaced IPC| Renderer[Game Dashboard UI]
    Renderer -->|useTelemetrySession| SharedHook[shared/hooks]
```

## 🏎️ The Sovereign Launcher

The application now features a high-fidelity **Sovereign Launcher** as its primary entry point. This "Dashboard of Dashboards" provides a cinematic experience for selecting simulators.

### Key Features:
- **Cinematic Game Grid**: 6 simulators (iRacing, PMR, ACC, AC Evo, LMU, Rennsport) featured with motion-blurred background art.
- **Session History Integration**: Each game card displays the last recorded track, car, and lap metrics fetched via IPC.
- **Dynamic Branding**: The `Layout` component now "pins" the active game's icon and status, ensuring consistent simulator identity throughout the app.
- **Backend Bifurcation**: Launching a game triggers a dedicated backend process (`apps/iracingApp.cjs`, etc.) while sharing a unified core and telemetry contract.

## 🛠️ Multi-Sim Architecture

### Backend App Strategy
Instead of a single monolithic backend, we now use a "Sovereign App" pattern:
1. **Launcher** (Renderer) requests a game launch via IPC.
2. **Main Process** (Electron) forks the corresponding `apps/<game>App.cjs`.
3. **Dedicated App** initializes the shared `api.cjs` and the specific telemetry router for that sim.

### IPC & Telemetry Hook
All dashboards now use the universal `useTelemetrySession(gameId)` hook, which consumes namespaced IPC events (e.g., `iracing:telemetryFrame`).

## 🔍 The Telemetry Golden Path

For any simulator to be "Sovereign" in the Cathedral, its data must flow through these refined layers:

1. **Protocol Extraction:** (e.g., `iracing-adapter.cjs`) - Shared memory or UDP intake.
2. **Intelligence Enrichment:** (e.g., `SessionEngine.cjs`) - Transforms raw values into "Driver DNA" and scored laps.
3. **Brokerage:** (e.g., `backendEmitter.cjs`) - Emits standardized events.
4. **IPC Bridge:** (e.g., `main.cjs`) - Namespaces data (e.g., `pmr:telemetryFrame`) and broadcasts to UI.
5. **Consumption:** (e.g., `useTelemetrySession.js`) - Uniform React hook for all dashboard widgets.

## 🏁 Verification Results

- **Launcher UI**: Grid renders correctly with 6 games and cinematic backgrounds.
- **App Spawning**: Electron correctly forks `apps/iracingApp.cjs` when selected.
- **History Retrieval**: Last session data is dynamically fetched from MongoDB for each game card.
- **Branding Pinning**: Navigation to a dashboard results in the game's icon being pinned in the top-level Layout.

# 📡 Cathedral Telemetry Golden Path

## Purpose
A single, concrete reference that defines **how any simulator’s telemetry flows** through the Cathedral architecture – from the game’s native output to the React UI.  The iRacing flow is the worked‑example; the PMR flow is the second concrete instance.  The generic pattern is extracted for future game adapters.

---

## 1. Layered Architecture
| Layer | Responsibility | Concrete iRacing | Concrete PMR |
|------|----------------|-------------------|--------------|
| **Simulation** | Native telemetry source | Shared‑memory (`IRSDKMemMapFileName`) | UDP multicast (`224.0.0.150:7576`) |
| **Ingestion** | Low‑level adapter (C/JS bridge) | `iracing‑adapter.cjs` (koffi) | `pmr‑listener.cjs` (dgram) |
| **Intelligence** | Session state, analysis, event bus | `SessionEngine.cjs` + classifiers (`DrivingStyleClassifier.cjs`, `RacecraftClassifier.cjs`, `PlaybookEngine.cjs`) | Same `SessionEngine.cjs` + unified `UnifiedTelemetrySample` + `normalizePMRTelemetry` |
| **Orchestration** | Electron main process, IPC broadcast | `main.cjs` (process.parentPort) | `main.cjs` (process.parentPort) |
| **Presentation** | UI hooks & components | `useIRacingSession.js` → `BrakeThrottleTrace.jsx` | `useTelemetrySession('pmr')` → `PmrDashboard.jsx` |

---

## 2. iRacing Concrete Flow (worked example)
```mermaid
graph TD
    A[Simulation: iRacing shared memory] --> B[Ingestion: iracing‑adapter.cjs (koffi)]
    B --> C[Intelligence: SessionEngine.cjs + classifiers]
    C --> D[Orchestration: main.cjs (IPC)]
    D --> E[Presentation: preload.cjs → useIRacingSession.js → BrakeThrottleTrace.jsx]
```
*Key contracts*: `iracing:telemetryFrame`, `SessionEngine.getContext()`, `useIRacingSession` hook, `BrakeThrottleTrace` UI component.

---

## 3. PMR Concrete Flow (second example)
Unlike iRacing's shared memory, PMR uses **UDP Multicast** for ingestion, requiring an additional normalization step to reach the unified intelligence layer.

```mermaid
graph TD
    A[Simulation: PMR UDP multicast] --> B[Ingestion: pmr‑listener.cjs]
    B -- "Raw UDP Packets" --> C[Normalization: normalizePMRTelemetry()
                → UnifiedTelemetrySample]
    C -- "Enriched Signals" --> D[Intelligence: SessionEngine.cjs (shared)]
    D -- "Context & Events" --> E[Orchestration: main.cjs (IPC)]
    E -- "Namespaced ID: pmr" --> F[Presentation: preload.cjs → useTelemetrySession('pmr') → PmrDashboard.jsx]
```

### PMR Key Contracts
- **Ingestion**: `pmr-listener.cjs` listens on `224.0.0.150:7576`.
- **Normalization**: `pmr-normalize.cjs` maps `UDPPacketType` to the `UnifiedTelemetrySample` schema.
- **IPC Namespace**: Uses the `pmr:` prefix for all telemetry events.
- **Hook**: Components consume data via `useTelemetrySession('pmr')`.
- **UI**: Rendering is handled by the dedicated `PmrDashboard.jsx`.

---

## 4. Generic Golden Path Pattern
1. **Game Adapter** – a thin module that reads the simulator’s native feed and emits a **standardised telemetry sample** (`UnifiedTelemetrySample`).
2. **Shared SessionEngine** – consumes the sample, updates lap/session state, runs any analysis classifiers, and emits enriched events via `backendEmitter.cjs`.
3. **Shared IPC** – `shared/ipc.cjs` forwards events to the Electron main process, namespacing channels as `${game}:telemetryFrame`.
4. **Hook** – `shared/hooks/useTelemetrySession(gameId)` subscribes to the namespaced channel and exposes a React state.
5. **Dashboard** – a game‑specific UI component consumes the hook and renders gauges, lap info, etc.

### Naming Conventions
- **Adapter file**: `<game>-adapter.cjs` (e.g., `iracing-adapter.cjs`, `pmr-adapter.cjs`).
- **IPC channel**: `${game}:telemetryFrame` (e.g., `iracing:telemetryFrame`, `pmr:telemetryFrame`).
- **Hook**: `useTelemetrySession(gameId)` – returns `{frame, status}`.
- **Event bus**: `shared/services/backendEmitter.cjs` – single source for all backend events.

---

## 5. Launcher Integration
The **Launcher** selects a game and spawns the appropriate **Game‑Specific App**.  Each app:
1. Imports the shared library (`shared/services/*`, `shared/hooks/*`).
2. Instantiates its adapter (`new IracingAdapter()` or `new PmrAdapter()`).
3. Calls `adapter.start()` → feeds `SessionEngine` → UI via namespaced IPC.
4. The launcher only needs to know the **game identifier** and the **entry script** (defined in `games.json`).

```mermaid
flowchart TD
    Launcher -->|select| GameApp[Game‑Specific App]
    GameApp --> Adapter[Game Adapter]
    Adapter --> SessionEngine[shared/services/SessionEngine]
    SessionEngine --> IPC[shared/ipc]
    IPC --> Renderer[React UI]
```

---

## 6. What Belongs Where
| Component | Location | Reason |
|-----------|----------|--------|
| `SessionEngine.cjs` | `shared/services/` | Core session logic, reusable across games |
| `backendEmitter.cjs` | `shared/services/` | Global event bus, single source of truth |
| Game adapters (`iracing-adapter.cjs`, `pmr‑listener.cjs`) | `backend/telemetry/<game>/` | Game‑specific ingestion code |
| Normalisation (`normalizePMRTelemetry`) | `backend/telemetry/<game>/` | Transforms raw data to `UnifiedTelemetrySample` |
| Hook (`useTelemetrySession`) | `shared/hooks/` | Generic React hook, parametrised by game |
| UI components (`BrakeThrottleTrace.jsx`, `PmrDashboard.jsx`) | Game‑specific UI folder (`iRacing/ui/`, `PMR/ui/`) | Visual representation for each simulator |
| IPC definitions | `shared/ipc.cjs` | Centralised channel naming & forwarding |

---

## 7. Next Steps
- Add the **PMR** concrete diagram to this doc (already included).
- Implement `shared/hooks/useTelemetrySession.js` if not present.
- Update `games.json` and the Launcher to use the `${game}:telemetryFrame` channel.
- Write unit tests for the generic adapter interface.

---

*This document lives at `docs/TelemetryGoldenPath.md` and serves as the contract for any future simulator integration.*

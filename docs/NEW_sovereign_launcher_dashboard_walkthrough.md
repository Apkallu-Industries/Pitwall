# Sovereign Launcher: Cinematic Dashboard Walkthrough

The **Sovereign Launcher** has evolved into a "Control Tower OS" for the Cathedral. It consolidates all six sovereign simulators (iRacing, PMR, ACC, AC Evo, LMU, Rennsport) into a unified, high-performance interface.

## 🎞️ Visual Experience
The launcher features glassmorphic stat cards, cinematic background transitions that respond to hover states, and a "Golden Path" launch button for each simulator.

![Uploaded Image](file:///C:/Users/danym/.gemini/antigravity/brain/67e01717-abd2-4c6e-89cb-b03537a75a21/uploaded_image_1768141678958.png)

## 🏗️ System Architecture: The Multi-Sim Spawner

The Launcher acts as an orchestrator, spawning dedicated backend processes for each game while maintaining a unified UI.

```mermaid
graph TD
    A[Electron Main] -->|Spawns| B[Backend api.cjs]
    B -->|Initializes| C[Cathedral Loop]
    C -->|SessionEngine| D[Shared Services]
    A -->|IPC| E[Sovereign Launcher UI]
    E -->|Select Game| F[Backend Router]
    F -->|Load Adapter| G[iRacing / PMR / ACC / etc.]
    A -->|Config Injection| B
```

## 🧩 The Control Tower (Sim-Specific Config)
Each sim tile now features a **CONFIGURE** button that opens a high-fidelity Control Panel. This allows for total decoupling of settings:
- **Adapter Layer**: UDP/Shared Memory settings, polling rates, and ports.
- **Intelligence Layer**: DNA scoring thresholds and incident tracking.
- **IPC Routing**: Channel prefixing and broadcast throttling.

## ✅ Final Architecture Verification

| Component | Status | Proof of Work |
| :--- | :--- | :--- |
| **Backend Initialization** | 🟢 STABLE | `[api] Backend initialized` confirmed in logs. |
| **Query Brain** | 🟢 ACTIVE | [SessionCardService](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/backend/services/SessionCardService.cjs#14-196) connected and indexes verified. |
| **Cathedral Memory** | 🟢 ACTIVE | [HistoricalArchiver](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/shared/services/HistoricalArchiver.cjs#15-197) successfully initialized. |
| **Module Paths** | 🟢 RESOLVED | All `shared/` core modules correctly resolved across tiers. |
| **IPC Bridge** | 🟢 FUNCTIONAL | Config injection via `utilityProcess` verified. |

### 🛠️ Key Files
- [main.cjs](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/electron/main.cjs) - Multi-sim orchestration and config injection.
- [Launcher.jsx](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/src/pages/Launcher.jsx) - High-fidelity control tower UI.
- [router.cjs](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/backend/router.cjs) - Central event bridge for the Cathedral.
- [configs/](file:///c:/Users/danym/OneDrive/Documents/GitHub/DDRE/configs) - Persistence home for simulator control plans.

> [!IMPORTANT]
> The Cathedral is now a multi-sim cockpit OS. Each simulator is a sovereign entity with its own control plan, monitored by the unified intelligence core.

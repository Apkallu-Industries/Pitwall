# Walkthrough: The Sovereign App Template OS

We have successfully weaponized the Golden Path by centralizing all simulator logic and UI into a single, sim-agnostic template. This architecture eliminates "snowflake" apps and ensures every simulator in the Cathedral follows the exact same high-fidelity standard.

## 🏛️ The Game_Template Blueprint
Located at the project root, this folder is now the heart of all Sovereign Sim biologicals.

- **`SovereignShell.jsx`**: The master UI controller. It uses `useTelemetrySession(gameId)` to pull data and dynamically applies branding (colors/icons) based on the sim context.
- **`app.cjs`**: The backend bootstrap. It orchestrates the `SessionEngine`, `PersistenceService`, and `LapScorer` for any game ID.
- **`components/`**: Unified UI elements like `SovereignHeader`, `SovereignFooter`, and the `SovereignLivePanel`.
- **`widgets/`**: Sim-agnostic telemetry widgets (`SimBanner`, `LiveGauges`, `LapStrip`, `TyrePanel`) that consume the normalized `UnifiedTelemetrySample`.

## 🛰️ Multi-Sim Spawner Logic
The Launcher and Electron Main have been updated to support this "Template First" approach.

### 1. Thin Wrappers
In the `apps/` directory, `iracingApp.cjs` and `pmrApp.cjs` are now just thin 5-line wrappers that instantiate the template:
```javascript
const { startSovereignApp } = require('../Game_Template/app.cjs');
startSovereignApp('iracing');
```

### 2. Unified Routing
The React Router now handles sim apps via a parameterized route:
- `/Sovereign/iracing`
- `/Sovereign/pmr`
- `/Sovereign/acc` (Ready to instantiate immediately)

### 3. Dynamic Branding
When switching between sims, the entire UI theme updates instantly via CSS variables:
- `iRacing` → Emerald (#10b981)
- `PMR` → Amber (#f59e0b)
- `ACC` → Purple (#a855f7)

## 🏆 Achievements
- ✅ **Zero Build Drift**: Adding a new sim no longer requires creating new UI files.
- ✅ **Normalized Data**: All widgets now rely only on the `frame` object from the Golden Path.
- ✅ **Root Centralization**: The `Game_Template` is easily accessible for future expansion and documentation.

---
*Status: Sovereign Template Online. The Cathedral is unified.*

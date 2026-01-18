# Audit of Game Folder Templates

## Overview
The DDRE repository contains six simulation folders, each intended to be a self‑contained application with its own `*_Template` directory. The goal is to ensure each template includes all required UI components, widgets, entry points, and supporting files so the Launcher (Switchboard) can load them independently without shared imports.

---
### 1. **ACC** (`c:\Dev\DDRE\ACC`)
- **Template Present**: `ACC_Template` ✅
- **Key UI Files**:
  - `SovereignHeader.jsx`, `SovereignFooter.jsx`, `SovereignLivePanel.jsx` – fully implemented.
  - `SovereignShell.jsx` – present.
  - `widgets/` folder contains 5 widgets (LapStrip, SpeedGauge, RpmGauge, etc.) ✅
- **Missing / Incomplete**:
  - No explicit **`index.js`** or **bootstrap** file that registers adapters and renders the root component.
  - No **README.md** describing the template structure.
  - `adapter/` folder exists but we did not inspect its contents – ensure adapters are exported for the template.
- **Status**: **Near‑complete** – only scaffolding files needed.

---
### 2. **ACE** (`c:\Dev\DDRE\ACE`)
- **Template Present**: `ACE_Template` ✅
- **Key UI Files**:
  - `SovereignHeader.jsx`, `SovereignFooter.jsx`, `SovereignShell.jsx` – present.
  - `widgets/LiveGauges.jsx` and other widget files exist.
- **Missing / Incomplete**:
  - No **`index.js`** / entry point.
  - No **README.md** for the template.
  - Verify that `adapter/` contains the ACE‑specific adapters and that they are exported.
- **Status**: **Near‑complete** – needs entry point and documentation.

---
### 3. **iRacing** (`c:\Dev\DDRE\iRacing`)
- **Template Present**: `iRacing_Template` ✅
- **Key UI Files**:
  - `SovereignShell.jsx` present.
  - `widgets/LapStrip.jsx` present.
- **Missing / Incomplete**:
  - No `components/` folder with `SovereignHeader.jsx` / `SovereignFooter.jsx` – these are currently only in the root of the template.
  - No **`index.js`** entry point.
  - No **README.md**.
  - Verify `adapter/` contains iRacing adapters and that they are wired.
- **Status**: **Partial** – UI component set is incomplete; scaffolding needed.

---
### 4. **LMU** (`c:\Dev\DDRE\LMU`)
- **Template Present**: `LMU_Template` ✅
- **Key UI Files**:
  - `SovereignHeader.jsx`, `SovereignFooter.jsx`, `SovereignShell.jsx` – present.
  - `widgets/ReplayTimelineWidget.jsx`, `CoachingOverlay.jsx`, `CalibrationPanel.jsx` – present.
- **Missing / Incomplete**:
  - No **`index.js`** entry point.
  - No **README.md**.
  - Ensure `adapter/` contains LMU adapters and they are exported.
- **Status**: **Near‑complete** – only scaffolding files needed.

---
### 5. **PMR** (`c:\Dev\DDRE\PMR`)
- **Template Present**: `PMR_Template` ✅
- **Key UI Files**:
  - `SovereignHeader.jsx`, `SovereignFooter.jsx`, `SovereignShell.jsx` – present.
  - `widgets/` folder contains typical widgets.
- **Missing / Incomplete**:
  - No **`index.js`** entry point.
  - No **README.md**.
  - Verify `adapter/` contains PMR adapters and they are exported.
- **Status**: **Near‑complete**.

---
### 6. **Rennsport** (`c:\Dev\DDRE\Rennsport`)
- **Template Present**: `Rennsport_Template` ✅
- **Key UI Files**:
  - No direct view of component files; need to inspect the template directory.
- **Missing / Incomplete**:
  - The listing did not show any component or widget sub‑folders – likely missing UI implementation.
  - No **`index.js`**, **README.md**, or adapters visible.
- **Status**: **Minimal** – template skeleton exists but requires full UI and adapter implementation.

---
## Summary of Findings
| Game | Template Exists | Core UI Components | Widgets | Entry Point (`index.js`) | README | Overall Status |
|------|----------------|-------------------|---------|------------------------|--------|----------------|
| ACC | ✅ | ✅ (Header, Footer, LivePanel) | ✅ (5 widgets) | ❌ | ❌ | Near‑complete |
| ACE | ✅ | ✅ (Header, Footer, Shell) | ✅ (LiveGauges, etc.) | ❌ | ❌ | Near‑complete |
| iRacing | ✅ | Partial (Shell only) | ✅ (LapStrip) | ❌ | ❌ | Partial |
| LMU | ✅ | ✅ (Header, Footer, Shell) | ✅ (3 widgets) | ❌ | ❌ | Near‑complete |
| PMR | ✅ | ✅ (Header, Footer, Shell) | ✅ (widgets) | ❌ | ❌ | Near‑complete |
| Rennsport | ✅ | ❌ (no components listed) | ❌ | ❌ | ❌ | Minimal |

## Next Steps (Proposed)
1. **Add missing entry point files** (`index.js` or `app.cjs`) for each template to bootstrap the UI and register adapters.
2. **Create README.md** in each `*_Template` describing the folder layout and launch process.
3. **Complete iRacing UI** – add `components` folder with `SovereignHeader.jsx`, `SovereignFooter.jsx`, and any missing widgets.
4. **Populate Rennsport template** – copy the component/widget structure used by other templates, then adapt to Rennsport specifics.
5. **Verify adapter exports** – ensure each template’s `adapter/` directory has an `index.js` that re‑exports the game‑specific adapters for the launcher to consume.
6. **Run a quick manual launch test** for each template (via the Switchboard) to confirm no shared imports are present.

Once you approve this audit and the proposed next steps, I can start creating the missing scaffolding files.

# 🏗️ DDRE - The Sovereign Launcher

> [!CAUTION]
> **ARCHITECTURAL LAW: SOVEREIGN ISLANDS ONLY**
> Every simulator MUST remain a root-level directory. Do NOT unify game folders.
> Read **[SOVEREIGN_ARCHITECTURAL_DOCTRINE.md](file:///c:/Dev/DDRE/SOVEREIGN_ARCHITECTURAL_DOCTRINE.md)** before making structural changes.

DDRE is a **Local-First Sovereign Switchboard** for sim racing. It is not a single application, but a launcher platform designed to host 100+ fully isolated, independent simulator apps.

## 🏛️ The Sovereign Doctrine
DDRE operates on the principle of **Architectural Sovereignty**:
- **100 Games = 100 Folders**: Each folder (ACC, iRacing, LMU) is a standalone app.
- **Zero Shared Logic**: No unified telemetry, no shared UI, no centralized adapters.
- **Native Correctness**: Each app speaks the raw, native language of its simulator with 100% fidelity.

See [SOVEREIGN_COMPLIANCE.md](file:///C:/Users/danym/OneDrive/Documents/GitHub/DDRE/SOVEREIGN_COMPLIANCE.md) for the mandatory integration contract.

## 🚀 Launcher Flow
1. **The Switchboard**: Select your sim from the launcher UI tiles.
2. **Context Boot**: The launcher identifies the game folder (e.g. `DDRE/ACC`).
3. **App Takeover**: The game's native `Template` and `Adapters` boot, taking total command of the UI and data pipeline.
4. **Isolated Operation**: 100% data fidelity, zero cross-game interference.

## 🧱 Sovereign Directory Structure
```text
DDRE/
├── ACC/                 # ACC Sovereign App (FULLY COMPLIANT)
│   ├── ACC_Template/    # UI Shell, Widgets, Tabs (Self-Contained)
│   ├── adapter/         # Native Shared Memory Readers
│   ├── structs/         # Native Memory Definitions
│   └── ...
├── iRacing/             # iRacing Sovereign App (Pending Migration)
├── apps/                # The Launcher Switchboard UI
└── SOVEREIGN_COMPLIANCE.md # The Mandatory Law
```

## 🎮 Getting Started
```bash
npm install
npm run dev:desktop
```
Select a game tile to boot its sovereign environment.

---
**Licensed to Black-Net Systems** • Made with ❤️ for sovereign sim racers

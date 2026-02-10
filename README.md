# 🏛️ DDRE: The Sovereign Cathedral

> **"Where raw telemetry meets synthetic intelligence."**

Welcome to the **Sovereign Cathedral**, a high-performance, federated operating system for sim-racing cockpit intelligence. DDRE (Digital Driver Research Environment) is not just a dashboard; it is a unified intelligence layer that bridges the gap between raw simulator data and human performance.

---

## 🌌 The Vision

DDRE is built on the **Sovereign Folder Blueprint**, an architectural doctrine that treats every simulator as an isolated "Micro-Island" while centralizing intelligence and UI within the "Cathedral Core."

-   **Deterministic Truth**: All data is validated against the **Switchboard Handshake v2** protocol.
-   **Synthetic Intelligence**: Integrated AI coaching powered by local LLMs (LM Studio) and cloud voices (ElevenLabs).
-   **Hardware Sovereignty**: Native bridges for Moza, SimHub, and unified telemetry streams.

---

## 🏛️ Architecture

The Cathedral follows a strict separation of concerns:

-   **`/src/core`**: The High Altar. Shared UI components, hooks, and the **Legend Engine**.
-   **`/src/sims`**: The Outer Isles. Dedicated UI shells for each simulator (ACC, iRacing, LMU, etc.).
-   **`/<SIM>/<SIM>_Template`**: The Engine Rooms. Resource-heavy Node.js sidecars that ingest telemetry and orchestrate AI.
-   **`/electron`**: The Switchboard. The central nervous system regulating IPC and system-level orchestration.

---

## 🤝 The Switchboard Handshake v2

Every sovereign island must perform a formal handshake with the Cathedral upon awakening. This protocol ensures:
1.  **Identity Verification**: `gameId` and `displayName` registration.
2.  **Capability Advertisement**: Supported streams (Telemetry, AI, Voice).
3.  **Readiness Synchronization**: The UI remains in a cinematic boot state until the first telemetry pulse confirms bridge stability.

---

## 🚀 Getting Started

### 🛠️ Prerequisites
-   **Node.js** (v18+)
-   **Electron** (v30+)
-   **LM Studio** (For localized AI coaching)

### ⚡ Installation
```bash
git clone [repository-url]
cd DDRE
npm install
```

### 🏁 Execution
To launch the complete Cathedral environment:
```bash
npm run desktop
```

For development with live-reloading:
```bash
npm run dev:desktop
```

---

## 🏎️ Supported Sim Islands
- 🏁 **iRacing** (Native Shared Memory)
- 🏁 **Assetto Corsa Competizione** (Sovereign Bridge)
- 🏁 **Assetto Corsa EVO** (Physics Scanner Intake)
- 🏁 **Le Mans Ultimate** (Hybrid REST/UDP)
- 🏁 **Rennsport** (Switchboard Integration)
- 🏁 **Project Motor Racing** (SimHub Triple-Intake)

---

## 🛡️ Sovereignty & Security
DDRE respects data sovereignty. All telemetry remains local unless explicitly bridged to authorized AI endpoints. The project uses a **Self-Defending Schema** to validate all inter-process messages.

---

*“The Cathedral does not just listen; it understands.”*

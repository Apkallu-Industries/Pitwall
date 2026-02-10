# 🏛️ DDRE Sovereign Compliance Audit
**Mandatory Mandate for All Agents & Contributors**

This is the law of the Cathedral. Every simulation integrated into DDRE must satisfy this audit. Failure to comply results in immediate architectural rejection.

## 1. Launcher Doctrine
- **The Launcher is a Switchboard, NOT a Router**: Clicking a game tile boots a separate app context.
- **No Shared UI/State**: Each game folder owns its entire lifecycle from load to termination.
- **Switchboard Logic**: The launcher loads the game folder → loads its `Template` → hands over control.

## 2. Folder Sovereignty (1 Sim = 1 Folder)
Each game (ACC, iRacing, LMU, PMR, etc.) MUST be a standalone operational domain in the root directory. This is mandated by the **[Law of Languages](file:///c:/Dev/DDRE/SOVEREIGN_ARCHITECTURAL_DOCTRINE.md)**.
**Mandatory Contents per Folder:**
- `*_Template/`: The entire UI shell (Components, Widgets, Tabs).
- `adapter/`: Raw memory/UDP readers (Native only).
- `structs/`: Memory definitions.
- `vault/`: Game-specific data storage logic.
- `orchestrator/`: Game-specific flow control.

**❌ PROHIBITED**: Importing anything from global root folders (`src/`, `shared/`, `electron/adapters/`) except for core Node.js/Electron modules.

## 3. Template Sovereignty
- **UI Shell**: Each game defines its own `SovereignShell.jsx`.
- **Zero Shared UI**: If the game needs a `Button`, `Tab`, or `Gauge`, it must define it within its own folder.
- **❌ PROHIBITED**: Importing from `@/components/ui/` or `src/pages/`.

## 4. Telemetry Sovereignty
- **Native Only**: 100% direct access to the game's original data structures.
- **Zero Normalization**: No shared "Unified Telemetry" models.
- **Isolation**: Game A's reader must never impact or be visible to Game B. No `AdapterManager` spanning sims.

## 5. Database Sovereignty
- **Sovereign Collections**: Each game uses its own MongoDB collections (e.g., `acc_sessions`, `acc_laps`).
- **No Shared Repositories**: Repositories for telemetry/sessions must be defined inside the game folder's logic.

## 6. IPC Sovereignty
- **Local Handlers**: IPC registration must happen within the game's context.
- **❌ PROHIBITED**: Centralized `telemetryHandlers.js`.

## 7. LLM Sovereignty
- **Native Prompting**: Analysis logic must be native to the game's physics and setup philosophy.
- **No Fallback Parsers**: Generic setup cards are forbidden.

---

### THE 5 QUESTIONS OF SOVEREIGNTY (The Litmus Test)
1. Does this code live inside a game folder?
2. Does this code depend on **anything** outside its game folder (excluding Node/Electron)?
3. Does this code introduce or use shared logic?
4. Does this code attempt to "unify" or "normalize" different sims?
5. Could this code break if another game folder is deleted?

**If you answer "NO" to 1&5 or "YES" to 2, 3, or 4: THE CODE IS REJECTED.**

---

**LINEAGE INTEGRITY: UNBROKEN**
**THE GREAT ISLANDING: COMPLETE**
**CATHEDRAL EPOCH 1.0**


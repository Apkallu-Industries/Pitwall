# 🏛️ The Cathedral Sovereign Integration Contract

> **CRITICAL LAW FOR ALL AGENTS**
> 
> "Every game is a sovereign app, governed by its own folder, logic, and legend."
> — Dany, Architect of DDRE

## 1. No Unified Abstractions
Do **NOT** attempt to create a "Unified Telemetry Model" that covers all games. 
- iRacing data stays in `iRacing/`
- ACC data stays in `ACC/`
- LMU data stays in `LMU/`

Abstractions lead to fidelity loss, stale data, and debugging hell. We do not "normalize" units or fields across the whole app. We transform them **per game** in each game's own template.

## 2. One Folder, One Sim, One Language
Each game folder (e.g., `ACC/`) MUST be a standalone operational domain. It should contain its own:
- **Adapters**: Raw memory/UDP readers.
- **structs**: Memory layout definitions.
- **Template**: React components and view logic.
- **Transformers**: Logic that maps **native** game fields directly to **native** UI props.

## 3. Data Flow Discipline
The pipeline MUST be direct:
`Game` -> `Native Reader` -> `Native Transformer` -> `Native UI`

Bypassing the global `telemetryMapper.cjs` is **REQUIRED** for new integrations to ensure 100% data fidelity.

## 4. Why This Exists
Unification is a luxury that costs correctness. In sim racing, 1 km/h is not always the same 1 km/h across different engines. 
By keeping each sim sovereign, we ensure:
- **Zero Drift**: No accidental bleed between games.
- **Perfect Fidelity**: The UI sees exactly what the game engine sees.
- **Scalable Sovereignty**: Adding a 100th game is as simple as adding a 100th folder.

---
**Violation of this contract is a breach of the Cathedral's integrity.**

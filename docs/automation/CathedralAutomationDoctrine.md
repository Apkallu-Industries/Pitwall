# Cathedral Automation Doctrine (CAD) v1.1

## 📜 The Core Laws

### 🏛️ The First Law: Sim-Agnostic Intent
The Cathedral speaks in **Universal Verbs**. No command shall ever contain simulator-specific syntax or nomenclature. 
- *Correct*: `SET_PIT_FUEL`
- *Incorrect*: `ACC_NAVIGATE_TO_FUEL_MENU`

### 🏛️ The Second Law: Deterministic Rituals
Every automation action is a **Ritual**. It must be repeatable, predictable, and follow a strict sequence.
1. **Pre-condition**: Ensure the sim or process is in the correct state.
2. **Action**: Dispatch the universal command.
3. **Verification**: Confirm state change (via SAP - Sidecar Acknowledgement Protocol).

### 🏛️ The Third Law: Sovereignty of the Brain
The `AutomationManager` is the sole source of authority. No simulator sidecar shall ever make autonomous decisions. SIDE-EFFECTS are allowed for error handling, but the **Intent** must always originate from the Cathedral Brain or the Strategist Layer.

### 🏛️ The Fourth Law: Divergent Implementation, Convergent Behavior
Each simulator may use a different interaction method (AHK, SDK, Memory), but the **Result** must be identical across all platforms for the same command.

### 🏛️ The Fifth Law: Failsafe Execution
If a sidecar cannot verify the outcome of a command, it must report a `STATE_UNCERTAIN` error immediately. It is better to fail safely than to execute the wrong action in a live race.

---

## 🔱 The Dual-Lineage Nervous System (Phase 4)
The Cathedral interacts with the simulator's nervous system through two primary lineages.

1.  **Heritage Lineage (Static Anchoring)**:
    - **Method**: Fixed memory offsets and Shared Memory (ShM) blocks.
    - **Sims**: ACC, ACE, iRacing.
    - **Actuator**: `WriteSharedMemory`.
2.  **UDP Lineage (Dynamic Injection)**:
    - **Method**: Direct Process Memory Injection via UDP-triggered offsets.
    - **Sims**: PMR.
    - **Actuator**: `ExecuteMemoryRitual`.

**Doctrinal Rule**: Memory injection is the preferred method for the "Golden Path." Optical/Input-based automation is reserved as a legacy fallback or for sims without memory-write capability.

---

## 🔱 The Strategist Layer (Phase 5: "Newey Mode")
The Cathedral possesses a **Mind** capable of thinking in stints.

1.  **Intent Generation**: Predictions from `StrategyEngine.cjs` become candidates for rituals.
2.  **Tactical Confirmation**: The driver (or an authorized AI agent) must "Arm" a strategist-prepared ritual before it enters the RLC lifecycle.
3.  **Proactive State awareness**: The strategist layer consumes unified telemetry to project future states (Laps to Empty, Tyre Cliffs) and stages rituals in anticipation.

---

## 🔱 The Ritual Lifecycle (RLC) v1.1
1. **Intake**: Command received via `AutomationManager`.
2. **Capability Check**: Verify sim support via `CapabilityManifest.cjs`.
3. **Anchoring**:
    - *Optical*: Locate target UI elements via image scanning.
    - *Memory*: Resolve memory pointers and process handles.
4. **Action Sequence**: Execute the deterministic ritual (Key chain or Memory Write).
5. **Perception Loop**: Verify the change (e.g., check if the internal fuel variable changed).
6. **SAP Acknowledgement**: Final status reported back to the brain.

---

## 📊 Appendix: Sovereign Lineage Diagram
Refer to [Sovereign_Lineage_Diagram.md](./Sovereign_Lineage_Diagram.md) for the visual representation of this metamorphosis.

---
*Codified to protect the cockpit from chaos. v1.1 - The Era of Memory and Mind.*

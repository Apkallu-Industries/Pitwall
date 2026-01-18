# Cathedral Automation Doctrine (CAD) v1.0

## 📜 The First Law: Sim-Agnostic Intent
The Cathedral speaks in **Universal Verbs**. No command shall ever contain simulator-specific syntax or nomenclature. 
- *Correct*: `SET_PIT_FUEL`
- *Incorrect*: `ACC_NAVIGATE_TO_FUEL_MENU`

## 📜 The Second Law: Deterministic Rituals
Every automation action is a **Ritual**. It must be repeatable, predictable, and follow a strict sequence.
1. **Pre-condition**: Ensure the sim is in the correct state (e.g., MFD open).
2. **Action**: Dispatch the universal command.
3. **Verification**: Confirm state change (via SAP - Sidecar Acknowledgement Protocol).

## 📜 The Third Law: Sovereignty of the Brain
The `AutomationManager` is the sole source of authority. No simulator sidecar shall ever make autonomous decisions. SIDE-EFFECTS are allowed for error handling, but the **Intent** must always originate from the Cathedral Brain.

## 📜 The Fourth Law: Divergent Implementation, Convergent Behavior
Each simulator may use a different interaction method (AHK, SDK, Memory), but the **Result** must be identical across all platforms for the same command.

## 📜 The Fifth Law: Failsafe Execution
If a sidecar cannot verify the outcome of a command, it must report a `STATE_UNCERTAIN` error immediately. It is better to fail safely than to execute the wrong action in a live race.

---
*Codified to protect the cockpit from chaos.*

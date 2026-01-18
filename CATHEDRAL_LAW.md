# 🏛️ Sovereign Architectural Doctrine

**CRITICAL INSTRUCTION FOR ALL AGENTS (AI AND HUMAN)**
**FAILURE TO FOLLOW THESE RULES IS A DESTRUCTIVE ACTION.**

This project follows a strict "Sovereign Island" architecture. Do not attempt to "organize", "unify", or "group" these islands.

## 🛑 Rule 1: Absolute Sovereignty
**Every simulator MUST be a root-level directory.**
- ✅ Correct: `C:\Dev\DDRE\ACC`, `C:\Dev\DDRE\iRacing`, `C:\Dev\DDRE\PMR`
- ❌ Forbidden: `C:\Dev\DDRE\Games\ACC`, `C:\Dev\DDRE\sims\iRacing`

## 🛑 Rule 2: Separation of Concerns
1. **The Launcher**:
   - Files relating to the global launcher, selection UI, and unified switchboard stay in `src/pages/Launcher.jsx` and related `src/` folders.
   - The launcher lives in the core project structure.
2. **The Sovereign Apps**:
   - ALL UI, Game-related logic, Adapters, Transformers, and Templates for a specific game MUST live within that game's root folder.
   - Example: All ACC-specific UI widgets MUST be in `C:\Dev\DDRE\ACC\ACC_Template`.

## 🛑 Rule 3: No Unified Paths
- Do NOT create shared "Games" directories or aliases that group simulators together.
- Each sim is an independent "Sovereign Island" with its own ecosystem.

## 🛑 Rule 4: Read the README First
The `README.md` also codifies these laws. Any attempt to modify these top-level structures without explicit user confirmation of "Breaking Sovereignty" is a failure of logic.

---

# 📜 The Cathedral Law: Simulations as Languages

Each simulator is a sovereign nation with its own dialect, laws, rituals, and physics grammar. Unifying them is not a simplification; it is an act of linguistic and architectural destruction.

### **The Grammars of Sovereignty**
- **ACC** speaks in shared memory blocks, specific physics tick rates, tyre thermals, and traction control maps.
- **iRacing** speaks in telemetry channels, session strings, car class IDs, and pit command packets.
- **PMR** speaks in ACEVO blocks, static/graphics separation, and unique timing models.

### **The Five Pillars of Linguistic Integrity**
1. **Sovereign Domains**: `C:\Dev\DDRE\ACC`, `C:\Dev\DDRE\iRacing`, `C:\Dev\DDRE\PMR` — No merging. No cross-pollution.
2. **Sovereign Adapters**: Each adapter is built specifically for the unique grammar of its sim.
3. **Sovereign Assets**: Each sim maintains its own visual and identity assets.
4. **Sovereign Rituals**: Each sim follows its own physics, quirks, and lifecycle rules.
5. **Sovereign Languages**: ACC ≠ iRacing ≠ PMR. They are distinct languages that cannot be forced into a single file.

Any agent attempting to "normalize" or "group" these languages is breaking the Cathedral.

---
*Signed in the code of the Cathedral. Sovereignty is the only path.*

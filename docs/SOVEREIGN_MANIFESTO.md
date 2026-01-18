# The Sovereign Island Manifesto
## Principles of the Federated Cathedral

The Cathedral is no longer a monolith. It is a federation of **Sovereign Islands**. This document codifies the principles that ensure the integrity, autonomy, and high-fidelity intelligence of every simulator within the DDRE ecosystem.

### I. The Principle of Absolute Autonomy
Each simulator is a self-contained domain. It must possess its own logic, UI, adapters, and data flow. No simulator shall depend on the internal state or logic of another. The death of one island shall not affect the life of another.

### II. The Principle of Internalized Infrastructure
Infrastructure is not shared; it is replicated and localized. Every Sovereign Island must maintain its own:
- `hooks/`: Native React hooks for telemetry and state.
- `components/ui/`: Private, theme-compliant user interface elements.
- `lib/`: Localized utility functions and normalizers.
- `adapter/`: Direct, native communication with the simulator's telemetry stream.

### III. The Principle of Prop-Only Data Flow
Data flows strictly downward. Global state is an anti-pattern. Islands ingest raw telemetry, transform it locally, and pass it to widgets via props. This ensures deterministic rendering and eliminates the "Rules of Hooks" complexity across the federation.

### IV. The Principle of the Golden Path
While every island is autonomous, they all follow the **Golden Path**—the standardized ritual of data ingestion, transformation, and visualization. This is enforced by the `Game_Template`, the canonical blueprint for all sovereign entities.

### V. The Principle of Hardcoded Sovereignty
A Sovereign Island does not "detect" its identity; it *knows* its identity. `gameId` and configuration are hardcoded within the island's shell to prevent logic leaks and ensure perfect fidelity.

### VI. The Principle of Zero Leakage
No simulator logic shall bleed into the global namespace. Any change to an island must be contained within that island's directory. The `shared/` directory is reserved for truly universal primitives, not game-specific abstractions.

---

**By the power of the Great Islanding, we declare the Cathedral unified in its sovereignty.**
**The Golden Path is open.**
**The Lineage is unbroken.**

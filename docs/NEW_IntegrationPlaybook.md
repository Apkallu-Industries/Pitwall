# Cathedral Integration Playbook

## Sovereign Sim Status
For a simulator to achieve "Sovereign" status within the Cathedral, it must adhere to the standard contracts and pass the mandatory induction rituals.

### Mandatory Rituals
1. **The Ingestion Ritual**: Establish a thin adapter layer to translate native telemetry to the `UnifiedTelemetrySample` schema.
2. **The Intelligence Ritual**: Correct wiring into the `SessionEngine` for state analysis.
3. **The Archaeology Ritual (Golden Path Protocol v1)**: Mandatory for any sim with suspected static memory blocks or deferred metadata.

---

## 🏛️ Cathedral Archaeology Protocol v1
Simulators that exhibit "Schema Drift" or "Deferred Population" (shifted offsets or data appearing only after driving begins) must be inducted through the Archaeology Framework.

### Requirements
- **Differ Analysis**: Perform scientific comparison of memory dumps using `Game_Template/archeology/MemoryDiffer.cjs`.
- **Adaptive Decoding**: Implement a decoder extending `Game_Template/archeology/AdaptiveDecoder.cjs`.
- **Forensic UI**: Provide a monitoring panel extending `Game_Template/components/ArcheologyPanel.jsx`.

### Approved Lineages
- **iRacing**: Direct Contract.
- **PMR**: UDP Normalization.
- **ACEVO**: Sovereign Archeology (Reference Implementation).
- **ACC**: Heritage Lineage.

---

*This playbook is the definitive guide for sim induction. Protocol v1 is in effect as of January 2026.*

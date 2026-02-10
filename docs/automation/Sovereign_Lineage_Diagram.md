# 📊 Sovereign Lineage Diagram

This diagram visualizes the transition from the **Old World** (Simulator Controller) to the **New World** (The Cathedral).

```mermaid
graph TD
    subgraph "The Old World (Legacy Toolset)"
        SC[Simulator Controller] --> IM[ImageSearch/Pixel Checks]
        SC --> SR[Scripted Rules/Lua]
        SC --> BB[Button Box Mappings]
        SC --> HP[Heuristic Pitstops]
    end

    subgraph "The Transition (Phase 1-3)"
        UCC[Universal Command Contract]
        AS[Sidecar Actuator]
        RC[Ritual Console]
    end

    subgraph "The New World (The Cathedral)"
        OS[Cathedral Cockpit OS]
        OS --> Perception[🔥 Perception: RLC/SAP Doctrine]
        OS --> Memory[🔥 Memory: Lineage Injection]
        OS --> Strategy[🔥 Strategy: Newey Mode]
        OS --> Intelligence[🔥 Intelligence: AI Advisor]
    end

    %% Evolutionary Links
    IM -. Evolution .-> Perception
    SR -. Evolution .-> Memory
    BB -. Evolution .-> RC
    HP -. Evolution .-> Strategy

    %% Direct Control Logic
    Perception --> OS
    Memory --> OS
    Strategy --> OS
    Intelligence --> OS
```

### 🏮 Key Evolutionary Nodes
- **Perception**: From "looking at pixels" to "codified ritual lifecycles."
- **Memory**: From "sending keypresses" to "direct process memory injection."
- **Strategy**: From "scripted timers" to "predictive stint modeling."
- **Intelligence**: From "static rules" to "dynamic AI-local synthesis."

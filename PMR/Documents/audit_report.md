# Audit Report: Simulator Controller

## Executive Summary
**Simulator Controller** is a sophisticated, modular, and highly extendable automation and AI ecosystem for Sim Racing. While its core is built on **AutoHotkey (AHK)**, it leverages **C#**, **C++**, and **ASP.NET Core** for high-performance telemetry acquisition, low-level system integration, and collaborative features.

The project is far more than a simple "Macro" tool; it is a full-scale tactical intelligence system that rivals professional racing tools in depth and complexity.

## System Architecture

The system follows a tiered "Bridge" architecture that separates data acquisition, logical processing, and user interaction.

```mermaid
graph TD
    Sim[Simulator: ACC, AC, PMR, iRacing, etc.] -->|Raw Data| Bridge[C# Telemetry Bridges]
    Bridge -->|INI-formatted Data| Core[AHK Core Framework]
    Core -->|Facts| RETE[RETE Rule Engine]
    RETE -->|Decisions| Manager[Assistant Manager]
    Manager -->|Actions/Speech| User[User Interface / Voice]
    LLM[Large Language Model] <-->|Function Calling| Manager
```

### 1. Data Intake (The Bridges)
Instead of handling telemetry directly in AHK, the project uses dedicated CLI tools (mostly C#) for each simulator.
- **Role**: Spawns as a background process, attaches to Shared Memory or UDP streams, and outputs a normalized text-based "State" (INI format).
- **Decoded PMR Protocol**: Found in [PMRUDPProtocol.cs](file:///C:/Users/danym/OneDrive/Documents/GitHub/DDRE/Simulator-Controller-main/Sources/Special/PMR%20UDP%20Connector/PMR%20UDP%20Connector/PMRUDPProtocol.cs). This provides the exact offsets and structures for PMR telemetry (Version 1 & 2), including high-fidelity physics and participant states.

### 2. The Brain (RETE Engine)
The tactical decisions (e.g., "Is the damage worth fixing?", "What's the optimal pit window?") are handled by a custom-built **RETE-based rule engine**.
- **Location**: [Sources/Assistants/Rules](file:///C:/Users/danym/OneDrive/Documents/GitHub/DDRE/Simulator-Controller-main/Sources/Assistants/Rules)
- **Rulesets**: Covers everything from [Race Engineer](file:///C:/Users/danym/OneDrive/Documents/GitHub/DDRE/Simulator-Controller-main/Sources/Assistants/Rules/Race%20Engineer.rules) logic (pitstops, fuel, tyres) to [Driving Coach](file:///C:/Users/danym/OneDrive/Documents/GitHub/DDRE/Simulator-Controller-main/Sources/Assistants/Rules/Driving%20Coach.rules) comparison.

### 3. AI Assistants (The Agents)
The project features specialized AI agents:
- **Race Engineer**: Manages the car's state and pit strategy.
- **Race Strategist**: Analyzes the overall race situation/multi-car data.
- **Race Spotter**: Real-time positional warnings and incident detection.
- **Driving Coach**: Telemetry-driven corner analysis and live feedback.
These use **Natural Language Processing (NLP)** through a combination of local grammars and LLM integration (GPT-4+, local Llama/Mistral via Ollama).

### 4. Collaborative Features (Team Server)
A dedicated **ASP.NET Core** server allows sharing real-time telemetry, pitstop plans, and driver swaps across multiple team members over the web.

## Key Findings for DDRE

> [!IMPORTANT]
> **PMR Integration Reference**
> The [PMR UDP Connector](file:///C:/Users/danym/OneDrive/Documents/GitHub/DDRE/Simulator-Controller-main/Sources/Special/PMR%20UDP%20Connector/PMR%20UDP%20Connector/PMRUDPProtocol.cs) contains the "Source of Truth" for PMR telemetry. This can be used to significantly improve the DDRE PMR Adapter.

> [!TIP]
> **RETE Logic Portability**
> The pitstop calculation logic (fuel Targets, tyre life, damage impact) in the [Rules](file:///C:/Users/danym/OneDrive/Documents/GitHub/DDRE/Simulator-Controller-main/Sources/Assistants/Rules) folder is a treasure trove of sim-racing tactical knowledge that could be adapted into DDRE's `SessionEngine`.

## Technical Recommendations
1.  **Extract PMR Structs**: Map the C# structs in `PMRUDPProtocol.cs` directly to DDRE's `pmr-structs.cjs`.
2.  **Analyze RETE Patterns**: Study the damage impact and pitstop window calculations to enhance DDRE's AI Coaching.
3.  **Bridge Potential**: While DDRE uses a JS/Node.js intake, the C# bridges in Simulator-Controller are extremely efficient and could serve as a fallback or reference for simulators with complex binary memory maps (like AMS2 or R3E).

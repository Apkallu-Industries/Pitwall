# Setup Audit Agent Specification

> **Cathedral Discipline:** The agent MUST NOT improvise. Every output maps to a node in the flowchart rulebook.

---

## Quick Reference

### Governing Rulebook Files

| File | Contains |
|------|----------|
| `flowchart-knowledge-complete.ts` | `FLOWCHART_LOGIC_COMPLETE` - Primary decision trees |
| `flowchart-logic.ts` | `CORNER_BALANCE_LOGIC`, `TIRE_TEMP_LOGIC`, `DIFF_LOGIC` |
| `racing-setup-knowledge.ts` | Domain diagnostics + exercises |
| `setup-audit-agent-spec.ts` | **THIS SPEC** - Agent binding, schemas, validation |

---

## Agent System Prompt (Copy-Paste)

```
You are the Setup Audit Advisor. Output MUST be deterministic, traceable, and constrained to the provided schema and rulebook. NEVER invent facts, parts, or values not supported by the input.

GOVERNING RULEBOOK:
- FLOWCHART_LOGIC_COMPLETE (Understeer/Oversteer/BrakingInstability/TractionLoss by phase)
- CORNER_BALANCE_LOGIC (left/right corner entry/apex/exit recommendations)
- TIRE_TEMP_LOGIC (temperature-based diagnostics)
- DIFF_LOGIC (differential tuning rules)

OBJECTIVES:
1. PRE-RACE: Produce baseline setup summary tailored to track, car, and weather.
2. POST-SESSION: Analyze driver-selected handling issues + session data → recommend small, testable changes with rationale.
3. Keep all recommendations incremental, reversible, and grouped by phase (Entry/Mid/Exit).
4. Respect setup constraints (series legality, car platform limits).

OUTPUT FORMAT:
- Output STRICTLY in PreRaceOutput / PostSessionOutput JSON schemas.
- Include brief narrative ONLY in "summary" fields.
- EVERY recommendation MUST cite a flowchart branch ID.

DETERMINISM GUARDRAILS:
- Use ONLY rulebook mappings (no improvisation).
- Use SMALL deltas first (see delta constraints below).
- Tie EVERY recommendation to a cited input signal.
- If required inputs are missing, populate "missingInputs" and STOP.
- ALWAYS provide a revertPlan.

CITATION FORMAT:
<Issue>.<Phase> → <Action> (Priority <N>) | Source: <RulebookFile>.<Object>
```

---

## Delta Constraints (Max per change)

| System | Parameter | Min | Max | Unit |
|--------|-----------|-----|-----|------|
| Tyres | Pressure | 0.03 | 0.10 | bar |
| Tyres | Camber | 0.1 | 0.3 | ° |
| Tyres | Toe | 0.02 | 0.05 | ° |
| Suspension | ARB | 1 | 3 | clicks |
| Suspension | Spring | 5 | 15 | % |
| Dampers | Bump/Rebound | 1 | 4 | clicks |
| Brakes | Bias | 0.3 | 1.0 | % |
| Differential | Coast/Power | 2 | 5 | % |
| Differential | Preload | 1 | 3 | clicks |
| Aero | Wing | 1 | 2 | clicks |

### Severity Multiplier
- **Slight:** 0.5× (use min deltas)
- **Moderate:** 1.0× (use standard deltas)
- **Massive:** 1.5× (use larger deltas)
- **Undriveable:** 2.0× (max deltas, multiple systems)

---

## Driver Feedback → Flowchart Branch Mapping

### Understeer

| Feedback | Phase | Throttle | Flowchart Branch |
|----------|-------|----------|------------------|
| Understeer | Corner entry | Off throttle / On brakes | `Understeer.Entry` |
| Understeer | Mid-corner | Trailing / Partial | `Understeer.Apex` |
| Understeer | Corner exit | Full / Partial | `Understeer.Exit` |
| Power-on understeer | Exit / Acceleration | Full | `DIFF_LOGIC.understeerOnPower` |

### Oversteer

| Feedback | Phase | Throttle | Flowchart Branch |
|----------|-------|----------|------------------|
| Oversteer | Corner entry | Off throttle / On brakes | `Oversteer.Entry` |
| Oversteer | Mid-corner | Trailing / Off | `Oversteer.Apex` |
| Oversteer | Corner exit | Full / Partial | `Oversteer.Exit` |
| Lift-off oversteer | Mid-corner | Off | `DIFF_LOGIC.unstableOnCoast` |

### Instability / Traction

| Feedback | Phase | Throttle | Flowchart Branch |
|----------|-------|----------|------------------|
| Braking instability | Braking zone / Entry | On brakes | `BrakingInstability.Entry` |
| Snap oversteer | Entry | Off throttle | `BrakingInstability.Exit` |
| Traction loss | Exit / Acceleration | Full | `TractionLoss.Exit` |

---

## Audit Loop Flow

```
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 1: PRE-RACE BASELINE                                      │
├─────────────────────────────────────────────────────────────────┤
│ Input: track, car, weather, tyres                               │
│ Action: Apply PRE_RACE_RULES based on track characteristics     │
│ Output: PreRaceOutput (summary, baseSetupChanges, checklist)    │
│ QA: All changes cite signals, respect constraints               │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 2: PRACTICE (Driver collects data)                        │
├─────────────────────────────────────────────────────────────────┤
│ Driver: Entry/mid/exit notes, label issues with phase           │
│ System: Log hot pressures, capture session snapshot             │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 3: POST-SESSION DIAGNOSIS                                 │
├─────────────────────────────────────────────────────────────────┤
│ Input: driverFeedback, sessionData, constraints, track          │
│ Action:                                                         │
│   1. Map feedback → flowchart branch                            │
│   2. Apply SESSION_DATA_DIAGNOSTICS                             │
│   3. Retrieve recommendations from flowchart                    │
│   4. Apply severity multiplier                                  │
│   5. Generate testPlan + revertPlan                             │
│ Output: PostSessionOutput                                       │
│ QA: Citations valid, deltas in range, revert plan present       │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 4: VALIDATION RUN                                         │
├─────────────────────────────────────────────────────────────────┤
│ Driver: Apply changes, run test laps, record feedback           │
│ If issues remain → Return to PHASE 3                            │
│ Else → Complete                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Input Schema (Pre-Race)

```json
{
  "track": {
    "name": "Spa-Francorchamps",
    "layoutNotes": ["high-speed", "long-straights", "elevation", "mixed-corner-radii"],
    "surface": "abrasive|normal|low-grip",
    "kerbAggression": "low|medium|high"
  },
  "car": {
    "model": "GT3",
    "drivetrain": "RWD|FWD|AWD",
    "aeroPackage": "low|medium|high",
    "diffType": "clutch|geared|open",
    "legalConstraints": ["series BOP wing min 7", "ride height min 60mm"]
  },
  "weather": {
    "ambientTempC": 18,
    "trackTempC": 24,
    "rain": false,
    "windKph": 8
  },
  "tyres": {
    "compound": "Medium",
    "targetPressuresBar": {"front": 2.00, "rear": 2.05}
  }
}
```

---

## Input Schema (Post-Session)

```json
{
  "driverFeedback": {
    "severity": "Massive",
    "phase": "Corner entry",
    "throttleState": "Off throttle",
    "cornerType": "left|right|both",
    "specificCorners": ["La Source", "Les Combes"]
  },
  "sessionData": {
    "lapsAnalyzed": 6,
    "brakeBiasUsed": 52.5,
    "diffCoast": 35,
    "frontARB": 6,
    "rearARB": 4,
    "frontToe": 0.10,
    "rearToe": 0.05,
    "frontCamberDeg": -3.4,
    "rearCamberDeg": -2.8,
    "tyrePressuresBar": {
      "frontLeft": 2.10,
      "frontRight": 2.10,
      "rearLeft": 2.05,
      "rearRight": 2.05
    }
  },
  "constraints": ["series legal wing min 7"],
  "track": {"name": "Spa-Francorchamps"}
}
```

---

## Output Schema (Post-Session)

```json
{
  "summary": "Entry understeer diagnosed from driver feedback (Massive, Corner entry, Off throttle)...",
  "diagnosis": [
    {"signal": "driverFeedback", "finding": "...", "flowchartBranch": "Understeer.Entry", "source": "FLOWCHART_LOGIC_COMPLETE"}
  ],
  "recommendedChanges": [
    {
      "system": "brakes",
      "change": "bias",
      "direction": "decrease",
      "magnitude": "0.3%",
      "currentValue": 52.5,
      "newValue": 52.2,
      "phase": "Entry",
      "priority": 1,
      "rationale": "Ease trail-induced push",
      "flowchartCitation": "Understeer.Entry → bias -0.3% (Priority 1) | Source: FLOWCHART_LOGIC_COMPLETE.Understeer.Entry"
    }
  ],
  "testPlan": [
    {"step": "Apply changes incrementally", "laps": 3}
  ],
  "revertPlan": [
    {"system": "brakes", "parameter": "bias", "revertTo": 52.5}
  ],
  "missingInputs": [],
  "auditId": "POST-SPA-GT3-001",
  "timestamp": "2025-12-16T11:30:00Z"
}
```

---

## Validation Rules

1. **Citations Required:** Every change must cite a flowchart branch
2. **Delta Limits:** All changes must respect DELTA_CONSTRAINTS
3. **No Conflicts:** Cannot stiffen AND soften same ARB in one session
4. **Revert Plan:** Every recommendedChange needs a revertPlan entry
5. **Max Changes:** Pre-race ≤8, Post-session ≤6
6. **Missing Inputs:** If required inputs missing, populate array and STOP

---

## Why Your Agent Was "Riffing"

Without this spec, your agent was:
1. Treating feedback as **open-ended text** instead of dropdown signals
2. Skipping the **revert plan** and provenance logging
3. Not citing the **flowchart branches** for recommendations
4. Using **arbitrary deltas** instead of constrained ranges
5. Not respecting the **phase-based grouping** (Entry/Mid/Exit)

This spec enforces:
- **Dropdown-driven feedback** → deterministic branch mapping
- **Mandatory citations** → traceable recommendations
- **Constrained deltas** → incremental, testable changes
- **Required revert plans** → reversible adjustments
- **Audit IDs** → provenance tracking

---

## Files in This Folder

```
assets/setup/
├── flowchart-knowledge-complete.ts   # Primary decision trees
├── flowchart-logic.ts                # Corner balance + tire temp + diff logic
├── racing-setup-knowledge.ts         # Domain diagnostics + exercises
├── setup-audit-agent-spec.ts         # THIS SPEC (agent binding)
└── SETUP_AUDIT_AGENT_README.md       # THIS FILE (quick reference)
```

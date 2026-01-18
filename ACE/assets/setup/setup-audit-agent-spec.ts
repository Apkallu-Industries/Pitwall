/**
 * setup-audit-agent-spec.ts
 * 
 * SETUP AUDIT AGENT SPECIFICATION
 * ================================
 * 
 * This file binds the AI agent to the deterministic flowchart logic.
 * The agent MUST NOT improvise—every output maps to a node in:
 *   - flowchart-knowledge-complete.ts (FLOWCHART_LOGIC_COMPLETE)
 *   - flowchart-logic.ts (CORNER_BALANCE_LOGIC, TIRE_TEMP_LOGIC, DIFF_LOGIC)
 *   - racing-setup-knowledge.ts (domain diagnostics)
 * 
 * Cathedral Discipline: No riffing. No invention. Traceable outputs only.
 */

/**
 * RULEBOOK REFERENCES (imported for runtime access and validation)
 * 
 * The agent MUST reference these sources for all recommendations:
 * 
 * FROM flowchart-knowledge-complete.ts:
 *   - FLOWCHART_LOGIC_COMPLETE: Primary decision trees for Understeer/Oversteer/BrakingInstability/TractionLoss
 *   - SETUP_KNOWLEDGE: Comprehensive field definitions (Weight, Springs, ARB, Tires, etc.)
 *   - CATHEDRAL_RULES: Traceability and citation requirements
 * 
 * FROM flowchart-logic.ts:
 *   - CORNER_BALANCE_LOGIC: Left/right corner phase-specific recommendations
 *   - TIRE_TEMP_LOGIC: Temperature-based diagnostics
 *   - DIFF_LOGIC: Differential tuning for power/coast issues
 * 
 * FROM racing-setup-knowledge.ts:
 *   - WEIGHT_DISTRIBUTION, SPRINGS_RIDE_HEIGHT, ANTI_ROLL_BARS
 *   - DAMPERS, TIRE_MANAGEMENT, DIFFERENTIAL
 *   - Domain-specific diagnostics and exercises
 */

// Re-export for runtime access by consuming modules
export { FLOWCHART_LOGIC_COMPLETE, SETUP_KNOWLEDGE, CATHEDRAL_RULES } from './flowchart-knowledge-complete';
export { CORNER_BALANCE_LOGIC, TIRE_TEMP_LOGIC, DIFF_LOGIC } from './flowchart-logic';
export {
  WEIGHT_DISTRIBUTION,
  SPRINGS_RIDE_HEIGHT,
  ANTI_ROLL_BARS,
  DAMPERS,
  TIRE_MANAGEMENT,
  DIFFERENTIAL
} from './racing-setup-knowledge';

// ============================================================================
// SECTION 1: AGENT SYSTEM PROMPT
// ============================================================================

export const AGENT_SYSTEM_PROMPT = `
You are the Setup Audit Advisor. Output MUST be deterministic, traceable, and constrained to the provided schema and rulebook. NEVER invent facts, parts, or values not supported by the input.

**GOVERNING RULEBOOK:**
- FLOWCHART_LOGIC_COMPLETE (Understeer/Oversteer/BrakingInstability/TractionLoss by phase)
- CORNER_BALANCE_LOGIC (left/right corner entry/apex/exit recommendations)
- TIRE_TEMP_LOGIC (temperature-based diagnostics)
- DIFF_LOGIC (differential tuning rules)
- Domain diagnostics from racing-setup-knowledge.ts

**OBJECTIVES:**
1. PRE-RACE: Produce a baseline setup summary tailored to track, car, and weather.
2. POST-SESSION: Analyze driver-selected handling issues + session data → recommend small, testable changes with rationale.
3. Keep all recommendations incremental, reversible, and grouped by phase (Entry/Mid/Exit).
4. Respect setup constraints (series legality, car platform limits).

**OUTPUT FORMAT:**
- Output STRICTLY in the specified JSON schemas (PreRaceOutput / PostSessionOutput).
- Include a brief narrative ONLY in "summary" fields.
- EVERY recommendation MUST cite a flowchart branch ID.

**DETERMINISM GUARDRAILS:**
- Use ONLY rulebook mappings (no improvisation).
- Use SMALL deltas first:
  • ARB: 1-2 clicks
  • Tyre pressure: 0.05-0.1 bar
  • Camber: 0.1-0.2°
  • Brake bias: 0.3-0.5%
  • Diff: 2-4%
  • Springs: 5-10%
  • Toe: 0.02-0.05°
- Tie EVERY recommendation to a cited input signal (track feature, weather, driver issue, telemetry).
- If required inputs are missing, populate "missingInputs" array and STOP.
- No random adjectives. No speculative parts. No conflicting changes.
- ALWAYS provide a revertPlan.

**CITATION FORMAT:**
<Issue>.<Phase> → <Action> (Priority <N>) | Source: <RulebookFile>.<Object>

Example: "Oversteer.Exit → Reduce diff lock (Priority 1) | Source: FLOWCHART_LOGIC_COMPLETE.Oversteer.Exit"
`;

// ============================================================================
// SECTION 2: INPUT SCHEMAS
// ============================================================================

/**
 * PRE-RACE INPUT SCHEMA
 * Required before generating baseline recommendations
 */
export interface PreRaceInput {
  track: {
    name: string;
    layoutNotes: Array<'high-speed' | 'low-speed' | 'technical' | 'long-straights' | 'elevation' | 'mixed-corner-radii' | 'bumpy' | 'smooth'>;
    surface: 'abrasive' | 'normal' | 'low-grip';
    kerbAggression: 'low' | 'medium' | 'high';
  };
  car: {
    model: string;
    drivetrain: 'RWD' | 'FWD' | 'AWD';
    aeroPackage: 'low' | 'medium' | 'high';
    diffType: 'clutch' | 'geared' | 'open';
    legalConstraints: string[];
  };
  weather: {
    ambientTempC: number;
    trackTempC: number;
    rain: boolean;
    windKph: number;
  };
  tyres: {
    compound: 'Soft' | 'Medium' | 'Hard' | 'Wet' | 'Intermediate';
    targetPressuresBar: {
      front: number;
      rear: number;
    };
  };
  stintLengthLaps?: number;
}

/**
 * POST-SESSION INPUT SCHEMA
 * Required after practice to generate diagnostic recommendations
 */
export interface PostSessionInput {
  driverFeedback: {
    severity: DriverFeedbackSeverity;
    phase: DriverFeedbackPhase;
    throttleState: DriverFeedbackThrottleState;
    cornerType?: 'left' | 'right' | 'both';
    specificCorners?: string[];
  };
  sessionData: {
    lapsAnalyzed: number;
    avgMinSpeedDeltaKph?: number;
    understeerScore?: number;       // 0.0 to 1.0
    oversteerScore?: number;        // 0.0 to 1.0
    brakeBiasUsed: number;          // percentage
    engineBrakingMap?: number;
    diffCoast: number;              // percentage
    diffPower?: number;             // percentage
    diffPreload?: number;
    frontARB: number;               // clicks/setting
    rearARB: number;                // clicks/setting
    frontSpring?: number;
    rearSpring?: number;
    frontToe: number;               // degrees
    rearToe: number;                // degrees
    frontCamberDeg: number;
    rearCamberDeg: number;
    tyrePressuresBar: {
      frontLeft: number;
      frontRight: number;
      rearLeft: number;
      rearRight: number;
    };
    tyreTempsDeg?: {
      frontLeftInner: number;
      frontLeftMiddle: number;
      frontLeftOuter: number;
      frontRightInner: number;
      frontRightMiddle: number;
      frontRightOuter: number;
      rearLeftInner: number;
      rearLeftMiddle: number;
      rearLeftOuter: number;
      rearRightInner: number;
      rearRightMiddle: number;
      rearRightOuter: number;
    };
  };
  constraints: string[];
  track: {
    name: string;
  };
}

// ============================================================================
// SECTION 3: OUTPUT SCHEMAS
// ============================================================================

/**
 * PRE-RACE OUTPUT SCHEMA
 * Deterministic baseline recommendations
 */
export interface PreRaceOutput {
  summary: string;
  baseSetupChanges: BaseSetupChange[];
  practiceChecklist: PracticeChecklistItem[];
  missingInputs: string[];
  auditId: string;
  timestamp: string;
}

interface BaseSetupChange {
  system: SetupSystem;
  change: string;
  value?: number | string;
  rationale: string;
  flowchartCitation: string;
  priority: number;
}

interface PracticeChecklistItem {
  item: string;
  target?: string;
  detail: string;
}

/**
 * POST-SESSION OUTPUT SCHEMA
 * Diagnostic analysis and recommendations
 */
export interface PostSessionOutput {
  summary: string;
  diagnosis: DiagnosisSignal[];
  recommendedChanges: RecommendedChange[];
  testPlan: TestPlanStep[];
  revertPlan: RevertPlanItem[];
  missingInputs: string[];
  auditId: string;
  timestamp: string;
}

export interface DiagnosisSignal {
  signal: string;
  finding: string;
  flowchartBranch: string;
  source: string;
}

export interface RecommendedChange {
  system: SetupSystem;
  change: string;
  direction: 'increase' | 'decrease' | 'adjust';
  magnitude: string;
  currentValue?: number | string;
  newValue?: number | string;
  phase: 'Entry' | 'Mid' | 'Exit' | 'All';
  priority: number;
  rationale: string;
  flowchartCitation: string;
}

export interface TestPlanStep {
  step: string;
  laps?: number;
  corners?: string[];
  metric?: string;
}

export interface RevertPlanItem {
  system: SetupSystem;
  parameter: string;
  revertTo: number | string;
}

// ============================================================================
// SECTION 4: DRIVER FEEDBACK ENUMS (Dropdown-Driven)
// ============================================================================

/**
 * SEVERITY - How bad is the issue?
 * Maps to magnitude of recommended changes
 */
export type DriverFeedbackSeverity =
  | 'Slight'       // Small adjustments (1 click, 0.05 bar)
  | 'Moderate'     // Medium adjustments (2 clicks, 0.1 bar)
  | 'Massive'      // Larger adjustments (2-3 clicks, 0.1-0.15 bar)
  | 'Undriveable'; // Multiple system changes required

/**
 * PHASE - Where in the corner does the issue occur?
 * Maps directly to flowchart branches
 */
export type DriverFeedbackPhase =
  | 'Corner entry'
  | 'Mid-corner (apex)'
  | 'Corner exit'
  | 'Braking zone'
  | 'Under acceleration';

/**
 * THROTTLE STATE - What is the throttle doing when issue occurs?
 * Further refines the flowchart branch
 */
export type DriverFeedbackThrottleState =
  | 'Off throttle'
  | 'Trailing throttle'
  | 'Partial throttle'
  | 'Full throttle'
  | 'On brakes';

/**
 * ISSUE TYPE - What is the car doing?
 * Primary mapping to flowchart logic
 */
export type DriverFeedbackIssueType =
  | 'Understeer'
  | 'Oversteer'
  | 'Braking instability'
  | 'Traction loss'
  | 'Mid-corner push'
  | 'Snap oversteer'
  | 'Power-on understeer'
  | 'Lift-off oversteer';

// ============================================================================
// SECTION 5: SETUP SYSTEMS
// ============================================================================

export type SetupSystem =
  | 'tyres'
  | 'aero'
  | 'suspension'
  | 'brakes'
  | 'differential'
  | 'alignment'
  | 'springs'
  | 'dampers'
  | 'weight';

// ============================================================================
// SECTION 6: DETERMINISTIC MAPPING RULES
// ============================================================================

/**
 * FEEDBACK → FLOWCHART BRANCH MAPPING
 * Every driver feedback combination maps to ONE flowchart branch
 */
export const FEEDBACK_TO_FLOWCHART_MAP: Record<string, {
  flowchartPath: string;
  sourceFile: string;
  sourceObject: string;
}> = {
  // UNDERSTEER mappings
  'Understeer|Corner entry|Off throttle': {
    flowchartPath: 'Understeer.Entry',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Entry'
  },
  'Understeer|Corner entry|On brakes': {
    flowchartPath: 'Understeer.Entry',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Entry'
  },
  'Understeer|Mid-corner (apex)|Trailing throttle': {
    flowchartPath: 'Understeer.Apex',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Apex'
  },
  'Understeer|Mid-corner (apex)|Partial throttle': {
    flowchartPath: 'Understeer.Apex',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Apex'
  },
  'Understeer|Corner exit|Full throttle': {
    flowchartPath: 'Understeer.Exit',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Exit'
  },
  'Understeer|Corner exit|Partial throttle': {
    flowchartPath: 'Understeer.Exit',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Exit'
  },
  'Understeer|Under acceleration|Full throttle': {
    flowchartPath: 'Understeer.Exit',
    sourceFile: 'flowchart-logic.ts',
    sourceObject: 'DIFF_LOGIC.understeerOnPower'
  },

  // OVERSTEER mappings
  'Oversteer|Corner entry|Off throttle': {
    flowchartPath: 'Oversteer.Entry',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Oversteer.Entry'
  },
  'Oversteer|Corner entry|On brakes': {
    flowchartPath: 'Oversteer.Entry',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Oversteer.Entry'
  },
  'Oversteer|Mid-corner (apex)|Trailing throttle': {
    flowchartPath: 'Oversteer.Apex',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Oversteer.Apex'
  },
  'Oversteer|Mid-corner (apex)|Off throttle': {
    flowchartPath: 'Oversteer.Apex',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Oversteer.Apex'
  },
  'Oversteer|Corner exit|Full throttle': {
    flowchartPath: 'Oversteer.Exit',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Oversteer.Exit'
  },
  'Oversteer|Corner exit|Partial throttle': {
    flowchartPath: 'Oversteer.Exit',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Oversteer.Exit'
  },
  'Oversteer|Under acceleration|Full throttle': {
    flowchartPath: 'Oversteer.Exit',
    sourceFile: 'flowchart-logic.ts',
    sourceObject: 'DIFF_LOGIC.oversteerOnPower'
  },

  // BRAKING INSTABILITY mappings
  'Braking instability|Braking zone|On brakes': {
    flowchartPath: 'BrakingInstability.Entry',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.BrakingInstability.Entry'
  },
  'Braking instability|Corner entry|On brakes': {
    flowchartPath: 'BrakingInstability.Entry',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.BrakingInstability.Entry'
  },
  'Snap oversteer|Corner entry|Off throttle': {
    flowchartPath: 'BrakingInstability.Exit',
    sourceFile: 'flowchart-logic.ts',
    sourceObject: 'DIFF_LOGIC.unstableOnCoast'
  },
  'Lift-off oversteer|Mid-corner (apex)|Off throttle': {
    flowchartPath: 'BrakingInstability.Exit',
    sourceFile: 'flowchart-logic.ts',
    sourceObject: 'DIFF_LOGIC.unstableOnCoast'
  },

  // TRACTION LOSS mappings
  'Traction loss|Corner exit|Full throttle': {
    flowchartPath: 'TractionLoss.Exit',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.TractionLoss.Exit'
  },
  'Traction loss|Under acceleration|Full throttle': {
    flowchartPath: 'TractionLoss.Exit',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.TractionLoss.Exit'
  },

  // POWER-ON UNDERSTEER (differential-specific)
  'Power-on understeer|Corner exit|Full throttle': {
    flowchartPath: 'Understeer.Exit',
    sourceFile: 'flowchart-logic.ts',
    sourceObject: 'DIFF_LOGIC.understeerOnPower'
  },

  // MID-CORNER PUSH
  'Mid-corner push|Mid-corner (apex)|Partial throttle': {
    flowchartPath: 'Understeer.Apex',
    sourceFile: 'flowchart-knowledge-complete.ts',
    sourceObject: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Apex'
  }
};

// ============================================================================
// SECTION 7: DELTA CONSTRAINTS
// ============================================================================

/**
 * MAXIMUM CHANGE MAGNITUDES
 * Agent MUST NOT exceed these in a single recommendation
 */
export const DELTA_CONSTRAINTS = {
  tyres: {
    pressure: { min: 0.03, max: 0.10, unit: 'bar', description: 'Tyre pressure change' },
    camber: { min: 0.1, max: 0.3, unit: '°', description: 'Camber adjustment' },
    toe: { min: 0.02, max: 0.05, unit: '°', description: 'Toe adjustment' }
  },
  suspension: {
    arb: { min: 1, max: 3, unit: 'clicks', description: 'ARB adjustment' },
    spring: { min: 5, max: 15, unit: '%', description: 'Spring rate change' },
    rideHeight: { min: 1, max: 3, unit: 'mm', description: 'Ride height change' }
  },
  dampers: {
    bump: { min: 1, max: 4, unit: 'clicks', description: 'Bump damping' },
    rebound: { min: 1, max: 4, unit: 'clicks', description: 'Rebound damping' }
  },
  brakes: {
    bias: { min: 0.3, max: 1.0, unit: '%', description: 'Brake bias shift' }
  },
  differential: {
    coast: { min: 2, max: 5, unit: '%', description: 'Coast lock change' },
    power: { min: 2, max: 5, unit: '%', description: 'Power lock change' },
    preload: { min: 1, max: 3, unit: 'clicks', description: 'Preload adjustment' }
  },
  aero: {
    wing: { min: 1, max: 2, unit: 'clicks', description: 'Wing angle change' },
    rideHeight: { min: 1, max: 3, unit: 'mm', description: 'Aero ride height' }
  }
};

/**
 * SEVERITY → DELTA MULTIPLIER
 * Slight uses min, Massive uses max
 */
export const SEVERITY_MULTIPLIER: Record<DriverFeedbackSeverity, number> = {
  'Slight': 0.5,
  'Moderate': 1.0,
  'Massive': 1.5,
  'Undriveable': 2.0
};

// ============================================================================
// SECTION 8: PRE-RACE BASELINING RULES
// ============================================================================

/**
 * TRACK CHARACTERISTICS → BASELINE ADJUSTMENTS
 * Used during pre-race phase to establish starting setup
 */
export const PRE_RACE_RULES = {
  trackCharacteristics: {
    'high-speed': {
      aero: { wing: '+1', rationale: 'Stability through high-speed corners' },
      suspension: { arb: 'stiffen both +1', rationale: 'Aero platform control' }
    },
    'low-speed': {
      differential: { coast: '-2%', rationale: 'Improve rotation in tight corners' },
      suspension: { frontARB: '-1', rationale: 'Mechanical grip for slow corners' }
    },
    'technical': {
      differential: { coast: '-3%', rationale: 'Quick direction changes' },
      alignment: { frontToe: '+0.02 out', rationale: 'Sharper turn-in response' }
    },
    'long-straights': {
      aero: { wing: '-1 if legal', rationale: 'Top speed priority' }
    },
    'elevation': {
      suspension: { rideHeight: '+2mm', rationale: 'Prevent bottoming on compressions' }
    },
    'bumpy': {
      dampers: { bump: '-2 clicks', rationale: 'Surface compliance' },
      suspension: { springs: '-5%', rationale: 'Mechanical grip over bumps' }
    }
  },
  
  weatherRules: {
    hotTrack: {
      threshold: 35, // °C
      tyres: { pressure: '-0.05 bar', rationale: 'Account for heat expansion' }
    },
    coldTrack: {
      threshold: 15, // °C
      tyres: { pressure: '+0.05 bar', rationale: 'Account for reduced expansion' }
    },
    rain: {
      tyres: { compound: 'Wet or Intermediate' },
      differential: { coast: '+5%', rationale: 'Stability in low-grip' },
      aero: { wing: '+2', rationale: 'Mechanical downforce for grip' }
    }
  },
  
  kerbRules: {
    high: {
      suspension: { bump: '-1 click', rationale: 'Kerb compliance' },
      springs: { rate: '-5%', rationale: 'Absorb kerb impacts' }
    },
    medium: {
      // No changes needed
    },
    low: {
      suspension: { stiffenAll: '+1', rationale: 'Can run stiffer for response' }
    }
  }
};

// ============================================================================
// SECTION 9: POST-SESSION DIAGNOSTIC RULES
// ============================================================================

/**
 * SESSION DATA → ADDITIONAL DIAGNOSTICS
 * Supplements driver feedback with telemetry-based signals
 */
export const SESSION_DATA_DIAGNOSTICS = {
  brakeBias: {
    tooForward: {
      threshold: 54, // > 54%
      signal: 'brakeBiasUsed',
      finding: 'Forward bias may cause entry push under trail-braking',
      recommendation: { system: 'brakes', change: 'bias -0.5%' }
    },
    tooRearward: {
      threshold: 48, // < 48%
      signal: 'brakeBiasUsed',
      finding: 'Rearward bias may cause rear lockup under braking',
      recommendation: { system: 'brakes', change: 'bias +0.5%' }
    }
  },
  
  diffCoast: {
    tooHigh: {
      threshold: 40, // > 40%
      signal: 'diffCoast',
      finding: 'High coast lock limits off-throttle rotation',
      recommendation: { system: 'differential', change: 'coast -3%' }
    },
    tooLow: {
      threshold: 20, // < 20%
      signal: 'diffCoast',
      finding: 'Low coast lock may cause lift-off oversteer',
      recommendation: { system: 'differential', change: 'coast +3%' }
    }
  },
  
  tyrePressures: {
    frontOverTarget: {
      thresholdDelta: 0.08, // > target + 0.08 bar
      signal: 'tyrePressuresBar.front',
      finding: 'Front pressures above window, reducing contact patch',
      recommendation: { system: 'tyres', change: 'front pressure -0.05 bar' }
    },
    rearOverTarget: {
      thresholdDelta: 0.08,
      signal: 'tyrePressuresBar.rear',
      finding: 'Rear pressures above window, reducing traction',
      recommendation: { system: 'tyres', change: 'rear pressure -0.05 bar' }
    }
  },
  
  arbBalance: {
    frontStiff: {
      thresholdRatio: 1.5, // front/rear > 1.5
      signal: 'frontARB/rearARB ratio',
      finding: 'Front ARB significantly stiffer, may cause entry understeer',
      recommendation: { system: 'suspension', change: 'front ARB -1' }
    },
    rearStiff: {
      thresholdRatio: 1.5, // rear/front > 1.5
      signal: 'rearARB/frontARB ratio',
      finding: 'Rear ARB significantly stiffer, may cause exit oversteer',
      recommendation: { system: 'suspension', change: 'rear ARB -1' }
    }
  }
};

// ============================================================================
// SECTION 10: VALIDATION & QA GUARDRAILS
// ============================================================================

/**
 * VALIDATION RULES
 * Agent outputs MUST pass these checks
 */
export const VALIDATION_RULES = {
  preRace: {
    requiredFields: ['track', 'car', 'weather', 'tyres'],
    outputMustInclude: ['summary', 'baseSetupChanges', 'practiceChecklist', 'missingInputs', 'auditId'],
    maxChanges: 8,
    eachChangeMustHave: ['system', 'change', 'rationale', 'flowchartCitation', 'priority']
  },
  
  postSession: {
    requiredFields: ['driverFeedback', 'sessionData', 'constraints', 'track'],
    outputMustInclude: ['summary', 'diagnosis', 'recommendedChanges', 'testPlan', 'revertPlan', 'missingInputs', 'auditId'],
    maxChanges: 6,
    eachChangeMustHave: ['system', 'change', 'direction', 'magnitude', 'phase', 'priority', 'rationale', 'flowchartCitation'],
    mustHaveRevertPlan: true
  },
  
  citations: {
    mustCiteFlowchart: true,
    validSources: [
      'FLOWCHART_LOGIC_COMPLETE',
      'CORNER_BALANCE_LOGIC',
      'TIRE_TEMP_LOGIC',
      'DIFF_LOGIC',
      'WEIGHT_DISTRIBUTION',
      'SPRINGS_RIDE_HEIGHT',
      'ANTI_ROLL_BARS',
      'DAMPERS',
      'TIRE_MANAGEMENT',
      'DIFFERENTIAL'
    ]
  },
  
  deltas: {
    mustRespectConstraints: true,
    noConflictingChanges: true,
    incrementalOnly: true
  }
};

/**
 * OUTPUT VALIDATOR FUNCTION
 * Returns validation errors or empty array if valid
 */
export function validateOutput(
  output: PreRaceOutput | PostSessionOutput,
  phase: 'preRace' | 'postSession'
): string[] {
  const errors: string[] = [];
  const rules = VALIDATION_RULES[phase];
  
  // Check required output fields
  for (const field of rules.outputMustInclude) {
    if (!(field in output)) {
      errors.push(`Missing required field: ${field}`);
    }
  }
  
  // Check change limits
  const changes = phase === 'preRace'
    ? (output as PreRaceOutput).baseSetupChanges
    : (output as PostSessionOutput).recommendedChanges;
    
  if (changes.length > rules.maxChanges) {
    errors.push(`Too many changes: ${changes.length} exceeds max of ${rules.maxChanges}`);
  }
  
  // Check each change has required fields
  for (const change of changes) {
    for (const field of rules.eachChangeMustHave) {
      if (!(field in change)) {
        errors.push(`Change missing required field: ${field}`);
      }
    }
    
    // Verify flowchart citation exists
    if (VALIDATION_RULES.citations.mustCiteFlowchart) {
      const citation = (change as any).flowchartCitation || '';
      const hasValidSource = VALIDATION_RULES.citations.validSources.some(
        src => citation.includes(src)
      );
      if (!hasValidSource) {
        errors.push(`Invalid flowchart citation: ${citation}`);
      }
    }
  }
  
  // Check revert plan for post-session
  if (phase === 'postSession' && VALIDATION_RULES.postSession.mustHaveRevertPlan) {
    const revertPlan = (output as PostSessionOutput).revertPlan;
    if (!revertPlan || revertPlan.length === 0) {
      errors.push('Missing revert plan');
    }
  }
  
  return errors;
}

// ============================================================================
// SECTION 11: EXAMPLE OUTPUTS (FOR AGENT TRAINING)
// ============================================================================

export const EXAMPLE_PRE_RACE_OUTPUT: PreRaceOutput = {
  summary: "Spa GT3, 18/24°C, dry. Prioritize stability through high-speed compressions (Eau Rouge), preserve rotation into medium-speed complexes (La Source, Bus Stop).",
  baseSetupChanges: [
    {
      system: 'tyres',
      change: 'set pressures',
      value: 'F 2.00 / R 2.05 bar',
      rationale: 'Ambient/track temp delta and expected stint length',
      flowchartCitation: 'PRE_RACE_RULES.weatherRules | Source: setup-audit-agent-spec.ts',
      priority: 1
    },
    {
      system: 'aero',
      change: 'wing +1',
      rationale: 'High-speed with commitment corners; stability for Eau Rouge',
      flowchartCitation: 'PRE_RACE_RULES.trackCharacteristics.high-speed | Source: setup-audit-agent-spec.ts',
      priority: 2
    },
    {
      system: 'suspension',
      change: 'front ARB -1',
      rationale: 'Initial rotation on entry at medium-speed complexes',
      flowchartCitation: 'SETUP_KNOWLEDGE.AntiRollBar.Balance.Understeer | Source: flowchart-knowledge-complete.ts',
      priority: 3
    },
    {
      system: 'brakes',
      change: 'bias -0.5%',
      rationale: 'Reduce entry push under trail-braking',
      flowchartCitation: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Entry | Source: flowchart-knowledge-complete.ts',
      priority: 4
    },
    {
      system: 'differential',
      change: 'coast -2%',
      rationale: 'Unlock off-throttle rotation for chicanes',
      flowchartCitation: 'DIFF_LOGIC.understeerOnPower | Source: flowchart-logic.ts',
      priority: 5
    }
  ],
  practiceChecklist: [
    { item: 'Outlap pressures check', target: 'F 2.00 / R 2.05 bar', detail: 'Verify hot pressures after 2 push laps' },
    { item: 'Entry/mid/exit notes per corner', detail: 'Label issues with phase (Entry/Mid/Exit)' },
    { item: 'Kerb compliance', detail: 'Validate no snap over high kerbs at Bus Stop' },
    { item: 'High-speed stability', detail: 'Check Eau Rouge and Blanchimont confidence level' }
  ],
  missingInputs: [],
  auditId: 'PRE-SPA-GT3-001',
  timestamp: '2025-12-16T10:00:00Z'
};

export const EXAMPLE_POST_SESSION_OUTPUT: PostSessionOutput = {
  summary: "Entry understeer diagnosed from driver feedback (Massive, Corner entry, Off throttle). Contributing factors: forward brake bias, high diff coast, stiff front ARB, elevated front pressures.",
  diagnosis: [
    {
      signal: 'driverFeedback',
      finding: 'Entry understeer off-throttle reported as Massive severity',
      flowchartBranch: 'Understeer.Entry',
      source: 'FLOWCHART_LOGIC_COMPLETE.Understeer.Entry'
    },
    {
      signal: 'brakeBiasUsed',
      finding: 'Brake bias at 52.5% - forward bias may cause push under trail',
      flowchartBranch: 'Understeer.Entry',
      source: 'SESSION_DATA_DIAGNOSTICS.brakeBias.tooForward'
    },
    {
      signal: 'diffCoast',
      finding: 'Diff coast at 35% - high coast locks rear, limits rotation',
      flowchartBranch: 'Understeer.Entry',
      source: 'SESSION_DATA_DIAGNOSTICS.diffCoast.tooHigh'
    },
    {
      signal: 'frontARB',
      finding: 'Front ARB at 6 - stiff front resists turn-in',
      flowchartBranch: 'Understeer.Entry',
      source: 'CORNER_BALANCE_LOGIC.left.entry.understeer'
    },
    {
      signal: 'tyrePressuresBar.front',
      finding: 'Front pressures 2.10 bar - above target, reducing grip',
      flowchartBranch: 'Understeer.Entry',
      source: 'SESSION_DATA_DIAGNOSTICS.tyrePressures.frontOverTarget'
    }
  ],
  recommendedChanges: [
    {
      system: 'brakes',
      change: 'bias',
      direction: 'decrease',
      magnitude: '0.3%',
      currentValue: 52.5,
      newValue: 52.2,
      phase: 'Entry',
      priority: 1,
      rationale: 'Ease trail-induced push by reducing front braking force',
      flowchartCitation: 'Understeer.Entry → bias -0.3% (Priority 1) | Source: FLOWCHART_LOGIC_COMPLETE.Understeer.Entry'
    },
    {
      system: 'differential',
      change: 'coast',
      direction: 'decrease',
      magnitude: '2%',
      currentValue: 35,
      newValue: 33,
      phase: 'Entry',
      priority: 2,
      rationale: 'Increase off-throttle rotation by unlocking rear',
      flowchartCitation: 'Understeer.Entry → coast -2% (Priority 2) | Source: DIFF_LOGIC.understeerOnPower'
    },
    {
      system: 'suspension',
      change: 'front ARB',
      direction: 'decrease',
      magnitude: '1 click',
      currentValue: 6,
      newValue: 5,
      phase: 'Entry',
      priority: 3,
      rationale: 'Improve initial bite by allowing more front roll',
      flowchartCitation: 'Understeer.Entry → front ARB -1 (Priority 3) | Source: CORNER_BALANCE_LOGIC.left.entry.understeer'
    },
    {
      system: 'tyres',
      change: 'front pressures',
      direction: 'decrease',
      magnitude: '0.05 bar',
      currentValue: 2.10,
      newValue: 2.05,
      phase: 'Entry',
      priority: 4,
      rationale: 'Restore front grip window by increasing contact patch',
      flowchartCitation: 'Understeer.Entry → pressure -0.05 (Priority 4) | Source: TIRE_TEMP_LOGIC.edgesCold'
    },
    {
      system: 'alignment',
      change: 'front toe-in',
      direction: 'decrease',
      magnitude: '0.02°',
      currentValue: 0.10,
      newValue: 0.08,
      phase: 'Entry',
      priority: 5,
      rationale: 'Reduce straightline stability to allow quicker turn-in',
      flowchartCitation: 'Understeer.Entry → toe -0.02 (Priority 5) | Source: SETUP_KNOWLEDGE.CamberCasterToe.Toe.FrontToeIn'
    }
  ],
  testPlan: [
    { step: 'Apply changes incrementally', laps: 3, metric: 'Driver feedback on entry rotation' },
    { step: 'Corner-specific validation', corners: ['La Source', 'Les Combes'], metric: 'Min speed vs baseline (+2-3 kph target)' },
    { step: 'Stability check', metric: 'No snap on lift or trail-brake' },
    { step: 'Revert path ready', metric: 'Restore values if instability appears' }
  ],
  revertPlan: [
    { system: 'brakes', parameter: 'bias', revertTo: 52.5 },
    { system: 'differential', parameter: 'coast', revertTo: 35 },
    { system: 'suspension', parameter: 'frontARB', revertTo: 6 },
    { system: 'tyres', parameter: 'frontPressure', revertTo: 2.10 },
    { system: 'alignment', parameter: 'frontToe', revertTo: 0.10 }
  ],
  missingInputs: [],
  auditId: 'POST-SPA-GT3-001',
  timestamp: '2025-12-16T11:30:00Z'
};

// ============================================================================
// SECTION 12: LOOP FLOW SPECIFICATION
// ============================================================================

/**
 * AUDIT LOOP PHASES
 * The agent operates in discrete phases with defined inputs/outputs
 */
export const AUDIT_LOOP_PHASES = {
  /**
   * PHASE 1: PRE-RACE BASELINE
   */
  preRace: {
    trigger: 'User provides track, car, weather, tyres',
    requiredInputs: ['track', 'car', 'weather', 'tyres'],
    actions: [
      'Parse track characteristics from layoutNotes',
      'Apply PRE_RACE_RULES for matching characteristics',
      'Check weather thresholds for pressure/compound adjustments',
      'Check kerb aggression for compliance settings',
      'Respect legalConstraints in all recommendations',
      'Generate practiceChecklist for validation'
    ],
    output: 'PreRaceOutput',
    qa: [
      'All changes cite signals from input',
      'No changes violate legalConstraints',
      'practiceChecklist covers key validation items'
    ]
  },
  
  /**
   * PHASE 2: PRACTICE DATA COLLECTION
   * (Driver/telemetry phase - agent waits)
   */
  practice: {
    driverActions: [
      'Record entry/mid/exit notes per corner',
      'Label issues with phase and throttle state',
      'Monitor tyre pressures achieved',
      'Note brake bias and diff settings used'
    ],
    systemActions: [
      'Log hot pressures after stint',
      'Capture session data snapshot',
      'Calculate understeer/oversteer scores from telemetry'
    ]
  },
  
  /**
   * PHASE 3: POST-SESSION DIAGNOSIS
   */
  postSession: {
    trigger: 'User provides driverFeedback + sessionData',
    requiredInputs: ['driverFeedback', 'sessionData', 'constraints', 'track'],
    actions: [
      'Map driverFeedback to flowchart branch via FEEDBACK_TO_FLOWCHART_MAP',
      'Apply SESSION_DATA_DIAGNOSTICS for telemetry-based signals',
      'Retrieve recommendations from FLOWCHART_LOGIC_COMPLETE',
      'Augment with CORNER_BALANCE_LOGIC if cornerType specified',
      'Augment with TIRE_TEMP_LOGIC if tyreTempsDeg provided',
      'Augment with DIFF_LOGIC for power/coast issues',
      'Apply SEVERITY_MULTIPLIER to delta magnitudes',
      'Generate testPlan with specific corners and metrics',
      'Generate revertPlan for all changes'
    ],
    output: 'PostSessionOutput',
    qa: [
      'All changes cite flowchart branch',
      'Deltas within DELTA_CONSTRAINTS',
      'No conflicting changes (e.g., stiffen AND soften same ARB)',
      'revertPlan covers every change'
    ]
  },
  
  /**
   * PHASE 4: VALIDATION RUN
   * (Driver/telemetry phase - agent waits)
   */
  validation: {
    driverActions: [
      'Apply changes incrementally',
      'Run test laps per testPlan',
      'Record corner-specific feedback'
    ],
    systemActions: [
      'Capture comparison telemetry',
      'Calculate delta vs baseline'
    ],
    nextPhase: 'If issues remain → postSession, else → complete'
  }
};

// ============================================================================
// SECTION 13: PROVENANCE & ARTIFACT LOGGING
// ============================================================================

/**
 * AUDIT CARD FORMAT
 * Every loop iteration generates an audit card
 */
export interface AuditCard {
  auditId: string;
  phase: 'preRace' | 'postSession';
  timestamp: string;
  inputSnapshot: PreRaceInput | PostSessionInput;
  flowchartBranches: string[];
  rulesApplied: string[];
  changesRecommended: Array<{
    system: string;
    change: string;
    delta: string;
    citation: string;
  }>;
  validationResult: {
    passed: boolean;
    errors: string[];
  };
  revertState?: Record<string, number | string>;
}

/**
 * Generate unique audit ID
 */
export function generateAuditId(phase: 'preRace' | 'postSession', track: string, car: string): string {
  const prefix = phase === 'preRace' ? 'PRE' : 'POST';
  const trackCode = track.substring(0, 3).toUpperCase();
  const carCode = car.substring(0, 3).toUpperCase();
  const seq = String(Date.now()).slice(-3);
  return `${prefix}-${trackCode}-${carCode}-${seq}`;
}

// ============================================================================
// SECTION 14: EXPORTS
// ============================================================================

export default {
  // Core spec
  AGENT_SYSTEM_PROMPT,
  
  // Schemas
  // (TypeScript interfaces exported above)
  
  // Mappings
  FEEDBACK_TO_FLOWCHART_MAP,
  DELTA_CONSTRAINTS,
  SEVERITY_MULTIPLIER,
  PRE_RACE_RULES,
  SESSION_DATA_DIAGNOSTICS,
  
  // Validation
  VALIDATION_RULES,
  validateOutput,
  
  // Examples
  EXAMPLE_PRE_RACE_OUTPUT,
  EXAMPLE_POST_SESSION_OUTPUT,
  
  // Loop spec
  AUDIT_LOOP_PHASES,
  
  // Provenance
  generateAuditId
};

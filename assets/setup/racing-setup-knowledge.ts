// assets/setup/racing-setup-knowledge.ts
// Structured knowledge extracted from "Learn to Setup Your Race Car" by Tim McArthur
// This serves as the pedagogical foundation for DDRE's setup advisor and driver coaching

/**
 * Core Setup Domains from Tim McArthur's Framework
 * Each domain contains principles, symptoms, diagnostics, and solutions
 */

// ============================================================================
// DOMAIN 1: WEIGHT DISTRIBUTION & BALANCE
// ============================================================================

export const WEIGHT_DISTRIBUTION = {
  principles: {
    frontRear: {
      concept: "Weight distribution affects tire loading and grip balance",
      optimal: "Balance depends on corner types and aero package",
      factors: [
        "Static weight (fuel, ballast, driver position)",
        "Dynamic transfer (acceleration, braking, cornering)",
        "Aero downforce (increases effective weight at speed)"
      ],
      teaching: "More weight on an axle = more grip potential, but also more load to manage",
      timMcArthur: {
        keyPrinciple: "Vertical weight = grip; Lateral weight = loss of grip",
        fuelEffect: "Fuel burn shifts rear weight (≈8 lbs/gallon), affects balance over race distance",
        tuningStrategy: "Understeer on entry → shift weight rearward; Oversteer on exit → shift weight forward"
      }
    },
    leftRight: {
      concept: "Cross-weight (diagonal) affects turn-in and rotation",
      optimal: "50/50 for symmetrical tracks, biased for oval/asymmetric layouts",
      factors: [
        "Corner weighting (spring platform heights)",
        "Ballast placement",
        "Fuel tank positioning"
      ],
      teaching: "Cross-weight changes how eagerly the car rotates into turns",
      timMcArthur: {
        trackSpecific: "Adjust side-to-side bias for track asymmetry (e.g., Lime Rock Park)",
        exercise: "Swap front/rear bias and test corner entry/exit behavior changes"
      }
    }
  },
  
  diagnostics: {
    frontHeavy: {
      symptoms: ["Understeer on power", "Good braking stability", "Late apex capability"],
      causes: ["Engine placement", "Insufficient rear ballast", "Too much front aero"],
      tradeoffs: "Stable under braking but struggles on exit"
    },
    rearHeavy: {
      symptoms: ["Oversteer on braking", "Strong traction on exit", "Nervous turn-in"],
      causes: ["Rear-engine layout", "Excessive rear ballast", "Too much rear wing"],
      tradeoffs: "Great traction but unstable on entry"
    }
  },
  
  exercises: [
    {
      id: "weight-dist-001",
      title: "Feel the Balance Point",
      description: "Drive 10 laps at 80% pace, noting where the car feels 'heavy' vs 'light'",
      objective: "Develop awareness of weight transfer timing",
      telemetryFocus: ["Brake pressure zones", "Throttle application points"],
      milestoneLink: "weight-awareness-beginner"
    }
  ]
};

// ============================================================================
// DOMAIN 2: SPRINGS & RIDE HEIGHT
// ============================================================================

export const SPRINGS_RIDE_HEIGHT = {
  principles: {
    springRate: {
      concept: "Spring stiffness controls how much the car pitches, rolls, and dives",
      optimal: "Stiff enough to control aero platform, soft enough for mechanical grip",
      factors: [
        "Corner load transfer speed",
        "Ride height control under aero load",
        "Bump absorption vs responsiveness"
      ],
      teaching: "Stiffer springs = faster weight transfer = more responsive but harsher",
      timMcArthur: {
        keyPrinciple: "Softer springs = more mechanical grip; Stiffer springs = faster response, less forgiveness",
        cornerWeightEffect: "Spring rate affects corner weight distribution and aero balance",
        tuningStrategy: "Understeer → soften front springs; Oversteer → soften rear springs",
        exercise: "Max out front springs → observe understeer; Preload grip into inside spring for corner entry"
      }
    },
    rideHeight: {
      concept: "Ride height affects aero efficiency and mechanical balance",
      optimal: "Low for downforce, but must avoid bottoming out",
      factors: [
        "Front ride height (front aero, rake angle)",
        "Rear ride height (diffuser efficiency)",
        "Suspension travel available"
      ],
      teaching: "Too low = aero stalls and porpoising; too high = lost downforce"
    }
  },
  
  diagnostics: {
    tooSoft: {
      symptoms: ["Bottoming out on bumps", "Aero instability", "Slow weight transfer"],
      causes: ["Springs too soft for downforce", "Insufficient bump stops"],
      solutions: [
        { adjustment: "Front Spring Rate", direction: "increase", priority: 1, desc: "Increase by 50-100 N/mm" },
        { adjustment: "Rear Spring Rate", direction: "increase", priority: 1, desc: "Increase by 50-100 N/mm" },
        { adjustment: "Bump Stop Range", direction: "increase", priority: 2, desc: "Engage bump stops earlier" }
      ]
    },
    tooStiff: {
      symptoms: ["Harsh over kerbs", "Lack of mechanical grip", "Chattering tires"],
      causes: ["Springs too stiff for track surface", "Insufficient suspension travel"],
      solutions: [
        { adjustment: "Front Spring Rate", direction: "decrease", priority: 1, desc: "Decrease by 50-100 N/mm" },
        { adjustment: "Rear Spring Rate", direction: "decrease", priority: 1, desc: "Decrease by 50-100 N/mm" },
        { adjustment: "Damper Settings", direction: "adjust", priority: 2, desc: "Soften rebound to allow compliance" }
      ]
    },
    rakeImbalance: {
      symptoms: ["Aero balance shifting mid-corner", "Inconsistent front grip"],
      causes: ["Ride height imbalance front-to-rear", "Excessive squat or dive"],
      teaching: "Rake angle (front lower than rear) controls aero balance — maintain it through corners"
    }
  },
  
  exercises: [
    {
      id: "spring-001",
      title: "Spring Rate Sensitivity Test",
      description: "Run 5 laps each with +100 N/mm and -100 N/mm spring changes, note handling differences",
      objective: "Feel how spring stiffness affects responsiveness and compliance",
      telemetryFocus: ["Suspension travel", "Vertical G-forces", "Corner speeds"],
      milestoneLink: "spring-mastery-beginner"
    }
  ]
};

// ============================================================================
// DOMAIN 3: ANTI-ROLL BARS (ARBs)
// ============================================================================

export const ANTI_ROLL_BARS = {
  principles: {
    rollStiffness: {
      concept: "ARBs resist body roll, controlling lateral load transfer",
      optimal: "Balanced to distribute grip where needed (front for turn-in, rear for traction)",
      factors: [
        "Front ARB stiffness (affects turn-in response)",
        "Rear ARB stiffness (affects traction and rotation)",
        "Ratio between front and rear"
      ],
      teaching: "Stiffer ARB = more load transfer to outside tire = less grip on that axle",
      timMcArthur: {
        keyPrinciple: "Stiff ARBs reduce roll but lift inside tire; Softer ARBs = more grip at that end",
        tuningStrategy: "Understeer → soften front ARB; Oversteer → soften rear ARB",
        exercise: "Max front ARB → observe push; Max rear ARB → observe snap oversteer"
      }
    },
    balanceTuning: {
      concept: "ARB balance controls understeer/oversteer without changing springs",
      optimal: "Adjust ARBs before springs for fine-tuning balance",
      factors: [
        "Quick adjustments (clicks vs spring changes)",
        "Minimal impact on ride quality",
        "Preserves aero platform"
      ],
      teaching: "ARBs are your first tool for handling balance — fast and reversible"
    }
  },
  
  diagnostics: {
    frontTooStiff: {
      symptoms: ["Understeer on turn-in", "Front washes out mid-corner"],
      causes: ["Excessive front roll stiffness", "Too much front load transfer"],
      solutions: [
        { adjustment: "Front ARB", direction: "decrease", priority: 1, desc: "Reduce by 1-2 clicks" },
        { adjustment: "Rear ARB", direction: "increase", priority: 2, desc: "Increase by 1 click to shift balance" }
      ],
      teaching: "Stiffer front ARB = more front load transfer = less front grip"
    },
    rearTooStiff: {
      symptoms: ["Oversteer on power", "Rear steps out mid-corner"],
      causes: ["Excessive rear roll stiffness", "Too much rear load transfer"],
      solutions: [
        { adjustment: "Rear ARB", direction: "decrease", priority: 1, desc: "Reduce by 1-2 clicks" },
        { adjustment: "Front ARB", direction: "increase", priority: 2, desc: "Increase by 1 click to shift balance" }
      ],
      teaching: "Stiffer rear ARB = more rear load transfer = less rear grip"
    }
  },
  
  exercises: [
    {
      id: "arb-001",
      title: "ARB Balance Sweep",
      description: "Run 3 laps each: baseline, +2 front ARB, +2 rear ARB. Note understeer/oversteer changes",
      objective: "Understand ARB's direct effect on handling balance",
      telemetryFocus: ["Lateral G in corners", "Steering input", "Corner exit speeds"],
      milestoneLink: "arb-mastery-beginner"
    }
  ]
};

// ============================================================================
// DOMAIN 4: DAMPERS (SHOCK ABSORBERS)
// ============================================================================

export const DAMPERS = {
  principles: {
    compression: {
      concept: "Bump damping controls how fast suspension compresses",
      optimal: "Soft enough for compliance, stiff enough to control aero platform",
      factors: [
        "Low-speed bump (body control, slow corners)",
        "High-speed bump (kerb impacts, fast compressions)"
      ],
      teaching: "Too soft = excessive body motion; too stiff = harsh over bumps"
    },
    rebound: {
      concept: "Rebound damping controls how fast suspension extends",
      optimal: "Matched to spring rate and track surface",
      factors: [
        "Low-speed rebound (weight transfer control)",
        "High-speed rebound (rapid extensions after bumps)"
      ],
      teaching: "Too slow = car stays compressed (poor aero); too fast = loses contact with ground"
    }
  },
  
  diagnostics: {
    bumpTooSoft: {
      symptoms: ["Porpoising on straights", "Aero instability", "Dive under braking"],
      causes: ["Insufficient compression damping", "Springs too soft"],
      solutions: [
        { adjustment: "Front Bump", direction: "increase", priority: 1, desc: "Increase by 2-3 clicks" },
        { adjustment: "Rear Bump", direction: "increase", priority: 1, desc: "Increase by 2-3 clicks" }
      ]
    },
    reboundTooFast: {
      symptoms: ["Skipping over bumps", "Loss of grip after compressions"],
      causes: ["Rebound too fast for track surface"],
      solutions: [
        { adjustment: "Front Rebound", direction: "increase", priority: 1, desc: "Slow down by 2-3 clicks" },
        { adjustment: "Rear Rebound", direction: "increase", priority: 1, desc: "Slow down by 2-3 clicks" }
      ],
      teaching: "Rebound must let tire stay planted after bumps — too fast causes hopping"
    }
  },
  
  exercises: [
    {
      id: "damper-001",
      title: "Rebound Sensitivity Test",
      description: "Run kerb-heavy section with +3 rebound, baseline, -3 rebound. Feel tire contact",
      objective: "Learn how rebound affects tire-to-road connection",
      telemetryFocus: ["Suspension velocity", "Tire load spikes", "Lateral grip consistency"],
      milestoneLink: "damper-mastery-beginner"
    }
  ]
};

// ============================================================================
// DOMAIN 5: TIRE MANAGEMENT
// ============================================================================

export const TIRE_MANAGEMENT = {
  principles: {
    pressure: {
      concept: "Tire pressure affects contact patch shape and temperature distribution",
      optimal: "Hot pressure in ideal range (varies by tire compound and track)",
      factors: [
        "Cold vs hot pressure (account for 2-4 PSI increase)",
        "Contact patch uniformity (center vs edges)",
        "Tire temperature spread (inner-center-outer)"
      ],
      teaching: "Correct pressure = even tire temps across width; wrong pressure = hot spots",
      timMcArthur: {
        springRateEffect: "PSI affects spring rate (≈15–25 lbs per PSI change)",
        exercise: "Max PSI front tires → observe balance shift; Tune PSI for uniform temps after hot corner"
      }
    },
    camber: {
      concept: "Camber angle optimizes contact patch during cornering",
      optimal: "Negative camber for better cornering grip, but not so much as to wear inner edge",
      factors: [
        "Static camber (alignment setting)",
        "Dynamic camber (suspension geometry during roll)",
        "Tire temp distribution (inner vs outer edge)"
      ],
      teaching: "More negative camber = better mid-corner grip but less straight-line traction"
    },
    temperature: {
      concept: "Tire operating temperature determines grip level",
      optimal: "Within compound's working range (usually 85-105°C for racing slicks)",
      factors: [
        "Compound selection (soft = lower temp range)",
        "Pressure (higher = hotter center)",
        "Camber (more negative = hotter inner edge)"
      ],
      teaching: "Cold tires = no grip; overheated tires = degradation and blistering",
      timMcArthur: {
        idealTemp: "Target ≈200°F (93°C) for optimal grip",
        tempPattern: "Inner > middle > outer (camber effect is normal)",
        tuningRule: "Uneven temps → adjust camber or PSI; Overheating → reduce grip demand or adjust driving"
      }
    }
  },
  
  diagnostics: {
    pressureTooHigh: {
      symptoms: ["Hot center, cool edges", "Harsh ride", "Reduced contact patch"],
      telemetryEvidence: "Center temp 8-10°C hotter than edges",
      solutions: [
        { adjustment: "Tire Pressure", direction: "decrease", priority: 1, desc: "Lower by 1-2 PSI (cold)" }
      ],
      teaching: "Overinflated tire balloons, lifting edges off the ground"
    },
    pressureTooLow: {
      symptoms: ["Cool center, hot edges", "Sluggish steering", "Tire roll-over"],
      telemetryEvidence: "Edges 5-8°C hotter than center",
      solutions: [
        { adjustment: "Tire Pressure", direction: "increase", priority: 1, desc: "Raise by 1-2 PSI (cold)" }
      ],
      teaching: "Underinflated tire rolls over, overheating edges"
    },
    camberExcessive: {
      symptoms: ["Hot inner edge", "Poor straight-line traction"],
      telemetryEvidence: "Inner edge 8-12°C hotter than outer",
      solutions: [
        { adjustment: "Camber", direction: "decrease", priority: 1, desc: "Reduce negative camber by 0.2-0.5°" },
        { adjustment: "Tire Pressure", direction: "increase", priority: 2, desc: "Raise pressure to shift load outward" }
      ],
      teaching: "Too much negative camber loads inner edge excessively"
    }
  },
  
  exercises: [
    {
      id: "tire-001",
      title: "Tire Temperature Reading",
      description: "After 5-lap stint, record tire temps (inner-center-outer). Analyze pressure/camber effects",
      objective: "Learn to read tire temps as setup feedback",
      telemetryFocus: ["Tire surface temps", "Tire pressures hot vs cold", "Grip consistency over stint"],
      milestoneLink: "tire-reading-beginner"
    },
    {
      id: "tire-002",
      title: "Pressure Sweep Test",
      description: "Run 3 stints: -2 PSI, baseline, +2 PSI. Compare lap times and tire wear patterns",
      objective: "Feel how pressure affects handling and tire life",
      telemetryFocus: ["Lap time consistency", "Tire temp distribution", "Grip degradation rate"],
      milestoneLink: "tire-tuning-intermediate"
    }
  ]
};

// ============================================================================
// DOMAIN 6: DIFFERENTIAL TUNING
// ============================================================================

export const DIFFERENTIAL = {
  principles: {
    preload: {
      concept: "Preload determines when diff begins locking (neutral throttle)",
      optimal: "Enough for stability, not so much as to cause understeer",
      factors: [
        "Initial breakaway torque",
        "Affects both coast and power phases",
        "Sets baseline for power/coast settings"
      ],
      teaching: "Higher preload = more locked = more stable but less rotation",
      timMcArthur: {
        keyPrinciple: "Preload determines when diff begins locking (neutral throttle)",
        tuningStrategy: "Enough for stability, not so much as to cause understeer"
      }
    },
    powerLock: {
      concept: "Power lock percentage controls diff behavior under acceleration",
      optimal: "High for traction, lower for rotation on power",
      factors: [
        "Rear-drive: higher lock = better traction, more understeer",
        "Front-drive: affects front wheel fight and torque steer",
        "AWD: balances front/rear torque split"
      ],
      teaching: "More power lock = straighter on throttle, less lock = rotates more freely",
      timMcArthur: {
        tuningStrategy: "Entry understeer → reduce coast; Exit oversteer → reduce power",
        exercise: "Adjust coast and power separately → observe corner phase effects"
      }
    },
    coastLock: {
      concept: "Coast lock controls diff under deceleration/trailing throttle",
      optimal: "Lower for free rotation, higher for stability",
      factors: [
        "Affects turn-in behavior",
        "Controls stability when lifting mid-corner",
        "Impacts engine braking balance"
      ],
      teaching: "High coast lock = stable but understeers off-throttle; low = rotates freely but can snap"
    }
  },
  
  diagnostics: {
    powerLockTooHigh: {
      symptoms: ["Understeer on throttle", "Power-on push", "Tight on exit"],
      causes: ["Excessive power lock percentage", "Too much preload"],
      solutions: [
        { adjustment: "Diff Power Lock", direction: "decrease", priority: 1, desc: "Reduce by 5-10%" },
        { adjustment: "Diff Preload", direction: "decrease", priority: 2, desc: "Lower preload by 10-20 Nm" }
      ],
      teaching: "Too locked = inside wheel can't slip, causing push"
    },
    coastLockTooLow: {
      symptoms: ["Snap oversteer on lift", "Unstable turn-in", "Rear breaks away when lifting"],
      causes: ["Insufficient coast lock", "Too free on deceleration"],
      solutions: [
        { adjustment: "Diff Coast Lock", direction: "increase", priority: 1, desc: "Increase by 5-10%" },
        { adjustment: "Diff Preload", direction: "increase", priority: 2, desc: "Raise preload by 10-20 Nm" }
      ],
      teaching: "Too free on coast = rear wheels spin independently, causing instability"
    }
  },
  
  exercises: [
    {
      id: "diff-001",
      title: "Diff Lock Sensitivity Test",
      description: "Run power-on corner exits with -10% power lock, baseline, +10% power lock",
      objective: "Feel how power lock affects exit rotation and traction",
      telemetryFocus: ["Wheel speed difference (inside vs outside)", "Throttle application timing", "Exit speeds"],
      milestoneLink: "diff-mastery-beginner"
    }
  ]
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get all exercises for a specific setup domain
 */
export function getExercisesForDomain(domain: 'weight' | 'springs' | 'arbs' | 'dampers' | 'tires' | 'differential'): any[] {
  switch (domain) {
    case 'weight': return WEIGHT_DISTRIBUTION.exercises;
    case 'springs': return SPRINGS_RIDE_HEIGHT.exercises;
    case 'arbs': return ANTI_ROLL_BARS.exercises;
    case 'dampers': return DAMPERS.exercises;
    case 'tires': return TIRE_MANAGEMENT.exercises;
    case 'differential': return DIFFERENTIAL.exercises;
    default: return [];
  }
}

/**
 * Get teaching explanation for a setup parameter
 */
export function getTeachingForParameter(parameter: string): string {
  const lower = parameter.toLowerCase();
  
  if (lower.includes('arb') || lower.includes('anti-roll')) {
    return ANTI_ROLL_BARS.principles.rollStiffness.teaching;
  }
  if (lower.includes('spring')) {
    return SPRINGS_RIDE_HEIGHT.principles.springRate.teaching;
  }
  if (lower.includes('damper') || lower.includes('bump') || lower.includes('rebound')) {
    return DAMPERS.principles.rebound.teaching;
  }
  if (lower.includes('pressure')) {
    return TIRE_MANAGEMENT.principles.pressure.teaching;
  }
  if (lower.includes('camber')) {
    return TIRE_MANAGEMENT.principles.camber.teaching;
  }
  if (lower.includes('diff')) {
    return DIFFERENTIAL.principles.preload.teaching;
  }
  
  return "Adjust this parameter based on telemetry feedback and driver feel.";
}

/**
 * Get recommended exercise based on identified problem
 */
export function getRecommendedExercise(symptom: string): {
  id: string;
  title: string;
  description: string;
  objective: string;
  telemetryFocus: string[];
  milestoneLink: string;
} | null {
  const lower = symptom.toLowerCase();
  
  if (lower.includes('arb') || lower.includes('roll')) {
    return ANTI_ROLL_BARS.exercises[0];
  }
  if (lower.includes('spring') || lower.includes('bump')) {
    return SPRINGS_RIDE_HEIGHT.exercises[0];
  }
  if (lower.includes('damper') || lower.includes('rebound')) {
    return DAMPERS.exercises[0];
  }
  if (lower.includes('tire') || lower.includes('pressure') || lower.includes('temp')) {
    return TIRE_MANAGEMENT.exercises[0];
  }
  if (lower.includes('diff') || lower.includes('traction')) {
    return DIFFERENTIAL.exercises[0];
  }
  
  return null;
}

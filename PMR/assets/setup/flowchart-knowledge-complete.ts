/**
 * flowchart-knowledge-complete.ts
 * 
 * AUTHORITATIVE SOURCE: Unified setup knowledge from DDRE's methodology + VRCE Flowcharts
 * Cathedral Discipline: All AI recommendations MUST route through this file
 * 
 * Extracted by: User's friend from PDF sources
 * Date: 2025-12-06
 */

// ========================================
// COMPREHENSIVE SETUP FIELDS
// ========================================

export const SETUP_KNOWLEDGE = {
  Weight: {
    FrontRear: {
      Balanced: {
        description: "50/50 split for neutral handling",
        effect: "Predictable balance, equal grip front and rear",
        adjustmentImpact: "Shift ballast or fuel load"
      },
      ForwardBias: {
        description: "More weight on front axle",
        effect: "More stable under braking, risk of understeer",
        adjustmentImpact: "Move ballast forward, front-heavy fuel strategy"
      },
      RearBias: {
        description: "More weight on rear axle",
        effect: "Better traction on exit, risk of oversteer",
        adjustmentImpact: "Move ballast rearward, rear-heavy fuel strategy"
      }
    },
    SideToSide: {
      RightBias: {
        description: "More weight on right side",
        effect: "Improves grip in right-hand corners (oval setup)",
        adjustmentImpact: "Adjust cross-weight, ballast position"
      },
      LeftBias: {
        description: "More weight on left side",
        effect: "Improves grip in left-hand corners",
        adjustmentImpact: "Adjust cross-weight, ballast position"
      }
    },
    CornerWeighting: {
      description: "Individual corner weight distribution",
      targetRange: "Within 1-2% of ideal",
      adjustmentMethod: "Spring preload, ride height, ballast"
    },
    FuelLoadEffects: {
      description: "Fuel weight affects balance dynamically",
      effect: "Heavier car = more grip but slower lap times",
      strategy: "Account for fuel burn over stint"
    }
  },

  Springs: {
    Purpose: {
      Bottoming: {
        description: "Prevent chassis/suspension bottoming",
        solution: "Increase spring rate or raise ride height",
        symptoms: ["Harsh impacts", "Loss of aero", "Unpredictable handling"]
      },
      PreloadGrip: {
        description: "Stiffer spring preloads grip to that corner",
        effect: "Initial weight transfer on entry",
        adjustmentImpact: "Corner-specific grip tuning"
      }
    },
    Balance: {
      Understeer: {
        solutions: ["Soften front springs", "Stiffen rear springs"],
        reasoning: "Reduce front grip or increase rear grip",
        tradeoff: "May affect ride comfort"
      },
      Oversteer: {
        solutions: ["Stiffen front springs", "Soften rear springs"],
        reasoning: "Increase front grip or reduce rear grip",
        tradeoff: "May affect traction"
      }
    },
    SpringRateVsAero: {
      description: "Balance mechanical grip vs. aero platform",
      highDownforce: "Stiffer springs to maintain ride height",
      lowDownforce: "Softer springs for mechanical grip"
    }
  },

  AntiRollBar: {
    General: {
      Softer: {
        effect: "More grip at that end of the car",
        reasoning: "Allows more weight transfer, better tire contact",
        tradeoff: "More body roll, less responsive"
      },
      Stiffer: {
        effect: "Less body roll, but reduced grip",
        reasoning: "Limits weight transfer, reduces tire loading",
        tradeoff: "More responsive but less mechanical grip"
      }
    },
    Balance: {
      Understeer: {
        solutions: ["Soften front ARB", "Stiffen rear ARB"],
        priority: 1,
        reasoning: "Increase front grip or reduce rear grip"
      },
      Oversteer: {
        solutions: ["Stiffen front ARB", "Soften rear ARB"],
        priority: 1,
        reasoning: "Reduce front grip or increase rear grip"
      }
    },
    LeftRightBalance: {
      description: "Adjust individual ARB stiffness for asymmetric tracks",
      application: "Ovals, tracks with dominant turn direction"
    },
    RollResistanceVsGrip: {
      description: "Trade-off between body control and mechanical grip",
      highSpeed: "Stiffer ARB for aero platform stability",
      lowSpeed: "Softer ARB for mechanical grip"
    }
  },

  Tires: {
    Pressures: {
      description: "Adjust PSI to balance inner/middle/outer temps",
      targetRange: "± 2-3 PSI from baseline",
      hotPressureTarget: "Manufacturer spec (typically 28-32 PSI)",
      adjustmentEffect: {
        increase: "Reduces contact patch, stiffer feel, less grip",
        decrease: "Increases contact patch, softer feel, more grip but risk of overheating"
      }
    },
    Temperatures: {
      target: "~200°F (93°C) across tire width",
      innerEdgeHot: {
        symptom: "Inner edge > 10°F hotter than outer",
        cause: "Excessive negative camber or too much body roll",
        solution: "Reduce camber or stiffen ARB"
      },
      outerEdgeHot: {
        symptom: "Outer edge > 10°F hotter than inner",
        cause: "Insufficient camber or excessive body roll",
        solution: "Add negative camber or soften ARB"
      },
      centerHot: {
        symptom: "Center hotter than edges",
        cause: "Overinflated tire",
        solution: "Reduce tire pressure"
      },
      edgesCold: {
        symptom: "Edges colder than center",
        cause: "Underinflated tire",
        solution: "Increase tire pressure"
      }
    },
    SlipAngle: {
      description: "Angle between tire direction and travel direction",
      optimalRange: "4-8° for maximum grip",
      tooLow: "Underutilizing tire, slow corner speeds",
      tooHigh: "Scrubbing speed, excessive tire wear"
    },
    Wear: {
      description: "Monitor degradation over stints",
      evenWear: "Indicates good setup balance",
      unevenWear: "Indicates camber/pressure/alignment issues",
      strategy: "Balance performance vs. longevity"
    }
  },

  CamberCasterToe: {
    Camber: {
      description: "Tire tilt relative to vertical",
      negative: {
        effect: "Better cornering grip, tire tilts into corner",
        tradeoff: "Reduced straight-line grip, uneven wear",
        targetRange: "-2° to -4° (road course)"
      },
      positive: {
        effect: "Better straight-line grip",
        application: "Oval racing, drag racing",
        tradeoff: "Poor cornering grip"
      },
      balanceTemps: "Adjust camber to equalize inner/outer tire temps"
    },
    Caster: {
      description: "Steering axis tilt (front-to-back)",
      effect: "Affects camber gain during steering input",
      moreCaster: "More camber gain in corners, heavier steering",
      lessCaster: "Less camber gain, lighter steering",
      targetRange: "+3° to +7° (typical)"
    },
    Toe: {
      FrontToeIn: {
        effect: "Stable on straights, dull turn-in",
        application: "High-speed stability, oval racing",
        tradeoff: "Slower corner entry response"
      },
      FrontToeOut: {
        effect: "Sharper turn-in, better rotation",
        application: "Tight, technical circuits",
        tradeoff: "Less stable on straights, tire scrub"
      },
      RearToeIn: {
        effect: "Stable under power, reduces oversteer",
        application: "High-power cars, wet conditions",
        tradeoff: "Reduced rotation"
      },
      RearToeOut: {
        effect: "Improves rotation, risk of instability",
        application: "Low-power cars, tight circuits",
        tradeoff: "Unstable under power, tire scrub"
      }
    }
  },

  Dampers: {
    Braking: {
      description: "Front rebound/bump for braking stability",
      frontRebound: {
        softer: "More front grip, dive control",
        stiffer: "Less nose dive, sharper response"
      },
      frontBump: {
        softer: "Better surface compliance",
        stiffer: "More control over bumps"
      }
    },
    Acceleration: {
      description: "Rear rebound/bump for traction",
      rearRebound: {
        softer: "More rear grip on exit",
        stiffer: "Less squat, better aero platform"
      },
      rearBump: {
        softer: "Better surface compliance on exit",
        stiffer: "More control, reduced traction"
      }
    },
    SideToSide: {
      description: "Balance left/right damping for asymmetric tracks",
      application: "Ovals, tracks with turn preference"
    },
    FastDampingResponse: {
      description: "High-speed damping for sharp inputs",
      application: "Kerbs, chicanes, bumpy surfaces"
    },
    DiagonalDampingBalance: {
      description: "Cross-car damping for weight transfer",
      application: "Corner entry/exit stability"
    }
  },

  Differential: {
    Power: {
      description: "Controls traction on throttle application",
      moreLock: {
        effect: "More traction, better drive out of corners",
        tradeoff: "Understeer on power, reduced rotation"
      },
      lessLock: {
        effect: "Better rotation, easier to turn",
        tradeoff: "Wheel spin, traction loss"
      }
    },
    Coast: {
      description: "Controls stability off-throttle",
      moreLock: {
        effect: "More stable on lift, reduced oversteer",
        tradeoff: "Less rotation on entry"
      },
      lessLock: {
        effect: "Better rotation on entry",
        tradeoff: "Unstable on lift, oversteer risk"
      }
    },
    Preload: {
      description: "Sets baseline lock/unlock behavior",
      increase: "Earlier lock, more stability",
      decrease: "Later lock, more rotation",
      targetRange: "Balance traction vs. rotation needs"
    }
  },

  Aerodynamics: {
    FrontWing: {
      increase: {
        effect: "More front downforce, better turn-in",
        tradeoff: "More drag, lower top speed"
      },
      decrease: {
        effect: "Less drag, higher top speed",
        tradeoff: "Less front grip, understeer"
      }
    },
    RearWing: {
      increase: {
        effect: "More rear downforce, better traction",
        tradeoff: "More drag, lower top speed"
      },
      decrease: {
        effect: "Less drag, higher top speed",
        tradeoff: "Less rear grip, oversteer on exit"
      }
    },
    RideHeight: {
      lower: {
        effect: "More downforce, better aero efficiency",
        tradeoff: "Risk of bottoming, reduced mechanical grip"
      },
      higher: {
        effect: "Better mechanical grip, less bottoming",
        tradeoff: "Less downforce, higher drag"
      }
    },
    DragReductionVsCornering: {
      description: "Balance straight-line speed vs. cornering grip",
      powerTracks: "Lower wing angles for top speed",
      technicalTracks: "Higher wing angles for cornering"
    }
  },

  Gearing: {
    Ratios: {
      description: "Optimize for torque band vs. track layout",
      shorter: "More acceleration, frequent shifts",
      longer: "Higher top speed, less shifting",
      targetRange: "Peak power at key track zones"
    },
    Shifts: {
      description: "Avoid unnecessary gear changes in corners",
      strategy: "Gear should hold through entire corner or straight",
      tradeoff: "Compromise between acceleration and consistency"
    },
    TorqueBandAlignment: {
      description: "Keep engine in optimal RPM range",
      application: "Match gear ratios to power curve"
    }
  }
};

// ========================================
// FLOWCHART DECISION LOGIC
// ========================================

export const FLOWCHART_LOGIC_COMPLETE = {
  Understeer: {
    Entry: {
      symptoms: ["Washing out on turn-in", "Wide line", "Requires more steering input"],
      telemetrySignatures: ["Low lateral G", "Wide pathLateral", "Low entry speed"],
      solutions: [
        { action: "Soften front ARB", priority: 1, reasoning: "Increase front grip" },
        { action: "Soften front springs", priority: 2, reasoning: "More front mechanical grip" },
        { action: "Shift weight rearward", priority: 3, reasoning: "Reduce front load" },
        { action: "Increase front wing angle", priority: 4, reasoning: "More front downforce" },
        { action: "Reduce front tire pressure", priority: 5, reasoning: "Larger contact patch" }
      ]
    },
    Apex: {
      symptoms: ["Mid-corner push", "Cannot hold line", "Requires reduced throttle"],
      telemetrySignatures: ["Wide pathLateral at apex", "Low apex speed", "Sustained understeer"],
      solutions: [
        { action: "Stiffen front springs", priority: 1, reasoning: "Sharpen response" },
        { action: "Increase front camber", priority: 2, reasoning: "Better tire contact" },
        { action: "Lower front tire pressure", priority: 3, reasoning: "Increase grip" },
        { action: "Soften rear ARB", priority: 4, reasoning: "Transfer grip to front" },
        { action: "Increase front wing angle", priority: 5, reasoning: "More downforce" }
      ]
    },
    Exit: {
      symptoms: ["Front washing out on throttle", "Cannot apply full power", "Wide exit"],
      telemetrySignatures: ["Low exit speed", "Wide pathLateral on exit", "Throttle limited"],
      solutions: [
        { action: "Increase diff lock", priority: 1, reasoning: "Put power down, rotate car" },
        { action: "Adjust front toe-out", priority: 2, reasoning: "Better turn-in response" },
        { action: "Raise rear tire pressure", priority: 3, reasoning: "Shift grip forward" },
        { action: "Stiffen rear ARB", priority: 4, reasoning: "Reduce rear grip" },
        { action: "Reduce rear wing angle", priority: 5, reasoning: "Less rear downforce" }
      ]
    }
  },

  Oversteer: {
    Entry: {
      symptoms: ["Rear rotating too early", "Unstable on trail braking", "Snap oversteer"],
      telemetrySignatures: ["High lateral G variance", "Early rotation", "Braking instability"],
      solutions: [
        { action: "Stiffen front ARB", priority: 1, reasoning: "Reduce front grip" },
        { action: "Stiffen front springs", priority: 2, reasoning: "Less front compliance" },
        { action: "Shift weight forward", priority: 3, reasoning: "Increase front load" },
        { action: "Soften rear ARB", priority: 4, reasoning: "More rear grip" },
        { action: "Shift brake bias forward", priority: 5, reasoning: "More front braking" }
      ]
    },
    Apex: {
      symptoms: ["Mid-corner rotation too aggressive", "Rear stepping out", "Unstable"],
      telemetrySignatures: ["High pathLateral variance", "Rear instability", "Low confidence"],
      solutions: [
        { action: "Soften rear ARB", priority: 1, reasoning: "More rear grip" },
        { action: "Soften rear springs", priority: 2, reasoning: "Improve rear compliance" },
        { action: "Reduce rear weight", priority: 3, reasoning: "Less rear load" },
        { action: "Increase rear wing angle", priority: 4, reasoning: "More rear downforce" },
        { action: "Increase rear tire pressure", priority: 5, reasoning: "Stiffen rear" }
      ]
    },
    Exit: {
      symptoms: ["Rear stepping out on power", "Wheel spin", "Traction loss"],
      telemetrySignatures: ["High lateral variance on power", "Low exit speed", "Instability"],
      solutions: [
        { action: "Reduce diff lock", priority: 1, reasoning: "Allow more rotation" },
        { action: "Adjust rear toe-in", priority: 2, reasoning: "Stabilize rear" },
        { action: "Lower rear tire pressure", priority: 3, reasoning: "More rear grip" },
        { action: "Soften rear springs", priority: 4, reasoning: "Better traction" },
        { action: "Increase rear wing angle", priority: 5, reasoning: "More downforce" }
      ]
    }
  },

  BrakingInstability: {
    Entry: {
      symptoms: ["Car unstable under braking", "Difficult to trail-brake", "Rear locks"],
      telemetrySignatures: ["High variance under braking", "Lateral instability"],
      solutions: [
        { action: "Adjust front rebound damping", priority: 1, reasoning: "Control nose dive" },
        { action: "Shift weight rearward", priority: 2, reasoning: "Stabilize rear" },
        { action: "Increase rear ARB", priority: 3, reasoning: "Reduce rear roll" },
        { action: "Shift brake bias forward", priority: 4, reasoning: "More front braking" }
      ]
    },
    Exit: {
      symptoms: ["Unstable on lift", "Snap on deceleration"],
      telemetrySignatures: ["High variance on coast"],
      solutions: [
        { action: "Balance diagonal damping", priority: 1, reasoning: "Even weight transfer" },
        { action: "Adjust brake bias", priority: 2, reasoning: "Balance braking forces" },
        { action: "Increase coast diff lock", priority: 3, reasoning: "Stabilize rear" }
      ]
    }
  },

  TractionLoss: {
    Exit: {
      symptoms: ["Wheel spin on exit", "Cannot apply full throttle", "Rear sliding"],
      telemetrySignatures: ["Low exit speed", "High wheel slip", "Traction limited"],
      solutions: [
        { action: "Soften rear springs", priority: 1, reasoning: "Improve mechanical grip" },
        { action: "Reduce diff preload", priority: 2, reasoning: "Allow more wheel speed difference" },
        { action: "Adjust rear toe-in", priority: 3, reasoning: "Stabilize under power" },
        { action: "Lower rear tire pressure", priority: 4, reasoning: "Larger contact patch" },
        { action: "Increase rear wing angle", priority: 5, reasoning: "More downforce" }
      ]
    }
  }
};

// ========================================
// SEBRING-SPECIFIC CORNER OVERLAY
// ========================================

export const SEBRING_CORNER_KNOWLEDGE = {
  T1: {
    name: "Big Bend",
    turnNumber: 1,
    profile: "Fast left-hander, high entry speed",
    speedRange: [180, 210],
    commonIssues: ["Entry understeer", "Exit instability"],
    flowChartLinks: {
      UndersteerEntry: {
        issue: "Understeer.Entry",
        specificRecommendations: ["Soften front ARB", "Shift weight rearward", "Increase front wing angle"],
        priorityAdjustment: "High-speed corner - aero critical"
      },
      OversteerExit: {
        issue: "Oversteer.Exit",
        specificRecommendations: ["Reduce diff lock", "Soften rear springs", "Adjust rear toe-in"],
        priorityAdjustment: "Exit speed critical for following straight"
      }
    }
  },

  T3: {
    name: "Hairpin",
    turnNumber: 3,
    profile: "Tight right-hander",
    speedRange: [70, 90],
    commonIssues: ["Mid-corner push"],
    flowChartLinks: {
      UndersteerApex: {
        issue: "Understeer.Apex",
        specificRecommendations: ["Increase front camber", "Lower front tire pressure", "Soften front ARB"],
        priorityAdjustment: "Mechanical grip critical in slow corner"
      }
    }
  },

  T4: {
    name: "Tower Turn",
    turnNumber: 4,
    profile: "Hairpin, heavy braking",
    speedRange: [70, 90],
    commonIssues: ["Braking instability", "Exit traction loss"],
    flowChartLinks: {
      BrakingInstability: {
        issue: "BrakingInstability.Entry",
        specificRecommendations: ["Adjust front rebound damping", "Shift weight rearward", "Shift brake bias forward"],
        priorityAdjustment: "Heavy braking zone - stability paramount"
      },
      TractionLossExit: {
        issue: "TractionLoss.Exit",
        specificRecommendations: ["Soften rear springs", "Reduce diff preload", "Lower rear tire pressure"],
        priorityAdjustment: "Critical for straight-line speed"
      }
    }
  },

  T7: {
    name: "Big Bend",
    turnNumber: 7,
    profile: "Big Bend left",
    speedRange: [65, 80],
    commonIssues: ["Mid-corner oversteer"],
    flowChartLinks: {
      OversteerApex: {
        issue: "Oversteer.Apex",
        specificRecommendations: ["Soften rear ARB", "Reduce rear weight", "Increase rear wing angle"],
        priorityAdjustment: "Slowest corner - traction critical"
      }
    }
  },

  T8: {
    name: "Cunningham Entry",
    turnNumber: 8,
    profile: "Fast sweeper, bumpy apex",
    speedRange: [150, 170],
    commonIssues: ["Apex oversteer"],
    flowChartLinks: {
      OversteerApex: {
        issue: "Oversteer.Apex",
        specificRecommendations: ["Soften rear ARB", "Soften rear springs", "Soften rear rebound damping"],
        priorityAdjustment: "Bumpy surface - suspension compliance critical"
      }
    }
  },

  T9: {
    name: "Cunningham Exit",
    turnNumber: 9,
    profile: "Fast sweeper exit",
    speedRange: [150, 170],
    commonIssues: ["Apex understeer"],
    flowChartLinks: {
      UndersteerApex: {
        issue: "Understeer.Apex",
        specificRecommendations: ["Stiffen front springs", "Increase front camber", "Soften rear ARB"],
        priorityAdjustment: "High-speed corner - aero balance critical"
      }
    }
  },

  T10: {
    name: "Collier Curve",
    turnNumber: 10,
    profile: "Medium-speed right, off-camber",
    speedRange: [120, 140],
    commonIssues: ["Exit instability"],
    flowChartLinks: {
      OversteerExit: {
        issue: "Oversteer.Exit",
        specificRecommendations: ["Reduce diff lock", "Adjust rear toe-in", "Soften rear ARB"],
        priorityAdjustment: "Off-camber - rear stability critical"
      }
    }
  },

  T13: {
    name: "Tower Turn",
    turnNumber: 13,
    profile: "Tight hairpin, heavy braking",
    speedRange: [70, 85],
    commonIssues: ["Braking instability"],
    flowChartLinks: {
      BrakingInstability: {
        issue: "BrakingInstability.Entry",
        specificRecommendations: ["Adjust brake bias", "Balance diagonal damping", "Stiffen front rebound"],
        priorityAdjustment: "Critical braking zone"
      }
    }
  },

  T15: {
    name: "Bishop Bend",
    turnNumber: 15,
    profile: "Fast right kink",
    speedRange: [170, 190],
    commonIssues: ["High-speed aero push"],
    flowChartLinks: {
      UndersteerHighSpeed: {
        issue: "Understeer.Apex",
        specificRecommendations: ["Increase front wing angle", "Reduce rear wing angle", "Lower front ride height"],
        priorityAdjustment: "Aero-dependent - downforce balance critical"
      }
    }
  },

  T16: {
    name: "Le Mans Curve",
    turnNumber: 16,
    profile: "Fast right kink",
    speedRange: [160, 180],
    commonIssues: ["Exit traction loss"],
    flowChartLinks: {
      TractionLossExit: {
        issue: "TractionLoss.Exit",
        specificRecommendations: ["Soften rear springs", "Reduce diff preload", "Increase rear wing angle"],
        priorityAdjustment: "High-speed exit - traction and stability"
      }
    }
  },

  T17: {
    name: "Sunset Bend",
    turnNumber: 17,
    profile: "Long right-hander leading to main straight",
    speedRange: [130, 150],
    commonIssues: ["Exit instability", "Mid-corner push"],
    flowChartLinks: {
      OversteerExit: {
        issue: "Oversteer.Exit",
        specificRecommendations: ["Reduce diff lock", "Soften rear ARB", "Adjust rear toe-in"],
        priorityAdjustment: "Most critical corner - sets up entire lap"
      },
      UndersteerMidCorner: {
        issue: "Understeer.Apex",
        specificRecommendations: ["Soften front ARB", "Shift weight rearward", "Increase front wing angle"],
        priorityAdjustment: "Long corner - sustained balance needed"
      }
    }
  }
};

// ========================================
// CATHEDRAL ENFORCEMENT
// ========================================

export const CATHEDRAL_RULES = {
  traceabilityRequired: true,
  flowchartMandatory: true,
  noImprovisation: true,
  citationFormat: {
    example: "Oversteer.Exit → Reduce diff lock (Priority 1)",
    structure: "<Issue>.<Phase> → <Action> (Priority <N>)"
  },
  artifactLogging: {
    taskmd: "All recommendations logged with flowchart path",
    vault: "JSON artifacts stored with full telemetry evidence"
  }
};

export default {
  SETUP_KNOWLEDGE,
  FLOWCHART_LOGIC_COMPLETE,
  SEBRING_CORNER_KNOWLEDGE,
  CATHEDRAL_RULES
};

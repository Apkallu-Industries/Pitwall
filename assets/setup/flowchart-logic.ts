// assets/setup/flowchart-logic.ts
// Structured decision trees from VRCE flowcharts for automated setup recommendations
// Source: VRCE_Flowcharts.pdf (Corner Balance & Handling Diagnostics)
//
// NOTE: All recommendations use RELATIVE changes (clicks, notches, %) instead of
// absolute values. This makes suggestions universal across all sims and regions.

export const CORNER_BALANCE_LOGIC = {
  // Left-hand corners (T1, T3, T7, etc.)
  left: {
    entry: {
      understeer: {
        symptom: "Understeer on entry (left corners)",
        phase: "entry",
        cornerType: "left",
        recommendations: [
          { adjustment: "Front ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 1, desc: "Reduce front roll stiffness" },
          { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 2, desc: "Increase rear roll stiffness" },
          { adjustment: "LF Pressure", direction: "decrease", magnitude: "1-2 notches", priority: 3, desc: "Soften left-front tire" },
          { adjustment: "RR Pressure", direction: "increase", magnitude: "1-2 notches", priority: 3, desc: "Stiffen right-rear tire" },
          { adjustment: "Front Rebound", direction: "decrease", magnitude: "2-4 clicks", priority: 4, desc: "Allow faster front compression" },
        ],
        coaching: "Turn in earlier with less steering input. Front is washing out — need more front grip or less rear grip."
      },
      oversteer: {
        symptom: "Oversteer on entry (left corners)",
        phase: "entry",
        cornerType: "left",
        recommendations: [
          { adjustment: "Front ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Increase front roll stiffness" },
          { adjustment: "Rear ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 2, desc: "Reduce rear roll stiffness" },
          { adjustment: "RF Pressure", direction: "increase", magnitude: "1-2 notches", priority: 3, desc: "Stiffen right-front tire" },
          { adjustment: "LR Pressure", direction: "decrease", magnitude: "1-2 notches", priority: 3, desc: "Soften left-rear tire" },
          { adjustment: "Rear Rebound", direction: "decrease", magnitude: "2-4 clicks", priority: 4, desc: "Allow faster rear compression" },
          { adjustment: "Brake Bias", direction: "forward", magnitude: "0.5-1%", priority: 5, desc: "Shift brake balance toward front" },
        ],
        coaching: "Rear is rotating too early. Trail-brake deeper or reduce rear grip."
      }
    },
    apex: {
      understeer: {
        symptom: "Understeer at apex (left corners)",
        phase: "apex",
        cornerType: "left",
        recommendations: [
          { adjustment: "Front ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 1, desc: "Reduce front roll stiffness" },
          { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 2, desc: "Increase rear roll stiffness" },
          { adjustment: "LF Camber", direction: "increase", magnitude: "0.1-0.2°", priority: 3, desc: "More negative camber (better contact)" },
          { adjustment: "Front Spring", direction: "decrease", magnitude: "5-10%", priority: 4, desc: "Softer front springs" },
        ],
        coaching: "Mid-corner push. Need more front mechanical grip or reduce rear grip."
      },
      oversteer: {
        symptom: "Oversteer at apex (left corners)",
        phase: "apex",
        cornerType: "left",
        recommendations: [
          { adjustment: "Front ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Increase front roll stiffness" },
          { adjustment: "Rear ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 2, desc: "Reduce rear roll stiffness" },
          { adjustment: "LR Camber", direction: "increase", magnitude: "0.1-0.2°", priority: 3, desc: "More negative camber on loaded tire" },
          { adjustment: "Rear Spring", direction: "decrease", magnitude: "5-10%", priority: 4, desc: "Softer rear springs" },
        ],
        coaching: "Mid-corner rotation is too aggressive. Reduce rear grip or add front grip."
      }
    },
    exit: {
      understeer: {
        symptom: "Understeer on exit (left corners)",
        phase: "exit",
        cornerType: "left",
        recommendations: [
          { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Stiffen rear to shift weight forward" },
          { adjustment: "LF Pressure", direction: "increase", magnitude: "1-2 notches", priority: 2, desc: "Stiffen outside-front tire" },
          { adjustment: "RR Pressure", direction: "increase", magnitude: "1-2 notches", priority: 2, desc: "Stiffen inside-rear tire" },
          { adjustment: "Diff Preload", direction: "decrease", magnitude: "1-2 clicks", priority: 3, desc: "Allow more rotation on power" },
          { adjustment: "LF Bump", direction: "decrease", magnitude: "2-3 clicks", priority: 4, desc: "Soften compression damping" },
        ],
        coaching: "Front washing out on throttle application. Delay throttle or add front grip."
      },
      oversteer: {
        symptom: "Oversteer on exit (left corners)",
        phase: "exit",
        cornerType: "left",
        recommendations: [
          { adjustment: "Rear ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 1, desc: "Soften rear to improve traction" },
          { adjustment: "Diff Preload", direction: "increase", magnitude: "1-2 clicks", priority: 2, desc: "Lock diff earlier for stability" },
          { adjustment: "LR Pressure", direction: "decrease", magnitude: "1-2 notches", priority: 3, desc: "Soften inside-rear tire" },
          { adjustment: "Rear Bump", direction: "increase", magnitude: "2-3 clicks", priority: 4, desc: "Slow down rear compression" },
          { adjustment: "TC Level", direction: "increase", magnitude: "+1 step", priority: 5, desc: "Add traction control intervention" },
        ],
        coaching: "Rear stepping out on power. Reduce throttle aggression or increase rear traction."
      }
    }
  },

  // Right-hand corners (mirror logic)
  right: {
    entry: {
      understeer: {
        symptom: "Understeer on entry (right corners)",
        phase: "entry",
        cornerType: "right",
        recommendations: [
          { adjustment: "Front ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 1, desc: "Reduce front roll stiffness" },
          { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 2, desc: "Increase rear roll stiffness" },
          { adjustment: "RF Pressure", direction: "decrease", magnitude: "1-2 notches", priority: 3, desc: "Soften right-front tire" },
          { adjustment: "LR Pressure", direction: "increase", magnitude: "1-2 notches", priority: 3, desc: "Stiffen left-rear tire" },
          { adjustment: "Front Rebound", direction: "decrease", magnitude: "2-4 clicks", priority: 4, desc: "Allow faster front compression" },
        ],
        coaching: "Turn in earlier with less steering input. Front is washing out."
      },
      oversteer: {
        symptom: "Oversteer on entry (right corners)",
        phase: "entry",
        cornerType: "right",
        recommendations: [
          { adjustment: "Front ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Increase front roll stiffness" },
          { adjustment: "Rear ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 2, desc: "Reduce rear roll stiffness" },
          { adjustment: "LF Pressure", direction: "increase", magnitude: "1-2 notches", priority: 3, desc: "Stiffen left-front tire" },
          { adjustment: "RR Pressure", direction: "decrease", magnitude: "1-2 notches", priority: 3, desc: "Soften right-rear tire" },
          { adjustment: "Rear Rebound", direction: "decrease", magnitude: "2-4 clicks", priority: 4, desc: "Allow faster rear compression" },
          { adjustment: "Brake Bias", direction: "forward", magnitude: "0.5-1%", priority: 5, desc: "Shift brake balance forward" },
        ],
        coaching: "Rear rotating too early. Trail-brake deeper or reduce rear grip."
      }
    },
    apex: {
      understeer: {
        symptom: "Understeer at apex (right corners)",
        phase: "apex",
        cornerType: "right",
        recommendations: [
          { adjustment: "Front ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 1, desc: "Reduce front roll stiffness" },
          { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 2, desc: "Increase rear roll stiffness" },
          { adjustment: "RF Camber", direction: "increase", magnitude: "0.1-0.2°", priority: 3, desc: "More negative camber" },
          { adjustment: "Front Spring", direction: "decrease", magnitude: "5-10%", priority: 4, desc: "Softer front springs" },
        ],
        coaching: "Mid-corner push. Need more front mechanical grip."
      },
      oversteer: {
        symptom: "Oversteer at apex (right corners)",
        phase: "apex",
        cornerType: "right",
        recommendations: [
          { adjustment: "Front ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Increase front roll stiffness" },
          { adjustment: "Rear ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 2, desc: "Reduce rear roll stiffness" },
          { adjustment: "RR Camber", direction: "increase", magnitude: "0.1-0.2°", priority: 3, desc: "More negative camber on loaded tire" },
          { adjustment: "Rear Spring", direction: "decrease", magnitude: "5-10%", priority: 4, desc: "Softer rear springs" },
        ],
        coaching: "Mid-corner rotation too aggressive. Reduce rear grip."
      }
    },
    exit: {
      understeer: {
        symptom: "Understeer on exit (right corners)",
        phase: "exit",
        cornerType: "right",
        recommendations: [
          { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Stiffen rear" },
          { adjustment: "RF Pressure", direction: "increase", magnitude: "1-2 notches", priority: 2, desc: "Stiffen outside-front" },
          { adjustment: "LR Pressure", direction: "increase", magnitude: "1-2 notches", priority: 2, desc: "Stiffen inside-rear" },
          { adjustment: "Diff Preload", direction: "decrease", magnitude: "1-2 clicks", priority: 3, desc: "Allow more rotation" },
          { adjustment: "RF Bump", direction: "decrease", magnitude: "2-3 clicks", priority: 4, desc: "Soften compression" },
        ],
        coaching: "Front washing out on throttle. Delay throttle or add front grip."
      },
      oversteer: {
        symptom: "Oversteer on exit (right corners)",
        phase: "exit",
        cornerType: "right",
        recommendations: [
          { adjustment: "Rear ARB", direction: "decrease", magnitude: "2-3 clicks", priority: 1, desc: "Soften rear for traction" },
          { adjustment: "Diff Preload", direction: "increase", magnitude: "1-2 clicks", priority: 2, desc: "Lock diff earlier" },
          { adjustment: "RR Pressure", direction: "decrease", magnitude: "1-2 notches", priority: 3, desc: "Soften inside-rear" },
          { adjustment: "Rear Bump", direction: "increase", magnitude: "2-3 clicks", priority: 4, desc: "Slow rear compression" },
          { adjustment: "TC Level", direction: "increase", magnitude: "+1 step", priority: 5, desc: "Add TC intervention" },
        ],
        coaching: "Rear stepping out on power. Reduce throttle aggression."
      }
    }
  }
};

// ------------------------------------------------------------
// Road racing: top-level ladders (highest impact first)
// ------------------------------------------------------------

export const ROAD_RACING_HANDLING_LADDERS = {
  note:
    "Recommendations are sorted by level of impact. Higher on the list = greater impact. For subtle changes, consider the lower items.",

  understeer: {
    symptom: "General understeer",
    recommendations: [
      { adjustment: "Front ARB", direction: "decrease", magnitude: "1-2 clicks", priority: 1, desc: "More front grip" },
      { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Less rear grip / more rotation" },

      { adjustment: "Front Springs", direction: "decrease", magnitude: "5-10%", priority: 2, desc: "More front mechanical grip" },
      { adjustment: "Rear Springs", direction: "increase", magnitude: "5-10%", priority: 2, desc: "Shift balance toward rotation" },

      { adjustment: "Front Weight", direction: "decrease", magnitude: "Small shift", priority: 3, desc: "Shift distribution rearward" },
      { adjustment: "Rear Weight", direction: "increase", magnitude: "Small shift", priority: 3, desc: "Add rear weight / reduce front load" },

      { adjustment: "Front Spoiler", direction: "increase", magnitude: "1 step", priority: 4, desc: "More front downforce (high-speed only)" },
      { adjustment: "Rear Spoiler", direction: "decrease", magnitude: "1 step", priority: 4, desc: "Less rear downforce (high-speed only)" },

      { adjustment: "Front Tire Pressures", direction: "decrease", magnitude: "1-2 notches", priority: 5, desc: "Increase contact patch / front grip" },
      { adjustment: "Rear Tire Pressures", direction: "increase", magnitude: "1-2 notches", priority: 5, desc: "Reduce rear grip slightly" },
    ],
  },

  oversteer: {
    symptom: "General oversteer",
    recommendations: [
      { adjustment: "Front ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Reduce front grip / stabilize" },
      { adjustment: "Rear ARB", direction: "decrease", magnitude: "1-2 clicks", priority: 1, desc: "More rear grip" },

      { adjustment: "Front Springs", direction: "increase", magnitude: "5-10%", priority: 2, desc: "Reduce front grip / stabilize" },
      { adjustment: "Rear Springs", direction: "decrease", magnitude: "5-10%", priority: 2, desc: "Increase rear traction" },

      { adjustment: "Front Weight", direction: "increase", magnitude: "Small shift", priority: 3, desc: "Shift distribution forward" },
      { adjustment: "Rear Weight", direction: "decrease", magnitude: "Small shift", priority: 3, desc: "Reduce rear bias" },

      { adjustment: "Front Spoiler", direction: "decrease", magnitude: "1 step", priority: 4, desc: "Less front downforce (high-speed only)" },
      { adjustment: "Rear Spoiler", direction: "increase", magnitude: "1 step", priority: 4, desc: "More rear downforce (high-speed only)" },

      { adjustment: "Front Tire Pressures", direction: "increase", magnitude: "1-2 notches", priority: 5, desc: "Reduce front grip slightly" },
      { adjustment: "Rear Tire Pressures", direction: "decrease", magnitude: "1-2 notches", priority: 5, desc: "Increase rear grip" },
    ],
  },
} as const;

// ------------------------------------------------------------
// Oval stock car: push/loose ladders + phase hints (left turns)
// ------------------------------------------------------------

export const OVAL_STOCK_CAR_LOGIC = {
  assumptions: [
    "Driver is in a typical stock car",
    "Track is an oval (left turns only)",
  ],

  push: {
    symptom: "General understeer (push)",
    recommendations: [
      { adjustment: "Front ARB", direction: "decrease", magnitude: "1-2 clicks", priority: 1, desc: "More front grip" },
      { adjustment: "Rear ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "More rotation" },

      { adjustment: "LF Spring", direction: "increase", magnitude: "1 step", priority: 2, desc: "Tune diagonal / platform" },
      { adjustment: "RR Spring", direction: "increase", magnitude: "1 step", priority: 2, desc: "Tune diagonal / platform" },

      { adjustment: "Front Spoiler", direction: "increase", magnitude: "1 step", priority: 3, desc: "More front downforce" },
      { adjustment: "Rear Spoiler", direction: "decrease", magnitude: "1 step", priority: 3, desc: "Less rear downforce" },

      { adjustment: "Front Weight", direction: "decrease", magnitude: "Small shift", priority: 4, desc: "Shift distribution rearward" },
      { adjustment: "Rear Weight", direction: "increase", magnitude: "Small shift", priority: 4, desc: "Add rear bias" },

      { adjustment: "LF Spring Rubber", direction: "increase", magnitude: "1 step", priority: 5, desc: "Add rate / support" },
      { adjustment: "RR Spring Rubber", direction: "increase", magnitude: "1 step", priority: 5, desc: "Add rate / support" },

      { adjustment: "LF Pressure", direction: "increase", magnitude: "1-2 notches", priority: 6, desc: "Match chart: +LF" },
      { adjustment: "RR Pressure", direction: "increase", magnitude: "1-2 notches", priority: 6, desc: "Match chart: +RR" },
    ],
    phases: {
      entry: [{ adjustment: "Trackbar", direction: "decrease", magnitude: "1 step", priority: 1, desc: "Entry: -Trackbar" }],
      apex: [{ adjustment: "Wedge", direction: "decrease", magnitude: "1 step", priority: 1, desc: "Apex: -Wedge" }],
      exit: [{ adjustment: "Trackbar", direction: "increase", magnitude: "1 step", priority: 1, desc: "Exit: +Trackbar" }],
    },
    supporting: [
      { adjustment: "LF Caster", direction: "increase", magnitude: "0.5°", priority: 1, desc: "More LF caster" },
      { adjustment: "Front Toe Out", direction: "increase", magnitude: "Small", priority: 2, desc: "More turn-in" },
      { adjustment: "RF Bump", direction: "decrease", magnitude: "1-2 clicks", priority: 3, desc: "Match chart pairing" },
      { adjustment: "LR Rebound", direction: "increase", magnitude: "1-2 clicks", priority: 3, desc: "Match chart pairing" },
      { adjustment: "Rear Toe Out", direction: "increase", magnitude: "Small", priority: 4, desc: "More rotation" },
      { adjustment: "RF Rebound", direction: "decrease", magnitude: "1-2 clicks", priority: 5, desc: "Match chart pairing" },
      { adjustment: "LR Bump", direction: "increase", magnitude: "1-2 clicks", priority: 5, desc: "Match chart pairing" },
    ],
    reminders: ["Re-check tire temperatures", "Re-check camber settings"],
  },

  loose: {
    symptom: "General oversteer (loose)",
    recommendations: [
      { adjustment: "Front ARB", direction: "increase", magnitude: "1-2 clicks", priority: 1, desc: "Stabilize" },
      { adjustment: "Rear ARB", direction: "decrease", magnitude: "1-2 clicks", priority: 1, desc: "More rear grip" },

      { adjustment: "RF Spring", direction: "increase", magnitude: "1 step", priority: 2, desc: "Tune diagonal / platform" },
      { adjustment: "LR Spring", direction: "increase", magnitude: "1 step", priority: 2, desc: "Tune diagonal / platform" },

      { adjustment: "Front Spoiler", direction: "decrease", magnitude: "1 step", priority: 3, desc: "Less front downforce" },
      { adjustment: "Rear Spoiler", direction: "increase", magnitude: "1 step", priority: 3, desc: "More rear downforce" },

      { adjustment: "Front Weight", direction: "increase", magnitude: "Small shift", priority: 4, desc: "Shift distribution forward" },
      { adjustment: "Rear Weight", direction: "decrease", magnitude: "Small shift", priority: 4, desc: "Reduce rear bias" },

      { adjustment: "RF Spring Rubber", direction: "increase", magnitude: "1 step", priority: 5, desc: "Add rate / support" },
      { adjustment: "LR Spring Rubber", direction: "increase", magnitude: "1 step", priority: 5, desc: "Add rate / support" },

      { adjustment: "RF Pressure", direction: "increase", magnitude: "1-2 notches", priority: 6, desc: "Match chart: +RF" },
      { adjustment: "LR Pressure", direction: "increase", magnitude: "1-2 notches", priority: 6, desc: "Match chart: +LR" },
    ],
    phases: {
      entry: [{ adjustment: "Trackbar", direction: "increase", magnitude: "1 step", priority: 1, desc: "Entry: +Trackbar" }],
      apex: [{ adjustment: "Wedge", direction: "increase", magnitude: "1 step", priority: 1, desc: "Apex: +Wedge" }],
      exit: [{ adjustment: "Trackbar", direction: "decrease", magnitude: "1 step", priority: 1, desc: "Exit: -Trackbar" }],
    },
    supporting: [
      { adjustment: "LF Caster", direction: "decrease", magnitude: "0.5°", priority: 1, desc: "Less LF caster" },
      { adjustment: "Front Toe Out", direction: "decrease", magnitude: "Small", priority: 2, desc: "Less toe-out" },
      { adjustment: "RF Bump", direction: "increase", magnitude: "1-2 clicks", priority: 3, desc: "Match chart pairing" },
      { adjustment: "LR Rebound", direction: "decrease", magnitude: "1-2 clicks", priority: 3, desc: "Match chart pairing" },
      { adjustment: "Rear Toe Out", direction: "decrease", magnitude: "Small", priority: 4, desc: "Less rotation" },
      { adjustment: "RF Rebound", direction: "increase", magnitude: "1-2 clicks", priority: 5, desc: "Match chart pairing" },
      { adjustment: "LR Bump", direction: "decrease", magnitude: "1-2 clicks", priority: 5, desc: "Match chart pairing" },
    ],
    reminders: ["Re-check tire temperatures", "Re-check camber settings"],
  },
} as const;

// Tire temperature-based recommendations
export const TIRE_TEMP_LOGIC = {
  innerEdgeHot: {
    symptom: "Inner edge running too hot",
    cause: "Excessive camber or too much roll",
    recommendations: [
      { adjustment: "Camber", direction: "decrease", magnitude: "0.2-0.3°", priority: 1, desc: "Reduce negative camber" },
      { adjustment: "ARB", direction: "increase", magnitude: "1-2 clicks", priority: 2, desc: "Reduce body roll" },
      { adjustment: "Tire Pressure", direction: "increase", magnitude: "1-2 notches", priority: 3, desc: "Shift contact patch outward" },
    ]
  },
  outerEdgeHot: {
    symptom: "Outer edge running too hot",
    cause: "Insufficient camber or excessive roll",
    recommendations: [
      { adjustment: "Camber", direction: "increase", magnitude: "0.2-0.3°", priority: 1, desc: "Add negative camber" },
      { adjustment: "ARB", direction: "decrease", magnitude: "1-2 clicks", priority: 2, desc: "Allow more body roll" },
      { adjustment: "Tire Pressure", direction: "decrease", magnitude: "1-2 notches", priority: 3, desc: "Shift contact patch inward" },
    ]
  },
  centerHot: {
    symptom: "Center running hotter than edges",
    cause: "Overinflated tire",
    recommendations: [
      { adjustment: "Tire Pressure", direction: "decrease", magnitude: "2-3 notches", priority: 1, desc: "Lower pressure for even contact patch" },
    ]
  },
  edgesCold: {
    symptom: "Edges colder than center",
    cause: "Underinflated tire",
    recommendations: [
      { adjustment: "Tire Pressure", direction: "increase", magnitude: "2-3 notches", priority: 1, desc: "Raise pressure for edge contact" },
    ]
  }
};

// Differential tuning logic
export const DIFF_LOGIC = {
  understeerOnPower: {
    symptom: "Understeer when applying throttle",
    recommendations: [
      { adjustment: "Diff Preload", direction: "decrease", magnitude: "2-3 clicks", priority: 1, desc: "Allow more inside wheel slip (rotation)" },
      { adjustment: "Diff Power Lock", direction: "decrease", magnitude: "5-10%", priority: 2, desc: "Reduce on-throttle locking" },
    ]
  },
  oversteerOnPower: {
    symptom: "Oversteer when applying throttle",
    recommendations: [
      { adjustment: "Diff Preload", direction: "increase", magnitude: "2-3 clicks", priority: 1, desc: "Lock diff earlier for stability" },
      { adjustment: "Diff Power Lock", direction: "increase", magnitude: "5-10%", priority: 2, desc: "Increase on-throttle locking" },
    ]
  },
  unstableOnCoast: {
    symptom: "Car unstable when lifting throttle",
    recommendations: [
      { adjustment: "Diff Coast Lock", direction: "increase", magnitude: "5-10%", priority: 1, desc: "Add stability on deceleration" },
    ]
  }
};

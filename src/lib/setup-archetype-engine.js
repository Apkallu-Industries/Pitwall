/**
 * Setup Archetype Engine (Phase 7.4)
 * Defines and translates high-level setup philosophies into specific parameter adjustments.
 * This allows the Cathedral to think in "Handling Styles" rather than just numbers.
 */

export const SETUP_ARCHETYPES = {
  AGGRESSIVE_ROTATION: {
    name: "Aggressive Rotation",
    description: "Optimized for turn-in and mid-corner pivot. Loosens the rear to help the car rotate.",
    traits: ["Oversteer-biased", "Pointy", "Experimental"],
    primaryFocus: ["ARBs", "Brake Bias", "Differential"]
  },
  ENDURANCE_STABILITY: {
    name: "Endurance Stability",
    description: "Prioritizes tire life and predictable handling over long stints. Safer, more planted rear.",
    traits: ["Understeer-safe", "Planted", "Consistent"],
    primaryFocus: ["Springs", "Dampers", "Toe"]
  },
  QUALI_TRIM: {
    name: "Quali Trim",
    description: "Maximum peak performance. Minimal drag and fuel. High precision, low margin for error.",
    traits: ["Peak Grip", "Low Drag", "Demanding"],
    primaryFocus: ["Ride Height", "Aero", "Camber"]
  },
  WET_MASTERY: {
    name: "Wet Mastery",
    description: "Compliance is key. Compliant suspension, high downforce, and progressive electronics.",
    traits: ["Soft", "High Downforce", "Progressive"],
    primaryFocus: ["Spring Rates", "Ride Height", "TC/ABS"]
  },
  CURB_RECEPTIVE: {
    name: "Curb Receptive",
    description: "Optimized for tracks with aggressive curbs. Dampers and ride height tuned for compliance.",
    traits: ["Compliant", "Absorbent", "Stable"],
    primaryFocus: ["Bump Stops", "Fast Dampers", "Ride Height"]
  },
  STRAIGHT_LINE_EFFICIENCY: {
    name: "Straight-Line Efficiency",
    description: "Optimized for top speed and low drag. Ideal for tracks with long straights or slipstream battles.",
    traits: ["Low Drag", "High Top Speed", "Exit Focused"],
    primaryFocus: ["Rear Wing", "Ride Height", "Gearing"]
  }
};

export class SetupArchetypeEngine {
  /**
   * Identifies the current archetype of a setup
   * @param {Object} setup - Cathedral-V1 setup object
   * @returns {Object} - Detected archetype and confidence
   */
  static identifyArchetype(setup) {
    const config = setup.configurations?.[0] || setup;
    let scores = {};
    
    // Initialize scores
    Object.keys(SETUP_ARCHETYPES).forEach(k => scores[k] = 0);

    // 1. Analyze ARB Balance for Rotation vs Stability
    if (config.suspension?.arbs) {
      const front = parseFloat(config.suspension.arbs.front || 0);
      const rear = parseFloat(config.suspension.arbs.rear || 0);
      
      if (rear > front) {
        scores.AGGRESSIVE_ROTATION += 2;
      } else if (front > rear * 1.5) {
        scores.ENDURANCE_STABILITY += 2;
      }
    }

    // 2. Analyze Aero Balance
    if (config.aero) {
      const fWing = parseFloat(config.aero.frontWing || 0);
      const rWing = parseFloat(config.aero.rearWing || 0);
      
      if (fWing > rWing * 1.2) {
        scores.AGGRESSIVE_ROTATION += 1;
      } else if (rWing > fWing * 1.3) {
        scores.ENDURANCE_STABILITY += 1;
        scores.QUALI_TRIM += 0.5;
      }
      
      // Low overall aero = Straight-Line Efficiency
      if (fWing < 5 && rWing < 5) {
        scores.STRAIGHT_LINE_EFFICIENCY += 2;
      } else if (rWing < 4) {
        scores.STRAIGHT_LINE_EFFICIENCY += 1;
      }
    }

    // 3. Analyze Electronics
    if (config.electronics) {
      const bb = parseFloat(config.electronics.brakeBias || 50);
      if (bb < 52) scores.AGGRESSIVE_ROTATION += 1; // More rear bias = more rotation on entry
      if (bb > 56) scores.ENDURANCE_STABILITY += 1; // More front bias = stable entry
    }

    // 4. Analyze Ride Height/Dampers for Curb/Wet
    if (config.suspension?.rideHeight) {
      const rh = parseFloat(config.suspension.rideHeight.front || 0);
      if (rh > 65) {
        scores.WET_MASTERY += 1;
        scores.CURB_RECEPTIVE += 1;
      }
    }

    // Determine leading archetype
    let bestMatch = "UNKNOWN";
    let maxScore = 0;
    
    Object.entries(scores).forEach(([key, score]) => {
      if (score > maxScore) {
        maxScore = score;
        bestMatch = key;
      }
    });

    return {
      archetype: SETUP_ARCHETYPES[bestMatch] || { name: "Balanced", description: "Neutral setup philosophy" },
      confidence: Math.min(1, maxScore / 5),
      scores
    };
  }

  /**
   * Generates deltas to shift a setup towards a specific archetype
   * @param {Object} currentSetup - Cathedral-V1 setup
   * @param {String} targetArchetypeKey - Key from SETUP_ARCHETYPES
   * @returns {Array} - List of recommended deltas
   */
  static getTransformationDeltas(currentSetup, targetArchetypeKey) {
    const archetype = SETUP_ARCHETYPES[targetArchetypeKey];
    if (!archetype) return [];

    const deltas = [];
    const config = currentSetup.configurations?.[0] || currentSetup;

    switch (targetArchetypeKey) {
      case "AGGRESSIVE_ROTATION":
        deltas.push({ parameter: "rear_arb", action: "increase", reason: "Encourage rear pivot mid-corner" });
        deltas.push({ parameter: "brake_bias", action: "decrease", reason: "Move bias rearward to assist entry rotation" });
        deltas.push({ parameter: "front_wing", action: "increase", reason: "Add front-end bite" });
        break;

      case "ENDURANCE_STABILITY":
        deltas.push({ parameter: "front_arb", action: "increase", reason: "Stabilize front platform" });
        deltas.push({ parameter: "rear_arb", action: "decrease", reason: "Prevent rear-end sliding" });
        deltas.push({ parameter: "rear_toe", action: "increase", reason: "Improve straight-line and exit stability" });
        break;

      case "QUALI_TRIM":
        deltas.push({ parameter: "rear_wing", action: "decrease", reason: "Reduce drag for straight-line speed" });
        deltas.push({ parameter: "fuel_load", action: "minimize", reason: "Maximum weight reduction" });
        deltas.push({ parameter: "camber", action: "maximize", reason: "Maximize peak cornering grip" });
        break;

      case "WET_MASTERY":
        deltas.push({ parameter: "spring_rates", action: "decrease", reason: "Increase compliance for low-grip surfaces" });
        deltas.push({ parameter: "ride_height", action: "increase", reason: "Avoid hydroplaning on puddles" });
        deltas.push({ parameter: "tc_level", action: "increase", reason: "Safer power delivery" });
        break;

      case "CURB_RECEPTIVE":
        deltas.push({ parameter: "bump_stops", action: "soften", reason: "Allow more travel over sudden impacts" });
        deltas.push({ parameter: "fast_bump", action: "decrease", reason: "Improve high-speed damper compliance" });
        deltas.push({ parameter: "ride_height", action: "increase", reason: "Additional clearance for curb strikes" });
        break;

      case "STRAIGHT_LINE_EFFICIENCY":
        deltas.push({ parameter: "rear_wing", action: "minimize", reason: "Reduce aero drag for higher top speed" });
        deltas.push({ parameter: "front_wing", action: "decrease", reason: "Balance aero and reduce overall resistance" });
        deltas.push({ parameter: "ride_height", action: "decrease", reason: "Lower frontal area for better Cd" });
        break;
    }

    return deltas;
  }
}

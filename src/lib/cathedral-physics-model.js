/**
 * Cathedral Physics Model (Phase 7.5)
 * A sim-agnostic handling model that predicts car behavior based on vehicle dynamics.
 */

export class CathedralPhysicsModel {
  /**
   * Evaluates a setup against a specific track profile
   * @param {Object} setup - Cathedral-V1 setup
   * @param {Object} trackProfile - Metadata about the track (bumps, speed, corner types)
   * @returns {Object} - Predicted Handling Profile
   */
  static evaluate(setup, trackProfile) {
    const config = setup.configurations?.[0] || setup;
    
    // 1. Calculate Core Physics Factors (0.0 to 1.0)
    const factors = {
      aeroBalance: this._calculateAeroBalance(config),
      mechanicalGrip: this._calculateMechanicalGrip(config),
      compliance: this._calculateCompliance(config),
      yawStability: this._calculateYawStability(config),
      heatGeneration: this._calculateHeatGeneration(config, trackProfile)
    };

    // 2. Cross-reference with Track Demands
    const performance = this._analyzePerformance(factors, trackProfile);

    // 3. Generate Handling Predictions
    const predictions = this._generatePredictions(factors, performance, trackProfile);

    return {
      factors,
      performance,
      predictions,
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Calculates Aero Balance (Aerodynamic center of pressure vs physical weight)
   */
  static _calculateAeroBalance(config) {
    if (!config.aero) return 0.5;
    const fw = parseFloat(config.aero.frontWing || 0);
    const rw = parseFloat(config.aero.rearWing || 0);
    const total = fw + rw;
    if (total === 0) return 0.5;
    
    // Normalized aero balance (0 = rear heavy, 1 = front heavy)
    return fw / total;
  }

  /**
   * Calculates Mechanical Grip potential
   */
  static _calculateMechanicalGrip(config) {
    if (!config.suspension) return 0.5;
    const camber = Math.abs(parseFloat(config.suspension.alignment?.camberFront || 0));
    const springRate = parseFloat(config.suspension.springs?.front || 100);
    
    // Higher camber and optimized springs (within range) increase grip
    // Extremely stiff springs decrease mechanical grip on uneven surfaces
    const normalizedCamber = Math.min(1, camber / 4);
    const normalizedSprings = Math.max(0, 1 - (springRate / 300));
    
    return (normalizedCamber * 0.4) + (normalizedSprings * 0.6);
  }

  /**
   * Calculates Suspension Compliance (Bump absorption)
   */
  static _calculateCompliance(config) {
    if (!config.suspension) return 0.5;
    const bumpDamping = parseFloat(config.suspension.dampers?.bumpFront || 5);
    const rideHeight = parseFloat(config.suspension.rideHeight?.front || 50);
    
    // Compliance = High Ride Height + Soft Bump Damping
    const rhScore = Math.min(1, rideHeight / 100);
    const dampScore = Math.max(0, 1 - (bumpDamping / 20));
    
    return (rhScore * 0.5) + (dampScore * 0.5);
  }

  /**
   * Calculates Yaw Stability (Resistance to spinning)
   */
  static _calculateYawStability(config) {
    const fArb = parseFloat(config.suspension?.arbs?.front || 1);
    const rArb = parseFloat(config.suspension?.arbs?.rear || 1);
    const diffMap = parseFloat(config.electronics?.differentialMap || 1);
    
    // Shifted ARB balance to front increases stability
    const arbStability = fArb / (fArb + rArb || 1);
    // Locked differential increases stability under acceleration
    const diffStability = Math.min(1, diffMap / 10);
    
    return (arbStability * 0.7) + (diffStability * 0.3);
  }

  /**
   * Calculates Heat Generation probability
   */
  static _calculateHeatGeneration(config, trackProfile) {
    const brakeBias = parseFloat(config.electronics?.brakeBias || 50);
    const trackTemp = trackProfile?.ambientTemp || 25;
    
    // Higher brake bias generates more heat in front tires
    // High ambient temp scales everything
    return (brakeBias / 100) * (trackTemp / 50);
  }

  /**
   * Analyzes how factors perform at a specific track
   */
  static _analyzePerformance(factors, track) {
    const findings = [];
    
    // Check Compliance vs Track Bumps
    if (track.bumpiness > 0.7 && factors.compliance < 0.4) {
      findings.push({ severity: "warning", area: "Suspension", message: "Suspension is too stiff for the bumps on this circuit. Risk of loss of contact." });
    }

    // Check Aero vs Speed
    if (track.avgSpeed > 200 && factors.aeroBalance > 0.6) {
      findings.push({ severity: "critical", area: "Aero", message: "Extreme front aero bias at high speed. Rear may be unstable in fast sweepers." });
    }

    // Check Yaw Stability for Technical sections
    if (track.technicality > 0.8 && factors.yawStability > 0.7) {
      findings.push({ severity: "info", area: "Handling", message: "High yaw stability will make the car sluggish in the hairpins." });
    }

    return findings;
  }

  /**
   * Generates natural language handling predictions
   */
  static _generatePredictions(factors, findings, track) {
    let summary = "The setup provides a ";
    
    if (factors.yawStability > 0.6) summary += "stable platform ";
    else summary += "responsive but sensitive platform ";

    if (factors.aeroBalance > 0.55) summary += "with a hungry front end.";
    else if (factors.aeroBalance < 0.45) summary += "prioritizing rear stability at speed.";
    else summary += "with neutral aero balance.";

    return {
      summary,
      primaryRisk: findings.find(f => f.severity === "critical")?.message || "No critical handling risks identified.",
      suitability: factors.mechanicalGrip > 0.6 ? "High (Mechanical Grip focus matches track profile)" : "Moderate"
    };
  }
}

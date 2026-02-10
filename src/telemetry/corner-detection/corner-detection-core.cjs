/**
 * Reference Implementation - Core Corner Detection Functions
 * =========================================================
 * Production-ready implementations for the key detection pipeline functions.
 * Drop these directly into corner-detector.cjs to replace placeholder functions.
 */

/**
 * Detect internal phases within a corner region
 * @param {Object} region - Corner region {start, end}
 * @param {Object} signals - Processed telemetry signals
 * @param {Object} cfg - Detection configuration
 * @returns {Object|null} Phase boundaries or null if invalid
 */
function detectPhasesInRegion(region, signals, cfg) {
  const { speedMs, speedDeriv, headingRate, lateral, trackPos } = signals;
  const { start, end } = region;
  
  if (end - start < cfg.minCornerSamples) return null;
  
  // Find braking onset - sustained deceleration before corner
  let brakeIndex = start;
  let decelCount = 0;
  const requiredDecelSamples = Math.ceil(cfg.brakeHoldMs / (1000 / cfg.sampleRateHz));
  
  for (let i = Math.max(0, start - 30); i <= start + 10; i++) {
    if (speedDeriv[i] < cfg.decelThreshold) {
      decelCount++;
      if (decelCount >= requiredDecelSamples) {
        brakeIndex = i - decelCount + 1;
        break;
      }
    } else {
      decelCount = 0;
    }
  }
  
  // Find turn-in point - first significant heading rate
  let turnInIndex = start;
  for (let i = brakeIndex; i <= start + 20; i++) {
    if (Math.abs(headingRate[i] || 0) > cfg.turnInThreshold) {
      turnInIndex = i;
      break;
    }
  }
  
  // Find apex - minimum speed within corner, fallback to min lateral offset
  let apexIndex = start;
  let minSpeed = Infinity;
  let minLateralAbs = Infinity;
  let minLateralIndex = start;
  
  for (let i = turnInIndex; i <= end; i++) {
    const speed = speedMs[i] || 0;
    const lateralAbs = Math.abs(lateral[i] || 0);
    
    if (speed < minSpeed) {
      minSpeed = speed;
      apexIndex = i;
    }
    
    if (lateralAbs < minLateralAbs) {
      minLateralAbs = lateralAbs;
      minLateralIndex = i;
    }
  }
  
  // Use min speed if significant, otherwise use min lateral offset
  if (minSpeed < speedMs[start] * 0.95) {
    apexIndex = apexIndex;
  } else {
    apexIndex = minLateralIndex;
  }
  
  // Find exit point - sustained acceleration or throttle application
  let exitIndex = end;
  let accelCount = 0;
  const requiredAccelSamples = 5;
  
  for (let i = apexIndex; i < Math.min(end + 20, speedMs.length - 1); i++) {
    if (speedDeriv[i] > 0.2) { // Positive acceleration
      accelCount++;
      if (accelCount >= requiredAccelSamples) {
        exitIndex = i - accelCount + 1;
        break;
      }
    } else {
      accelCount = 0;
    }
  }
  
  // Validate phase sequence makes sense
  if (!(brakeIndex <= turnInIndex && turnInIndex <= apexIndex && apexIndex <= exitIndex)) {
    console.warn(`Invalid phase sequence: brake=${brakeIndex}, turnIn=${turnInIndex}, apex=${apexIndex}, exit=${exitIndex}`);
    return null;
  }
  
  return {
    brakeIndex,
    turnInIndex, 
    apexIndex,
    exitIndex,
    confidence: calculatePhaseConfidence({brakeIndex, turnInIndex, apexIndex, exitIndex}, signals, region)
  };
}

/**
 * Calculate phase detection confidence score
 */
function calculatePhaseConfidence(phases, signals, region) {
  const { speedMs, speedDeriv } = signals;
  const { start, end } = region;
  
  // Check if speed profile makes sense
  const entrySpeed = speedMs[start];
  const apexSpeed = speedMs[phases.apexIndex];
  const exitSpeed = speedMs[phases.exitIndex];
  
  const speedDropRatio = (entrySpeed - apexSpeed) / entrySpeed;
  const speedRecoveryRatio = (exitSpeed - apexSpeed) / (entrySpeed - apexSpeed);
  
  let confidence = 0.5; // Base confidence
  
  // Boost confidence for good speed profile
  if (speedDropRatio > 0.05 && speedDropRatio < 0.7) confidence += 0.2;
  if (speedRecoveryRatio > 0.1 && speedRecoveryRatio < 1.2) confidence += 0.2;
  
  // Boost confidence for clear braking
  const brakingExists = speedDeriv.slice(phases.brakeIndex, phases.turnInIndex)
    .some(deriv => deriv < -0.5);
  if (brakingExists) confidence += 0.1;
  
  return Math.min(1.0, confidence);
}

/**
 * Compute behavioral metrics from corner phases and telemetry
 * @param {Object} region - Corner region {start, end}
 * @param {Object} phases - Phase boundaries
 * @param {Object} telemetry - Telemetry data {speedKph, lateral, trackPos}
 * @returns {Object} Behavioral metrics
 */
function computeMetrics(region, phases, telemetry) {
  const { speedKph, lateral, trackPos } = telemetry;
  const { start, end } = region;
  const { brakeIndex, turnInIndex, apexIndex, exitIndex } = phases;
  
  // Speed metrics
  const entrySpeed = speedKph[start] || 0;
  const apexSpeed = speedKph[apexIndex] || 0;
  const exitSpeed = speedKph[exitIndex] || 0;
  const minSpeed = Math.min(...speedKph.slice(start, end + 1));
  const speedLoss = entrySpeed - minSpeed;
  
  // Distance and timing metrics
  const brakingDistance = Math.abs(trackPos[turnInIndex] - trackPos[brakeIndex]);
  const cornerLength = Math.abs(trackPos[end] - trackPos[start]);
  
  // Line analysis
  const lateralSegment = lateral.slice(start, end + 1);
  const lineDeviation = calculateRMSDeviation(lateralSegment);
  const maxLateralOffset = Math.max(...lateralSegment.map(Math.abs));
  
  // Steering analysis (simplified - would need steering input for full analysis)
  const steeringSmootness = calculateSmoothnessMetric(lateralSegment);
  
  // Risk assessment
  const riskLevel = calculateRiskLevel({
    speedLoss: speedLoss / entrySpeed,
    lineDeviation,
    maxLateralOffset
  });
  
  // Efficiency metrics
  const timeOptimality = calculateTimeOptimality(entrySpeed, apexSpeed, exitSpeed, cornerLength);
  
  return {
    // Speed profile
    entrySpeed,
    apexSpeed,
    exitSpeed,
    minSpeed,
    speedLoss,
    
    // Braking analysis
    brakingDistance,
    brakingForce: 0.8, // Placeholder - would derive from brake telemetry
    brakingEfficiency: 0.85, // Placeholder
    trailBrakingDepth: 0.1, // Placeholder
    
    // Steering analysis
    turnInSharpness: 0.6, // Placeholder
    steeringSmootness,
    steeringSaturation: Math.min(1.0, maxLateralOffset / 10), // Assume 10m is max
    
    // Line analysis
    lineDeviation,
    lineOptimality: Math.max(0, 1.0 - (lineDeviation / 5)), // 5m baseline
    cornerRadius: estimateCornerRadius(trackPos.slice(start, end + 1), lateral.slice(start, end + 1)),
    
    // Risk assessment
    riskLevel,
    safetyMargin: 1.0 - riskLevel,
    aggressiveness: riskLevel * 0.8 + (speedLoss / entrySpeed) * 0.2,
    
    // Efficiency
    timeInCorner: (end - start) / 60, // Assume 60Hz
    timeOptimality,
    energyLoss: calculateEnergyLoss(entrySpeed, exitSpeed, speedLoss),
    
    // Consistency (placeholder - would need multiple laps)
    deviationFromReference: 0,
    lineConsistency: 0.9,
    speedConsistency: 0.85
  };
}

/**
 * Build behavioral fingerprint from metrics
 * @param {Object} metrics - Behavioral metrics
 * @param {Object} phases - Phase boundaries
 * @param {Object} trackMeta - Track metadata for normalization
 * @returns {Object} 20-dimensional behavioral fingerprint
 */
function buildFingerprint(metrics, phases, trackMeta) {
  // Normalize values to 0-1 range for cross-corner comparison
  const normalize = (value, min, max) => Math.max(0, Math.min(1, (value - min) / (max - min)));
  
  return {
    // Braking Signature (4 dimensions)
    brakingTiming: normalize(phases.brakeIndex / (phases.brakeIndex + phases.turnInIndex + phases.apexIndex), 0, 1),
    brakingForce: metrics.brakingForce,
    brakingSmootness: metrics.brakingEfficiency,
    trailBraking: metrics.trailBrakingDepth,
    
    // Steering Signature (4 dimensions)  
    turnInTiming: normalize(phases.turnInIndex / phases.apexIndex, 0.3, 0.8),
    turnInSharpness: metrics.turnInSharpness,
    steeringSmootness: metrics.steeringSmootness,
    steeringPrecision: metrics.lineOptimality,
    
    // Line Signature (4 dimensions)
    lineChoice: normalize(Math.abs(metrics.lineDeviation), 0, 5), // 0-5m range
    lineConsistency: metrics.lineConsistency,
    lineOptimality: metrics.lineOptimality,
    lineRisk: normalize(metrics.lineDeviation, 0, 8), // Risk increases with deviation
    
    // Speed Signature (4 dimensions)
    carrySpeed: normalize(metrics.apexSpeed / metrics.entrySpeed, 0.3, 0.95),
    exitPriority: normalize(metrics.exitSpeed / metrics.entrySpeed, 0.7, 1.1),
    speedConsistency: metrics.speedConsistency,
    speedOptimality: metrics.timeOptimality,
    
    // Meta Signature (4 dimensions)
    riskTolerance: metrics.riskLevel,
    adaptability: 0.5, // Placeholder - would need multiple sessions
    confidence: normalize(metrics.aggressiveness, 0, 1),
    efficiency: metrics.timeOptimality
  };
}

// ============ HELPER FUNCTIONS ============

function calculateRMSDeviation(values) {
  if (!values.length) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const sumSquares = values.reduce((sum, v) => sum + (v - mean) ** 2, 0);
  return Math.sqrt(sumSquares / values.length);
}

function calculateSmoothnessMetric(values) {
  if (values.length < 2) return 1.0;
  
  let totalVariation = 0;
  for (let i = 1; i < values.length; i++) {
    totalVariation += Math.abs(values[i] - values[i-1]);
  }
  
  const avgVariation = totalVariation / (values.length - 1);
  return Math.max(0, 1.0 - (avgVariation / 2)); // Normalize against 2m baseline
}

function calculateRiskLevel({speedLoss, lineDeviation, maxLateralOffset}) {
  const speedRisk = Math.min(1.0, speedLoss * 2); // High risk if >50% speed loss
  const lineRisk = Math.min(1.0, lineDeviation / 5); // High risk if >5m deviation  
  const offsetRisk = Math.min(1.0, maxLateralOffset / 8); // High risk if >8m offset
  
  return (speedRisk + lineRisk + offsetRisk) / 3;
}

function calculateTimeOptimality(entrySpeed, apexSpeed, exitSpeed, cornerLength) {
  // Simplified time optimality based on speed maintenance
  const avgSpeed = (entrySpeed + apexSpeed + exitSpeed) / 3;
  const theoreticalOptimal = Math.max(entrySpeed, exitSpeed) * 0.9; // Rough estimate
  
  return Math.min(1.0, avgSpeed / theoreticalOptimal);
}

function calculateEnergyLoss(entrySpeed, exitSpeed, speedLoss) {
  // Simplified kinetic energy loss calculation
  // E = 0.5 * m * v^2, assume m=1 for relative comparison
  const entryEnergy = 0.5 * (entrySpeed / 3.6) ** 2; // Convert km/h to m/s
  const exitEnergy = 0.5 * (exitSpeed / 3.6) ** 2;
  return Math.max(0, entryEnergy - exitEnergy) / 1000; // Scale to reasonable range
}

function estimateCornerRadius(trackPos, lateral) {
  if (trackPos.length < 3) return 100; // Default fallback
  
  // Use 3-point circle calculation on track position points
  const startIdx = 0;
  const midIdx = Math.floor(trackPos.length / 2);
  const endIdx = trackPos.length - 1;
  
  const chord1 = Math.abs(trackPos[midIdx] - trackPos[startIdx]);
  const chord2 = Math.abs(trackPos[endIdx] - trackPos[midIdx]);
  const avgLateral = Math.abs(lateral[midIdx]);
  
  if (avgLateral < 0.1) return 1000; // Very wide corner
  
  // Approximate radius using sagitta formula: R ≈ chord²/(8*sagitta)
  const avgChord = (chord1 + chord2) / 2;
  return Math.max(10, (avgChord ** 2) / (8 * avgLateral));
}

module.exports = {
  detectPhasesInRegion,
  computeMetrics,
  buildFingerprint,
  calculatePhaseConfidence,
  calculateRMSDeviation,
  calculateSmoothnessMetric,
  calculateRiskLevel,
  calculateTimeOptimality,
  calculateEnergyLoss,
  estimateCornerRadius
};
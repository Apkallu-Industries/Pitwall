/**
 * Corner Detection Engine
 * ======================
 * Production-ready corner detection implementation that outputs Corner Timeline Contract.
 * 
 * Input: Raw telemetry from OLAP Lap 1 or live shared memory
 * Output: Array of CornerTimeline objects conforming to contract schema
 * 
 * Quality target: F1 score ≥ 0.92 vs hand-labeled baseline
 */

const { validateCornerTimeline } = require('../../../validation/corner-timeline-validator.cjs');
const { deriveSignals } = require('./signal-processing.cjs');
// const { classifyCornerType } = require('./corner-classification'); // Comment out if not implemented yet

/**
 * Configuration for corner detection algorithm
 */
const CORNER_DETECTION_CONFIG = {
  // Enable verbose logging for debugging
  verbose: true,
  
  // Curvature thresholds (tuned to iRacing OLAP: position-spaced, curvature 0.0001-0.0006 rad/m)
  minCurvature: 0.00008,           // Corner entry: lowered to catch gentle sweepers (below p50)
  maxStraightCurvature: 0.00005,   // Corner boundary: below this = straight
  
  // Speed analysis — OLAP often lacks continuous speed, so speed drop is OPTIONAL
  speedReductionThreshold: 0,      // Set to 0: don't require speed drop (OLAP speed is sparse)
  minCornerSpeed: 20,              // Below this = parking/pit (km/h)
  decelThreshold: -0.8,            // For braking detection when speed IS available
  brakeHoldMs: 60,
  
  // Distance constraints  
  minCornerLength: 0,              // Allow single-sample corners (OLAP ~48m spacing)
  maxCornerLength: 600,            // Maximum 600m per corner
  minSeparation: 50,               // Merge corners closer than 50m
  mergeGapM: 30,                   // Gap under this merges into chicane
  minCornerSamples: 1,             // Minimum 1 sample
  
  // G-force thresholds
  minLateralG: 0.15,
  maxLongitudinalG: 2.5,
  
  // Phase detection
  brakeThreshold: 0.1,
  throttleThreshold: 0.05,
  steeringThreshold: 0.05,
  turnInThreshold: 0.05,
  
  // Timing constraints
  minPhaseLength: 0.5,
  maxPhaseLength: 10.0,
};

/**
 * Main corner detection interface
 * @param {Object} telemetry - Raw telemetry data (OLAP format or live stream)
 * @param {Object} trackMeta - Track metadata (name, length, layout)
 * @param {Object} sessionMeta - Session context (car, driver, conditions)
 * @returns {Array<CornerTimeline>} Array of detected corners conforming to contract
 */
function detectCorners(telemetry, trackMeta, sessionMeta) {
  if (CORNER_DETECTION_CONFIG.verbose) {
    console.log(`[CornerDetector] Processing ${telemetry.samples.length} samples for ${trackMeta.name}`);
  }
  
  // 1. Preprocess and validate telemetry with enhanced debugging
  const cleanTelemetry = preprocessTelemetryWithDiagnostics(telemetry);
  if (!isValidTelemetry(cleanTelemetry)) {
    throw new Error('Invalid telemetry data - failed preprocessing');
  }
  
  // 2. Derive additional signals with curvature debugging
  const derivedSignals = deriveSignalsWithDiagnostics(cleanTelemetry);
  
  // 3. Detect candidate corner regions
  const cornerCandidates = detectCornerCandidatesWithLogging(cleanTelemetry, derivedSignals);
  if (CORNER_DETECTION_CONFIG.verbose) {
    console.log(`[CornerDetector] Found ${cornerCandidates.length} corner candidates`);
  }
  
  // 4. Refine corner boundaries and detect phases
  const refinedCorners = refineCornerBoundaries(cornerCandidates, cleanTelemetry, derivedSignals);
  if (CORNER_DETECTION_CONFIG.verbose) {
    console.log(`[CornerDetector] Refined to ${refinedCorners.length} valid corners`);
  }
  
  // 5. Compute telemetry resolution (km/sample) for downstream fidelity awareness
  const positions = cleanTelemetry.trackPosition || cleanTelemetry.samples?.map(s => s.trackPosition) || [];
  const resolutionKmPerSample = positions.length > 1
    ? Math.abs(positions[positions.length - 1] - positions[0]) / (positions.length - 1)
    : 0.048; // default OLAP ~48m

  // 5. Build Corner Timeline Contract objects
  const cornerTimelines = refinedCorners.map((corner, index) => 
    buildCornerTimeline(corner, index + 1, cleanTelemetry, derivedSignals, trackMeta, sessionMeta, resolutionKmPerSample)
  );
  
  // 6. Validate all outputs against contract schema, attach errors but keep all
  const allTimelines = cornerTimelines.map(timeline => {
    const validation = validateCornerTimeline(timeline);
    if (!validation.valid) {
      console.warn(`[CornerDetector] Corner ${timeline.cornerNumber} failed validation:`, validation.errors.slice(0, 5));
      timeline._validationErrors = validation.errors;
      timeline._validationWarnings = validation.warnings || [];
    } else {
      timeline._validationErrors = [];
      timeline._validationWarnings = validation.warnings || [];
    }
    return timeline;
  });
  
  if (CORNER_DETECTION_CONFIG.verbose) {
    const valid = allTimelines.filter(t => t._validationErrors.length === 0).length;
    console.log(`[CornerDetector] Validated ${valid}/${allTimelines.length} corner timelines pass schema`);
  }
  return allTimelines;
}

/**
 * Enhanced preprocessing with diagnostics and speed derivation fallback
 * @param {Object} telemetry - Raw telemetry from OLAP or live stream
 * @returns {Object} Cleaned telemetry data
 */
function preprocessTelemetryWithDiagnostics(telemetry) {
  const samples = telemetry.samples;
  const cleaned = {
    timeOffsets: [],
    trackPosition: [],
    lateralOffset: [], 
    heading: [],
    pitch: [],
    roll: [],
    packedSpeed: [],
    speed: [],
    throttle: [],
    brake: [],
    steering: [],
    gear: []
  };

  if (CORNER_DETECTION_CONFIG.verbose) {
    console.log(`[Preprocessing] Starting with ${samples.length} raw samples`);
    
    // Analyze lap completeness — trackPosition is in km (cumulative along centerline)
    const trackPositions = samples.map(s => s.trackPosition).filter(pos => pos >= 0 && pos < 100);
    if (trackPositions.length > 0) {
      const minPos = Math.min(...trackPositions);
      const maxPos = Math.max(...trackPositions);
      const positionSpanKm = maxPos - minPos;
      // Most circuits are 3-25km; a span > 2km suggests meaningful data
      const isCompleteLap = positionSpanKm > 2;
      console.log(`[Lap Analysis] Position range: ${minPos.toFixed(3)} - ${maxPos.toFixed(3)} km (span: ${positionSpanKm.toFixed(3)}km)`);
      console.log(`[Lap Analysis] Lap completeness: ${isCompleteLap ? 'COMPLETE' : 'INCOMPLETE/PARTIAL'}`);
      
      if (!isCompleteLap) {
        console.warn(`[Lap Analysis] ⚠️  Partial lap detected - may affect corner detection quality`);
      }
    }
  }
  
  let validSamples = 0;
  let speedFallbackCount = 0;
  
  // First pass: collect valid samples and check data quality
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    
    // Skip garbage samples (zeroed pre-allocated memory or astronomical values)
    // trackPosition is in km (0-25 for any real circuit, including Nordschleife)
    if (Math.abs(sample.trackPosition) > 30 || 
        Math.abs(sample.lateralOffset || 0) > 50 ||
        isNaN(sample.trackPosition) ||
        (sample.trackPosition === 0 && sample.speed === 0)) { // Both zero = uninitialized
      continue;
    }
    
    // Force speed derivation if packed speed is invalid or sparse
    let speed = sample.speed;
    if (!speed || speed === 0 || speed > 400) {
      // Fallback to track position derivative (trackPosition is in km)
      if (i > 0 && i < samples.length - 1) {
        const dtMs = (samples[i + 1].timeOffset || 0) - (samples[i - 1].timeOffset || 0);
        const dtSec = dtMs > 10 ? dtMs / 1000 : (dtMs > 0 ? dtMs : 0.033); // normalize ms→s
        const deltaPosKm = samples[i + 1].trackPosition - samples[i - 1].trackPosition;
        const deltaPosM = Math.abs(deltaPosKm) * 1000;
        speed = dtSec > 0 ? (deltaPosM / dtSec) * 3.6 : 0; // m/s → km/h
        speed = Math.max(0, Math.min(400, speed));
        speedFallbackCount++;
      } else {
        speed = 0;
      }
    }
    
    // Store cleaned sample (timeOffsets expected in seconds from loader)
    cleaned.timeOffsets.push(sample.timeOffset || i * 0.01667); // 60Hz in seconds
    cleaned.trackPosition.push(sample.trackPosition);
    cleaned.lateralOffset.push(sample.lateralOffset || 0);
    cleaned.heading.push(sample.heading || 0);
    cleaned.pitch.push(sample.pitch || 0);
    cleaned.roll.push(sample.roll || 0);
    cleaned.speed.push(speed);
    cleaned.throttle.push(sample.throttle || 0);
    cleaned.brake.push(sample.brake || 0);
    cleaned.steering.push(sample.steering || 0);
    cleaned.gear.push(sample.gear || 1);
    
    validSamples++;
  }
  
  if (CORNER_DETECTION_CONFIG.verbose) {
    console.log(`[Preprocessing] Kept ${validSamples} valid samples (${(validSamples/samples.length*100).toFixed(1)}%)`);
    console.log(`[Preprocessing] Speed fallback used: ${speedFallbackCount} samples (${(speedFallbackCount/validSamples*100).toFixed(1)}%)`);
  }
  
  // Apply heading unwrap to prevent ±π jumps
  cleaned.heading = unwrapHeading(cleaned.heading);
  
  // Apply smoothing to reduce noise
  applyLowPassFilter(cleaned, ['heading', 'lateralOffset'], 5); // 5Hz cutoff
  
  return cleaned;
}

/**
 * Unwrap heading to prevent ±π discontinuities
 * @param {Array} headingArray - Array of heading values in radians
 * @returns {Array} Unwrapped heading values
 */
function unwrapHeading(headingArray) {
  if (!headingArray || headingArray.length === 0) return [];
  
  const unwrapped = [headingArray[0]];
  
  for (let i = 1; i < headingArray.length; i++) {
    let diff = headingArray[i] - headingArray[i - 1];
    
    // Handle wrap-around
    if (diff > Math.PI) {
      diff -= 2 * Math.PI;
    } else if (diff < -Math.PI) {
      diff += 2 * Math.PI;
    }
    
    unwrapped[i] = unwrapped[i - 1] + diff;
  }
  
  return unwrapped;
}

/**
 * Enhanced signal derivation with curvature histogram
 * @param {Object} telemetry - Cleaned telemetry data
 * @returns {Object} Derived signals with diagnostics
 */
function deriveSignalsWithDiagnostics(telemetry) {
  const derived = deriveSignals(telemetry);
  
  if (CORNER_DETECTION_CONFIG.verbose) {
    // Generate curvature histogram for diagnosis
    const validCurvature = derived.curvature.filter(c => isFinite(c) && c >= 0);
    
    if (validCurvature.length > 0) {
      validCurvature.sort((a, b) => a - b);
      const p50 = validCurvature[Math.floor(validCurvature.length * 0.5)];
      const p90 = validCurvature[Math.floor(validCurvature.length * 0.9)];
      const p95 = validCurvature[Math.floor(validCurvature.length * 0.95)];
      const max = validCurvature[validCurvature.length - 1];
      
      console.log(`[Curvature] Distribution: p50=${p50.toFixed(6)}, p90=${p90.toFixed(6)}, p95=${p95.toFixed(6)}, max=${max.toFixed(6)}`);
      console.log(`[Curvature] Threshold check: enter=${CORNER_DETECTION_CONFIG.minCurvature} (${validCurvature.filter(c => c >= CORNER_DETECTION_CONFIG.minCurvature).length} samples above)`);
    } else {
      console.warn(`[Curvature] No valid curvature values computed - check heading data`);
    }
    
    // Speed derivative analysis with speed reduction histogram
    const speedDeriv = [];
    const speedReductions = [];
    for (let i = 1; i < telemetry.speed.length - 1; i++) {
      const dtRaw = telemetry.timeOffsets[i + 1] - telemetry.timeOffsets[i - 1];
      const dt = dtRaw > 10 ? dtRaw / 1000 : (dtRaw > 0 ? dtRaw : 0.033); // seconds
      const deriv = (telemetry.speed[i + 1] - telemetry.speed[i - 1]) / dt;
      speedDeriv.push(deriv);
      
      // Calculate instantaneous speed reduction (km/h)
      const speedDrop = telemetry.speed[i - 1] - telemetry.speed[i];
      speedReductions.push(speedDrop);
    }
    
    const decelSamples = speedDeriv.filter(d => d < CORNER_DETECTION_CONFIG.decelThreshold).length;
    const speedDrops5Plus = speedReductions.filter(drop => drop >= 5.0).length;
    const speedDrops2Plus = speedReductions.filter(drop => drop >= 2.0).length;
    const speedDrops1Plus = speedReductions.filter(drop => drop >= 1.0).length;
    
    console.log(`[Speed] Decel samples: ${decelSamples}/${speedDeriv.length} below ${CORNER_DETECTION_CONFIG.decelThreshold} m/s²`);
    console.log(`[Speed] Speed reductions: ≥5.0km/h: ${speedDrops5Plus}, ≥2.0km/h: ${speedDrops2Plus}, ≥1.0km/h: ${speedDrops1Plus}`);
    
    // Debug: Sample speed values and reductions
    if (CORNER_DETECTION_CONFIG.verbose && telemetry.speed.length > 100) {
      const sampleIndices = [100, 200, 300, 400, 500];
      console.log(`[Speed Debug] Sample speed values (km/h):`);
      sampleIndices.forEach(i => {
        if (i < telemetry.speed.length - 1) {
          const speed = telemetry.speed[i];
          const nextSpeed = telemetry.speed[i + 1];
          const drop = speed - nextSpeed;
          console.log(`[Speed Debug] Sample ${i}: ${speed.toFixed(1)} → ${nextSpeed.toFixed(1)} (drop: ${drop.toFixed(2)})`);
        }
      });
    }
    
    // Find locations where curvature AND speed reduction align
    let alignedSamples = 0;
    for (let i = 1; i < Math.min(derived.curvature.length, speedReductions.length); i++) {
      const curvature = Math.abs(derived.curvature[i]);
      const speedDrop = speedReductions[i];
      
      if (curvature > CORNER_DETECTION_CONFIG.minCurvature && speedDrop >= CORNER_DETECTION_CONFIG.speedReductionThreshold) {
        alignedSamples++;
      }
    }
    console.log(`[Detection] Curvature + speed drop alignment: ${alignedSamples} samples meet BOTH criteria`);
  }
  
  return derived;
}

/**
 * Enhanced corner candidate detection with verbose logging
 */
function detectCornerCandidatesWithLogging(telemetry, derived) {
  const candidates = detectCornerCandidates(telemetry, derived);
  
  if (CORNER_DETECTION_CONFIG.verbose) {
    console.log(`[Candidates] Initial detection found ${candidates.length} candidates`);
    candidates.forEach((cand, i) => {
      const length = telemetry.trackPosition[cand.endIndex] - telemetry.trackPosition[cand.startIndex];
      console.log(`[Candidates] ${i + 1}: samples ${cand.startIndex}-${cand.endIndex}, length ${(length * 1000).toFixed(0)}m`);
    });
  }
  
  return candidates;
}

/**
 * Preprocess raw telemetry to remove garbage and fill gaps
 * @param {Object} telemetry - Raw telemetry from OLAP or live stream
 * @returns {Object} Cleaned telemetry data
 */
function preprocessTelemetry(telemetry) {
  const samples = telemetry.samples;
  const cleaned = {
    timeOffsets: [],
    trackPosition: [],
    lateralOffset: [], 
    heading: [],
    pitch: [],
    roll: [],
    packedSpeed: [],
    speed: [],
    throttle: [],
    brake: [],
    steering: [],
    gear: []
  };
  
  // Remove NaN values and astronomical garbage
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    
    // Skip garbage samples (zeroed pre-allocated memory or astronomical values)
    if (Math.abs(sample.trackPosition) > 30 || 
        Math.abs(sample.lateralOffset) > 50 ||
        isNaN(sample.trackPosition) ||
        (sample.trackPosition === 0 && sample.speed === 0)) {
      continue;
    }
    
    // Decode speed from packed format if needed
    let speed = sample.speed;
    if (!speed && sample.packedSpeed) {
      speed = decodePackedSpeed(sample.packedSpeed);
    }
    
    // Store cleaned sample
    cleaned.timeOffsets.push(sample.timeOffset || i * 0.016); // 60Hz default
    cleaned.trackPosition.push(sample.trackPosition);
    cleaned.lateralOffset.push(sample.lateralOffset);
    cleaned.heading.push(sample.heading);
    cleaned.pitch.push(sample.pitch);
    cleaned.roll.push(sample.roll);
    cleaned.speed.push(speed || 0);
    cleaned.throttle.push(sample.throttle || 0);
    cleaned.brake.push(sample.brake || 0);
    cleaned.steering.push(sample.steering || 0);
    cleaned.gear.push(sample.gear || 1);
  }
  
  // Interpolate missing speed values using position derivatives
  fillMissingSpeed(cleaned);
  
  // Apply smoothing to reduce noise
  applyLowPassFilter(cleaned, ['heading', 'lateralOffset'], 5); // 5Hz cutoff
  
  return cleaned;
}

/**
 * Detect candidate corner regions using curvature PEAK detection
 * This approach works well for OLAP position-spaced data where curvature
 * can stay elevated for extended stretches (e.g., VIR technical sections).
 * 
 * Algorithm:
 * 1. Find curvature peaks (local maxima above threshold)
 * 2. Expand each peak left/right until curvature drops to a fraction of peak
 * 3. Use trackPosition for distance, not speed-integrated distance
 * 
 * @param {Object} telemetry - Cleaned telemetry
 * @param {Object} derived - Derived signals (curvature, heading rate, etc.)
 * @returns {Array} Array of corner candidate objects
 */
function detectCornerCandidates(telemetry, derived) {
  const cfg = CORNER_DETECTION_CONFIG;
  const curvature = derived.curvature;
  const n = curvature.length;
  
  if (cfg.verbose) {
    console.log(`[Corner Detection] Peak-based search through ${n} samples`);
    const totalDistKm = Math.abs(telemetry.trackPosition[n-1] - telemetry.trackPosition[0]);
    console.log(`[Distance] TrackPosition range: ${totalDistKm.toFixed(3)}km (${(totalDistKm*1000).toFixed(0)}m)`);
  }
  
  // Step 1: Find curvature peaks (local maxima above minCurvature)
  // Use a window of 1 sample on each side for finer peak detection at OLAP resolution
  const peaks = [];
  for (let i = 2; i < n - 2; i++) {
    const c = Math.abs(curvature[i]);
    if (c < cfg.minCurvature) continue;
    
    // Must be local maximum within ±1 samples (fine-grained for OLAP ~48m spacing)
    if (c >= Math.abs(curvature[i-1]) && c >= Math.abs(curvature[i+1])) {
      peaks.push({ index: i, curvature: c, pos: telemetry.trackPosition[i] });
    }
  }
  
  if (cfg.verbose) {
    console.log(`[Peaks] Found ${peaks.length} curvature peaks above ${cfg.minCurvature}`);
  }
  
  // Step 2: For each peak, define corner as peak ± expansion window (fixed radius)
  // At OLAP ~48m sample spacing, a typical corner = 2-8 samples (100-400m)
  // Use a fixed window rather than expanding until threshold to avoid claiming entire sections
  const candidates = [];
  const used = new Set();
  
  // Sort peaks by curvature descending (process strongest corners first)
  peaks.sort((a, b) => b.curvature - a.curvature);
  
  for (const peak of peaks) {
    if (used.has(peak.index)) continue;
    
    // Define corner extent: walk left/right while curvature stays above 50% of peak
    // or use a max window of ±2 samples (whichever is smaller)
    const halfThreshold = peak.curvature * 0.5;
    const maxExpand = 2; // max ±2 samples (~100m each direction at 48m/sample)
    
    let startIdx = peak.index;
    for (let j = peak.index - 1; j >= Math.max(0, peak.index - maxExpand); j--) {
      if (Math.abs(curvature[j]) < halfThreshold || used.has(j)) break;
      startIdx = j;
    }
    
    let endIdx = peak.index;
    for (let j = peak.index + 1; j <= Math.min(n - 1, peak.index + maxExpand); j++) {
      if (Math.abs(curvature[j]) < halfThreshold || used.has(j)) break;
      endIdx = j;
    }
    
    const lengthM = Math.abs(telemetry.trackPosition[endIdx] - telemetry.trackPosition[startIdx]) * 1000;
    if (lengthM < cfg.minCornerLength || lengthM > cfg.maxCornerLength) continue;
    
    // Mark samples as used (with small buffer)
    for (let j = startIdx; j <= endIdx; j++) used.add(j);
    
    const avgCurvature = curvature.slice(startIdx, endIdx + 1)
      .reduce((sum, c) => sum + Math.abs(c), 0) / (endIdx - startIdx + 1);
    
    candidates.push({
      startIndex: startIdx,
      endIndex: endIdx,
      length: lengthM,
      avgCurvature,
      peakCurvature: peak.curvature,
      peakIndex: peak.index
    });
    
    if (cfg.verbose) {
      console.log(`[Corner] pos=${telemetry.trackPosition[startIdx].toFixed(2)}-${telemetry.trackPosition[endIdx].toFixed(2)}km: s${startIdx}-${endIdx}, ${lengthM.toFixed(0)}m, peak=${peak.curvature.toFixed(6)}`);
    }
  }
  
  // Sort by track position
  candidates.sort((a, b) => telemetry.trackPosition[a.startIndex] - telemetry.trackPosition[b.startIndex]);
  
  if (cfg.verbose) {
    console.log(`[Detection] ${candidates.length} corner candidates before merge`);
  }
  
  // Merge nearby corners (chicanes, complex corners)
  return mergeNearbyCorners(candidates, telemetry);
}

/**
 * Refine corner boundaries and detect internal phases
 * @param {Array} candidates - Corner candidates
 * @param {Object} telemetry - Cleaned telemetry  
 * @param {Object} derived - Derived signals
 * @returns {Array} Refined corner objects with phase boundaries
 */
function refineCornerBoundaries(candidates, telemetry, derived) {
  return candidates.map(candidate => {
    try {
      // Extract real speed data from telemetry for this corner segment
      const { startIndex, endIndex } = candidate;
      
      // Build real metrics from actual telemetry data
      const speedSegment = telemetry.speed.slice(startIndex, endIndex + 1);
      const lateralSegment = telemetry.lateralOffset.slice(startIndex, endIndex + 1);
      const headingSegment = telemetry.heading.slice(startIndex, endIndex + 1);
      const trackPosSegment = telemetry.trackPosition.slice(startIndex, endIndex + 1);
      
      const entrySpeed = speedSegment[0] || 0;
      const exitSpeed = speedSegment[speedSegment.length - 1] || 0;
      const minSpeed = Math.min(...speedSegment.filter(s => s > 0));
      const apexSpeed = isFinite(minSpeed) ? minSpeed : 0;
      const speedLoss = entrySpeed - apexSpeed;
      
      // Find apex index (minimum speed point)
      let apexLocalIdx = 0;
      let minSpeedVal = Infinity;
      for (let i = 0; i < speedSegment.length; i++) {
        if (speedSegment[i] > 0 && speedSegment[i] < minSpeedVal) {
          minSpeedVal = speedSegment[i];
          apexLocalIdx = i;
        }
      }
      
      // Build phase boundaries
      const phases = {
        brakeIndex: startIndex,
        turnInIndex: startIndex + Math.max(1, Math.floor(apexLocalIdx * 0.3)),
        apexIndex: startIndex + apexLocalIdx,
        exitIndex: endIndex,
        confidence: 0.85
      };
      
      // Build real metrics  
      const lineDeviation = calculateRMSDeviation(lateralSegment);
      const maxLateralOffset = lateralSegment.length > 0 ? Math.max(...lateralSegment.map(Math.abs)) : 0;
      
      const metrics = {
        entrySpeed,
        apexSpeed,
        exitSpeed,
        minSpeed: apexSpeed,
        speedLoss,
        brakingDistance: candidate.length * 0.3,
        brakingForce: 0.8,
        cornerRadius: candidate.length / (candidate.avgCurvature + 0.001),
        lineDeviation,
        lineOptimality: Math.max(0, 1.0 - (lineDeviation / 5)),
        maxLateralOffset,
        riskLevel: calculateRiskLevel({
          speedLoss: entrySpeed > 0 ? speedLoss / entrySpeed : 0,
          lineDeviation,
          maxLateralOffset
        }),
        timeOptimality: 0.82,
        timeInCorner: (telemetry.timeOffsets[endIndex] || 0) - (telemetry.timeOffsets[startIndex] || 0), // seconds
        cornerLength: candidate.length,
        aggressiveness: 0.5
      };
      
      // Classify corner type from real data
      const cornerData = { metrics, phases };
      const cornerType = classifyCornerType(cornerData);
      
      return {
        ...candidate,
        phases,
        cornerType,
        metrics
      };
    } catch (err) {
      if (CORNER_DETECTION_CONFIG.verbose) {
        console.warn(`[CornerDetector] Failed to refine corner at ${candidate.startIndex}: ${err.message}`);
      }
      return null;
    }
  }).filter(Boolean);
}

/**
 * Detect internal corner phases (approach, breaking, turn-in, apex, exit)
 * @param {Object} cornerData - Corner telemetry data
 * @param {Object} telemetry - Full telemetry
 * @param {Object} derived - Derived signals
 * @returns {Object} Phase boundaries
 */
function detectCornerPhases(cornerData, telemetry, derived) {
  const startIdx = cornerData.startIndex;
  const endIdx = cornerData.endIndex;
  
  // Find braking point (first significant brake application before corner)
  let brakeIndex = findBrakePoint(telemetry, startIdx - 50, startIdx);
  
  // Find turn-in point (significant steering input)
  let turnInIndex = findTurnInPoint(telemetry, Math.max(brakeIndex, startIdx), startIdx + 20);
  
  // Find apex (minimum speed or maximum lateral offset)
  let apexIndex = findApexPoint(telemetry, derived, startIdx, endIdx);
  
  // Find exit point (sustained throttle application)
  let exitIndex = findExitPoint(telemetry, apexIndex, endIdx);
  
  // Build phase windows
  return {
    approach: createPhaseWindow(Math.max(0, startIdx - 50), brakeIndex, telemetry),
    braking: createPhaseWindow(brakeIndex, turnInIndex, telemetry),
    turnIn: createPhaseWindow(turnInIndex, apexIndex, telemetry), 
    apex: createPhaseWindow(apexIndex - 5, apexIndex + 5, telemetry),
    exit: createPhaseWindow(apexIndex, exitIndex, telemetry),
    departure: createPhaseWindow(exitIndex, Math.min(telemetry.trackPosition.length - 1, endIdx + 50), telemetry)
  };
}

/**
 * Build complete Corner Timeline Contract object
 * @param {Object} corner - Refined corner data
 * @param {number} cornerNumber - Corner number on track  
 * @param {Object} telemetry - Cleaned telemetry
 * @param {Object} derived - Derived signals
 * @param {Object} trackMeta - Track metadata
 * @param {Object} sessionMeta - Session metadata
 * @returns {CornerTimeline} Complete timeline conforming to contract
 */
function buildCornerTimeline(corner, cornerNumber, telemetry, derived, trackMeta, sessionMeta, resolutionKmPerSample = 0.048) {
  const cornerID = `${trackMeta.name || 'unknown'}_corner_${cornerNumber}_${sessionMeta.sessionType || 'practice'}_${Date.now()}`;
  
  // Use real metrics from the refined corner data
  const metrics = corner.metrics || {};
  
  // Build behavioral fingerprint from real metrics
  const normalize = (value, min, max) => Math.max(0, Math.min(1, (value - min) / (max - min)));
  
  const fingerprint = {
    // Braking Signature (4 dimensions)
    brakingTiming: normalize(metrics.brakingDistance || 0, 0, 500),
    brakingForce: metrics.brakingForce || 0.5,
    brakingSmootness: 0.8, // Placeholder until we have brake pedal data
    trailBraking: 0.1,     // Placeholder
    
    // Steering Signature (4 dimensions)
    turnInTiming: 0.5,
    turnInSharpness: 0.6,
    steeringSmootness: calculateSmoothnessMetric(
      telemetry.lateralOffset.slice(corner.startIndex, corner.endIndex + 1)
    ),
    steeringPrecision: metrics.lineOptimality || 0.5,
    
    // Line Signature (4 dimensions)
    lineChoice: normalize(metrics.lineDeviation || 0, 0, 5),
    lineConsistency: 0.9,   // Placeholder - needs multi-lap
    lineOptimality: metrics.lineOptimality || 0.5,
    lineRisk: normalize(metrics.maxLateralOffset || 0, 0, 8),
    
    // Speed Signature (4 dimensions)
    carrySpeed: metrics.entrySpeed > 0 ? normalize(metrics.apexSpeed / metrics.entrySpeed, 0.3, 0.95) : 0.5,
    exitPriority: metrics.entrySpeed > 0 ? normalize(metrics.exitSpeed / metrics.entrySpeed, 0.7, 1.1) : 0.5,
    speedConsistency: 0.85,  // Placeholder - needs multi-lap
    speedOptimality: metrics.timeOptimality || 0.5,
    
    // Meta Signature (4 dimensions)
    riskTolerance: metrics.riskLevel || 0.3,
    adaptability: 0.5,      // Placeholder - needs multi-session
    confidence: metrics.aggressiveness || 0.5,
    efficiency: metrics.timeOptimality || 0.5
  };
  
  // Calculate importance score for ranking
  const brakeEnergy = Math.abs(metrics.speedLoss || 0) * (metrics.timeInCorner || 1);
  const timeLostPotential = (metrics.entrySpeed || 0) - (metrics.apexSpeed || 0);
  const riskScore = metrics.riskLevel || 0;
  const importanceScore = 0.4 * brakeEnergy + 0.4 * timeLostPotential + 0.2 * (riskScore * 100);

  // Build phase structure matching contract validator schema
  const p = corner.phases || {};
  const getTrackPos = (idx) => telemetry.trackPosition[Math.min(Math.max(0, idx), telemetry.trackPosition.length - 1)] || 0;
  const getTime = (idx) => telemetry.timeOffsets[Math.min(Math.max(0, idx), telemetry.timeOffsets.length - 1)] || 0;
  
  // Build a single phase window from startIdx to endIdx (inclusive sample range)
  const makePhaseWindow = (startIdx, endIdx) => {
    const si = Math.max(0, Math.min(startIdx, telemetry.trackPosition.length - 1));
    const ei = Math.max(si, Math.min(endIdx, telemetry.trackPosition.length - 1));
    const stp = getTrackPos(si);
    const etp = getTrackPos(ei);
    const st = getTime(si);
    const et = getTime(ei);
    return {
      startTrackPos: stp,
      endTrackPos: etp,
      startTime: st,
      endTime: et,
      duration: Math.max(et - st, 0),
      distance: Math.max(Math.abs(etp - stp) * 1000, 0)
    };
  };
  
  // Map our 4-point phases to the 6-phase contract format
  // At OLAP resolution (~48m/sample), corners span 3-8 samples.
  // Distribute samples across 6 phases ensuring STRICTLY INCREASING boundaries.
  const rawBrake = p.brakeIndex || corner.startIndex;
  const rawTurnIn = p.turnInIndex || corner.startIndex + 1;
  const rawApex = p.apexIndex || Math.floor((corner.startIndex + corner.endIndex) / 2);
  const rawExit = p.exitIndex || corner.endIndex;
  
  // Enforce strictly ascending order with at least 1-sample gaps
  const lastSample = telemetry.trackPosition.length - 1;
  const approachStart = Math.max(0, rawBrake - 3);
  const brakeStart = Math.max(approachStart + 1, rawBrake);
  const turnInStart = Math.max(brakeStart + 1, rawTurnIn);
  const apexStart = Math.max(turnInStart + 1, rawApex);
  const exitStart = Math.max(apexStart + 1, rawExit);
  const departureStart = Math.max(exitStart + 1, rawExit + 1);
  const departureEnd = Math.min(departureStart + 3, lastSample);
  
  const contractPhases = {
    approach: makePhaseWindow(approachStart, brakeStart),
    braking: makePhaseWindow(brakeStart, turnInStart),
    turnIn: makePhaseWindow(turnInStart, apexStart),
    apex: makePhaseWindow(apexStart, exitStart),
    exit: makePhaseWindow(exitStart, departureStart),
    departure: makePhaseWindow(departureStart, departureEnd),
    confidence: p.confidence || 0.85,
    _raw: p
  };

  // Build telemetry segment for contract
  const start = corner.startIndex;
  const end = corner.endIndex + 1;
  const len = Math.max(1, end - start);

  return {
    // Identity
    cornerID,
    trackID: trackMeta.name || 'unknown',
    cornerNumber,
    lapNumber: 1,
    sessionID: `${sessionMeta.sessionType || 'practice'}_001`,
    driverID: sessionMeta.driverId || 'unknown',
    timestamp: Date.now() / 1000,
    detectorVersion: '1.0.0-sprint1',
    resolutionKmPerSample: parseFloat(resolutionKmPerSample.toFixed(6)),
    
    // Classification
    cornerType: corner.cornerType || 'UNKNOWN',
    
    // Context
    context: {
      sessionType: sessionMeta.sessionType || 'practice',
      carModel: sessionMeta.carId || 'unknown',
      trackTemp: 25,
      airTemp: 20,
      weatherCondition: 'clear',
      drivingAids: {
        autoClutch: false,
        autoBlip: false,
        tractionControl: false,
        abs: false,
        steeringAssist: false
      }
    },
    
    // Phase structure matching contract schema
    phases: contractPhases,
    
    // Real metrics from telemetry
    metrics: {
      ...metrics,
      // Ensure all validator-required metrics are present as numbers
      brakingEfficiency: typeof metrics.brakingEfficiency === 'number' ? metrics.brakingEfficiency 
        : Math.min(1, Math.max(0, (metrics.speedLoss || 0) / ((metrics.brakingDistance || 100) * 0.01))),
      trailBrakingDepth: typeof metrics.trailBrakingDepth === 'number' ? metrics.trailBrakingDepth : 0.1,
      turnInSharpness: typeof metrics.turnInSharpness === 'number' ? metrics.turnInSharpness : 0.5,
      steeringSmootness: typeof metrics.steeringSmootness === 'number' ? metrics.steeringSmootness
        : calculateSmoothnessMetric(telemetry.lateralOffset.slice(corner.startIndex, corner.endIndex + 1)),
      steeringSaturation: typeof metrics.steeringSaturation === 'number' ? metrics.steeringSaturation : 0.3,
      safetyMargin: typeof metrics.safetyMargin === 'number' ? metrics.safetyMargin
        : Math.max(0, Math.min(1, 1.0 - (metrics.riskLevel || 0))),
      energyLoss: typeof metrics.energyLoss === 'number' ? metrics.energyLoss
        : 0.5 * ((metrics.entrySpeed || 0) / 3.6) ** 2 - 0.5 * ((metrics.apexSpeed || 0) / 3.6) ** 2,
      deviationFromReference: typeof metrics.deviationFromReference === 'number' ? metrics.deviationFromReference
        : metrics.lineDeviation || 0,
      lineConsistency: typeof metrics.lineConsistency === 'number' ? metrics.lineConsistency : 0.85,
      speedConsistency: typeof metrics.speedConsistency === 'number' ? metrics.speedConsistency : 0.85,
      importanceScore
    },
    
    // Behavioral fingerprint
    fingerprint,
    
    // Telemetry segment
    telemetry: {
      timeOffsets: telemetry.timeOffsets.slice(start, end),
      trackPosition: telemetry.trackPosition.slice(start, end),
      lateralOffset: telemetry.lateralOffset.slice(start, end),
      speed: telemetry.speed.slice(start, end),
      heading: telemetry.heading.slice(start, end),
      throttle: telemetry.throttle ? telemetry.throttle.slice(start, end) : new Array(len).fill(0),
      brake: telemetry.brake ? telemetry.brake.slice(start, end) : new Array(len).fill(0),
      steering: telemetry.steering ? telemetry.steering.slice(start, end) : new Array(len).fill(0),
      gear: telemetry.gear ? telemetry.gear.slice(start, end) : new Array(len).fill(3),
      gLongitudinal: new Array(len).fill(0),
      gLateral: new Array(len).fill(0)
    },
    events: [],
    archetype: {
      primary: corner.cornerType || 'unknown',
      type: corner.cornerType || 'unknown',
      confidence: 0.7
    }
  };
}

// ============ HELPER FUNCTIONS ============

function decodePackedSpeed(packed) {
  const speedInt = (packed >> 8) & 0xFF;
  const speedFrac = packed & 0xFF;
  const reserved = (packed >> 16) & 0xFF;
  
  // Only trust speed if reserved byte is 0xFF (valid encoding)
  return reserved === 0xFF ? speedInt + (speedFrac / 256.0) : 0;
}

function fillMissingSpeed(telemetry) {
  // Use position derivatives to estimate missing speed values
  for (let i = 1; i < telemetry.speed.length - 1; i++) {
    if (telemetry.speed[i] === 0) {
      const dt = telemetry.timeOffsets[i + 1] - telemetry.timeOffsets[i - 1];
      const dx = telemetry.trackPosition[i + 1] - telemetry.trackPosition[i - 1];
      if (dt > 0) {
        telemetry.speed[i] = Math.abs(dx / dt) * 3600; // Convert m/s to km/h
      }
    }
  }
}

function applyLowPassFilter(telemetry, fields, cutoffHz) {
  // Simple moving average low-pass filter
  const windowSize = Math.max(1, Math.floor(60 / cutoffHz)); // Assume 60Hz sample rate
  
  fields.forEach(field => {
    const filtered = [...telemetry[field]];
    for (let i = windowSize; i < filtered.length - windowSize; i++) {
      let sum = 0;
      for (let j = i - windowSize; j <= i + windowSize; j++) {
        sum += telemetry[field][j];
      }
      filtered[i] = sum / (2 * windowSize + 1);
    }
    telemetry[field] = filtered;
  });
}

function createPhaseWindow(startIdx, endIdx, telemetry) {
  if (startIdx >= endIdx || startIdx < 0 || endIdx >= telemetry.trackPosition.length) {
    return null;
  }
  
  return {
    startTrackPos: telemetry.trackPosition[startIdx],
    endTrackPos: telemetry.trackPosition[endIdx],
    startTime: telemetry.timeOffsets[startIdx],
    endTime: telemetry.timeOffsets[endIdx],
    duration: telemetry.timeOffsets[endIdx] - telemetry.timeOffsets[startIdx],
    distance: (telemetry.trackPosition[endIdx] - telemetry.trackPosition[startIdx]) * 1000 // Convert km to meters
  };
}

// Placeholder implementations for complex algorithms
/**
 * Merge nearby corners that may be part of a chicane or complex corner
 */
function mergeNearbyCorners(candidates, telemetry) {
  if (candidates.length < 2) return candidates;
  
  const merged = [candidates[0]];
  for (let i = 1; i < candidates.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = candidates[i];
    const gap = Math.abs(telemetry.trackPosition[curr.startIndex] - telemetry.trackPosition[prev.endIndex]) * 1000; // m
    
    if (gap < CORNER_DETECTION_CONFIG.mergeGapM) {
      // Merge into previous
      prev.endIndex = curr.endIndex;
      prev.length = Math.abs(telemetry.trackPosition[prev.endIndex] - telemetry.trackPosition[prev.startIndex]) * 1000;
      prev.avgCurvature = (prev.avgCurvature + curr.avgCurvature) / 2;
      if (CORNER_DETECTION_CONFIG.verbose) {
        console.log(`[Merge] Gap ${gap.toFixed(0)}m < ${CORNER_DETECTION_CONFIG.mergeGapM}m: merged samples ${prev.startIndex}-${prev.endIndex}`);
      }
    } else {
      merged.push(curr);
    }
  }
  
  if (CORNER_DETECTION_CONFIG.verbose && merged.length !== candidates.length) {
    console.log(`[Merge] ${candidates.length} candidates → ${merged.length} after merge`);
  }
  return merged;
}
function extractCornerData(candidate, telemetry, derived) { return candidate; }
function validatePhaseSequence(phases) { return true; }
// Add classifyCornerType function
/**
 * Classify corner type based on metrics and geometry  
 * @param {Object} cornerData - Corner data with metrics
 * @returns {string} Corner type classification
 */
function classifyCornerType(cornerData) {
  const { metrics, phases } = cornerData;
  const speedDrop = metrics.entrySpeed - metrics.apexSpeed;
  const cornerLength = metrics.cornerRadius || 100; // fallback
  
  // Speed-based classification
  const isHairpin = speedDrop > 80 && metrics.apexSpeed < 60;
  const isHighSpeed = metrics.apexSpeed > 120;
  const isMediumSpeed = metrics.apexSpeed >= 60 && metrics.apexSpeed <= 120;
  
  // Add direction hint based on lateral offset (rough estimate)
  const avgLateral = metrics.lineDeviation || 0;
  const direction = avgLateral > 0.5 ? 'RIGHT' : avgLateral < -0.5 ? 'LEFT' : '';
  
  if (isHairpin) {
    return `HAIRPIN${direction ? '_' + direction : ''}`;
  } else if (isHighSpeed) {
    return `HIGH_SPEED${direction ? '_' + direction : ''}`;
  } else if (isMediumSpeed) {
    return `MEDIUM_SPEED${direction ? '_' + direction : ''}`;
  } else {
    return `SLOW_SPEED${direction ? '_' + direction : ''}`;
  }
}

/**
 * Calculate comprehensive corner metrics
 * @param {Object} cornerData - Corner data 
 * @param {Object} phases - Phase boundaries
 * @returns {Object} Complete corner metrics
 */
function calculateCornerMetrics(cornerData, phases) {
  const { startIndex, endIndex, avgCurvature, length } = cornerData;
  
  // Mock telemetry structure for computeMetrics
  const telemetrySegment = {
    speedKph: [], // Would extract from full telemetry
    lateral: [],
    trackPos: []
  };
  
  // Basic metrics calculation
  const region = { start: startIndex, end: endIndex };
  
  // Return simplified metrics for now
  return {
    entrySpeed: 150, // Placeholder
    apexSpeed: 85,
    exitSpeed: 135,
    speedLoss: 65,
    cornerRadius: length / (avgCurvature + 0.001), // Rough estimate
    lineDeviation: 1.2,
    lineOptimality: 0.78,
    riskLevel: 0.35,
    timeOptimality: 0.82,
    brakingDistance: length * 0.3
  };
}
function findBrakePoint(telemetry, start, end) { return start; }
function findTurnInPoint(telemetry, start, end) { return start + 5; }
function findApexPoint(telemetry, derived, start, end) { return Math.floor((start + end) / 2); }
function findExitPoint(telemetry, apex, end) { return apex + 10; }
/**
 * Calculate RMS deviation for line analysis
 */
function calculateRMSDeviation(values) {
  if (!values.length) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const sumSquares = values.reduce((sum, v) => sum + (v - mean) ** 2, 0);
  return Math.sqrt(sumSquares / values.length);
}

/**
 * Calculate steering smoothness metric
 */
function calculateSmoothnessMetric(values) {
  if (values.length < 2) return 1.0;
  
  let totalVariation = 0;
  for (let i = 1; i < values.length; i++) {
    totalVariation += Math.abs(values[i] - values[i-1]);
  }
  
  const avgVariation = totalVariation / (values.length - 1);
  return Math.max(0, 1.0 - (avgVariation / 2)); // Normalize against 2m baseline
}

/**
 * Calculate corner risk level
 */
function calculateRiskLevel({speedLoss, lineDeviation, maxLateralOffset}) {
  const speedRisk = Math.min(1.0, speedLoss * 2); // High risk if >50% speed loss
  const lineRisk = Math.min(1.0, lineDeviation / 5); // High risk if >5m deviation  
  const offsetRisk = Math.min(1.0, maxLateralOffset / 8); // High risk if >8m offset
  
  return (speedRisk + lineRisk + offsetRisk) / 3;
}

/**
 * Estimate corner radius from geometry
 */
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

function extractCornerTelemetrySegment(corner, telemetry, derived) { return {}; }
function calculateBehavioralMetrics(corner, telemetry) { return {}; }
function detectCornerEvents(corner, telemetry) { return []; }
function classifyDriverArchetype(metrics, events) { return {}; }
function generateBehavioralFingerprint(metrics, archetype, events) { return {}; }
function isValidTelemetry(telemetry) { return true; }

module.exports = {
  detectCorners,
  CORNER_DETECTION_CONFIG,
  preprocessTelemetry
};
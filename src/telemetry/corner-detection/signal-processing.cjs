/**
 * Signal Processing Utilities for Corner Detection
 * ================================================
 * Derives additional signals from raw telemetry for corner detection algorithms.
 */

/**
 * Derive secondary signals from raw telemetry
 * @param {Object} telemetry - Preprocessed telemetry data
 * @returns {Object} Object containing derived signals
 */
function deriveSignals(telemetry) {
  const length = telemetry.trackPosition.length;
  
  const derived = {
    curvature: new Array(length),
    headingRate: new Array(length), 
    speedDerivative: new Array(length),
    lateralAcceleration: new Array(length),
    longitudinalAcceleration: new Array(length),
    combinedAcceleration: new Array(length)
  };
  
  // Calculate derivatives and secondary signals
  for (let i = 1; i < length - 1; i++) {
    const dtRaw = telemetry.timeOffsets[i + 1] - telemetry.timeOffsets[i - 1];
    // timeOffsets should be in seconds; if median dt > 10, assume milliseconds
    const dt = dtRaw > 10 ? dtRaw / 1000 : (dtRaw > 0 ? dtRaw : 0.033); // ensure positive dt
    
    // Distance-based derivatives (robust for OLAP position-spaced data)
    const dPosKm = telemetry.trackPosition[i + 1] - telemetry.trackPosition[i - 1];
    const dPosM = Math.abs(dPosKm) * 1000; // meters
    
    // Heading rate (rad/s) — time-based
    const headingDelta = normalizeAngleDelta(telemetry.heading[i + 1] - telemetry.heading[i - 1]);
    derived.headingRate[i] = dt > 0 ? headingDelta / dt : 0;
    
    // Speed derivative (km/h/s) 
    const speedDelta = telemetry.speed[i + 1] - telemetry.speed[i - 1];
    derived.speedDerivative[i] = dt > 0 ? speedDelta / dt : 0;
    
    // Curvature (rad/m) — DISTANCE-BASED, not speed-based
    // This is critical for OLAP data where speed is sparse/unreliable
    // curvature = |dHeading/dDistance| = change in heading per meter traveled
    if (dPosM > 0.5) { // Need at least 0.5m between samples
      derived.curvature[i] = Math.abs(headingDelta) / dPosM;
    } else {
      // Fallback: use speed-based if distance is too small
      const speed_ms = telemetry.speed[i] / 3.6;
      if (speed_ms > 1) {
        derived.curvature[i] = Math.abs(derived.headingRate[i]) / speed_ms;
      } else {
        derived.curvature[i] = 0;
      }
    }
    
    // Lateral acceleration (G) - simplified using curvature
    const speed_ms_for_g = telemetry.speed[i] / 3.6; // m/s
    const lateralG = speed_ms_for_g * speed_ms_for_g * derived.curvature[i] / 9.81;
    derived.lateralAcceleration[i] = lateralG;
    
    // Longitudinal acceleration (G) - from speed derivative
    const accel_ms2 = derived.speedDerivative[i] / 3.6; // Convert km/h/s to m/s²
    derived.longitudinalAcceleration[i] = accel_ms2 / 9.81;
    
    // Combined acceleration magnitude
    derived.combinedAcceleration[i] = Math.sqrt(
      derived.lateralAcceleration[i] * derived.lateralAcceleration[i] +
      derived.longitudinalAcceleration[i] * derived.longitudinalAcceleration[i]
    );
  }
  
  // Handle boundary conditions
  derived.headingRate[0] = derived.headingRate[1];
  derived.headingRate[length - 1] = derived.headingRate[length - 2];
  derived.speedDerivative[0] = derived.speedDerivative[1];
  derived.speedDerivative[length - 1] = derived.speedDerivative[length - 2];
  derived.curvature[0] = derived.curvature[1];
  derived.curvature[length - 1] = derived.curvature[length - 2];
  derived.lateralAcceleration[0] = derived.lateralAcceleration[1];
  derived.lateralAcceleration[length - 1] = derived.lateralAcceleration[length - 2];
  derived.longitudinalAcceleration[0] = derived.longitudinalAcceleration[1];
  derived.longitudinalAcceleration[length - 1] = derived.longitudinalAcceleration[length - 2];
  derived.combinedAcceleration[0] = derived.combinedAcceleration[1];
  derived.combinedAcceleration[length - 1] = derived.combinedAcceleration[length - 2];
  
  return derived;
}

/**
 * Normalize angle delta to handle wraparound at ±π
 * @param {number} delta - Angle difference in radians
 * @returns {number} Normalized angle difference
 */
function normalizeAngleDelta(delta) {
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  return delta;
}

/**
 * Apply Butterworth low-pass filter to reduce noise
 * @param {Array} signal - Input signal array
 * @param {number} cutoffHz - Cutoff frequency in Hz
 * @param {number} sampleRate - Sample rate in Hz (default 60)
 * @returns {Array} Filtered signal
 */
function butterworthFilter(signal, cutoffHz, sampleRate = 60) {
  // Simplified first-order low-pass filter
  const alpha = cutoffHz / (cutoffHz + sampleRate / (2 * Math.PI));
  const filtered = [...signal];
  
  for (let i = 1; i < signal.length; i++) {
    filtered[i] = alpha * signal[i] + (1 - alpha) * filtered[i - 1];
  }
  
  return filtered;
}

/**
 * Detect signal peaks and valleys
 * @param {Array} signal - Input signal
 * @param {number} threshold - Minimum peak height
 * @param {number} minDistance - Minimum distance between peaks (samples)
 * @returns {Object} Object with peaks and valleys arrays
 */
function findPeaksAndValleys(signal, threshold = 0.1, minDistance = 10) {
  const peaks = [];
  const valleys = [];
  
  for (let i = minDistance; i < signal.length - minDistance; i++) {
    let isPeak = true;
    let isValley = true;
    
    // Check if this is a local maximum or minimum
    for (let j = i - minDistance; j <= i + minDistance; j++) {
      if (signal[j] > signal[i]) isPeak = false;
      if (signal[j] < signal[i]) isValley = false;
    }
    
    if (isPeak && signal[i] > threshold) {
      peaks.push({ index: i, value: signal[i] });
    }
    if (isValley && signal[i] < -threshold) {
      valleys.push({ index: i, value: signal[i] });
    }
  }
  
  return { peaks, valleys };
}

/**
 * Calculate moving average of signal
 * @param {Array} signal - Input signal
 * @param {number} windowSize - Window size for averaging
 * @returns {Array} Smoothed signal
 */
function movingAverage(signal, windowSize) {
  const smoothed = [];
  const halfWindow = Math.floor(windowSize / 2);
  
  for (let i = 0; i < signal.length; i++) {
    const start = Math.max(0, i - halfWindow);
    const end = Math.min(signal.length, i + halfWindow + 1);
    
    let sum = 0;
    for (let j = start; j < end; j++) {
      sum += signal[j];
    }
    smoothed[i] = sum / (end - start);
  }
  
  return smoothed;
}

/**
 * Low-pass filter using simple exponential smoothing (alias for butterworthFilter)
 * @param {number[]} signal - Input signal
 * @param {number} cutoffHz - Cutoff frequency in Hz
 * @param {number} sampleRateHz - Sample rate in Hz
 * @returns {number[]} Filtered signal
 */
function lowpass(signal, cutoffHz, sampleRateHz) {
  return butterworthFilter(signal, cutoffHz, sampleRateHz);
}

/**
 * Calculate central difference derivative
 * @param {number[]} signal - Input signal
 * @param {number} dt - Time step between samples
 * @returns {number[]} Derivative signal (same length, endpoints use forward/backward difference)
 */
function centralDiff(signal, dt) {
  if (!signal || signal.length < 2) return signal ? [0] : [];
  
  const derivative = new Array(signal.length);
  
  // Forward difference for first point
  derivative[0] = (signal[1] - signal[0]) / dt;
  
  // Central difference for middle points
  for (let i = 1; i < signal.length - 1; i++) {
    derivative[i] = (signal[i + 1] - signal[i - 1]) / (2 * dt);
  }
  
  // Backward difference for last point
  derivative[signal.length - 1] = (signal[signal.length - 1] - signal[signal.length - 2]) / dt;
  
  return derivative;
}

/**
 * Unwrap heading angle to prevent 0/360 degree jumps (improved version of normalizeAngleDelta)
 * @param {number[]} headingRad - Heading angles in radians
 * @returns {number[]} Unwrapped heading angles
 */
function unwrapHeading(headingRad) {
  if (!headingRad || headingRad.length === 0) return [];
  
  const unwrapped = new Array(headingRad.length);
  unwrapped[0] = headingRad[0];
  
  for (let i = 1; i < headingRad.length; i++) {
    let diff = headingRad[i] - headingRad[i - 1];
    
    // Handle wrap-around: if difference > π, subtract 2π; if < -π, add 2π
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
 * Derive speed from track position when packed speed is invalid
 * @param {Object[]} samples - Telemetry samples with trackPosition
 * @param {number} dt - Time step between samples
 * @returns {number[]} Speed in km/h
 */
function deriveSpeed(samples, dt) {
  if (!samples || samples.length < 2) return [];
  
  const speeds = new Array(samples.length);
  
  for (let i = 0; i < samples.length; i++) {
    // Try to use decoded speed first
    if (samples[i].speed && samples[i].speed > 0 && samples[i].speed < 1000) {
      speeds[i] = samples[i].speed; // Already in km/h
      continue;
    }
    
    // Fallback to track position derivative
    if (i === 0) {
      // Forward difference for first sample
      const deltaPos = (samples[i + 1].trackPosition - samples[i].trackPosition) * 1000; // km to m
      speeds[i] = Math.abs(deltaPos / dt) * 3.6; // m/s to km/h
    } else if (i === samples.length - 1) {
      // Backward difference for last sample
      const deltaPos = (samples[i].trackPosition - samples[i - 1].trackPosition) * 1000;
      speeds[i] = Math.abs(deltaPos / dt) * 3.6;
    } else {
      // Central difference for middle samples
      const deltaPos = (samples[i + 1].trackPosition - samples[i - 1].trackPosition) * 1000;
      speeds[i] = Math.abs(deltaPos / (2 * dt)) * 3.6;
    }
    
    // Clamp to reasonable range
    speeds[i] = Math.max(0, Math.min(400, speeds[i]));
  }
  
  // Smooth the derived speeds to reduce noise
  return lowpass(speeds, 2.0, 1.0 / dt); // 2Hz cutoff for smoothing
}

/**
 * Select valid telemetry samples from OLAP or live data
 * @param {Object} telemetry - Raw telemetry data
 * @returns {Object[]|null} Valid samples or null if insufficient data
 */
function selectValidTelemetry(telemetry) {
  if (!telemetry || !telemetry.samples) {
    console.warn('No telemetry samples found');
    return null;
  }
  
  let samples = telemetry.samples;
  
  // For OLAP files, use only Lap 1 (index 0) to avoid garbage data
  if (telemetry.source === 'olap' && telemetry.laps) {
    const lap1 = telemetry.laps[0];
    if (lap1 && lap1.samples) {
      samples = lap1.samples;
      console.log(`Using OLAP Lap 1: ${samples.length} samples`);
    } else {
      console.warn('OLAP Lap 1 not found or empty');
      return null;
    }
  }
  
  // Filter out obviously invalid samples
  const validSamples = samples.filter(sample => {
    // Check for garbage data indicators
    if (!sample.trackPosition && sample.trackPosition !== 0) return false;
    if (sample.speed && (sample.speed > 1000 || sample.speed < 0)) return false;
    if (sample.heading && !isFinite(sample.heading)) return false;
    if (sample.lateralOffset && !isFinite(sample.lateralOffset)) return false;
    
    // Check for astronomical values (sign of uninitialized memory)
    if (sample.speed && Math.abs(sample.speed) > 1e6) return false;
    if (sample.lateralOffset && Math.abs(sample.lateralOffset) > 1e6) return false;
    
    return true;
  });
  
  console.log(`Filtered ${samples.length} -> ${validSamples.length} valid samples`);
  
  return validSamples.length > 100 ? validSamples : null; // Need reasonable amount of data
}

/**
 * Merge corner candidates that are close together by track distance
 * @param {Object[]} candidates - Corner candidate regions [{start, end}]
 * @param {number[]} trackPos - Track position array (meters)
 * @param {number} mergeGapM - Maximum gap in meters to merge
 * @returns {Object[]} Merged candidates
 */
function mergeCandidatesByGap(candidates, trackPos, mergeGapM) {
  if (!candidates || candidates.length <= 1) return candidates;
  
  const merged = [];
  let current = candidates[0];
  
  for (let i = 1; i < candidates.length; i++) {
    const next = candidates[i];
    
    // Calculate gap between end of current and start of next
    const gap = trackPos[next.start] - trackPos[current.end];
    
    if (gap <= mergeGapM) {
      // Merge candidates
      current = {
        start: current.start,
        end: next.end
      };
    } else {
      // Keep current, start new candidate
      merged.push(current);
      current = next;
    }
  }
  
  // Add the last candidate
  merged.push(current);
  
  console.log(`Merged ${candidates.length} -> ${merged.length} corner candidates`);
  return merged;
}

module.exports = {
  deriveSignals,
  normalizeAngleDelta,
  butterworthFilter, 
  findPeaksAndValleys,
  movingAverage,
  // New signal processing utilities for corner detection
  lowpass,
  centralDiff,
  unwrapHeading,
  deriveSpeed,
  selectValidTelemetry,
  mergeCandidatesByGap
};
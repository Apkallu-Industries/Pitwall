/**
 * DNA Processor - Converts LMU telemetry into Sim Driver DNA metrics
 * 
 * Processes completed lap telemetry buffers and extracts:
 * - Input traces (throttle, brake, steering)
 * - Lap times and consistency metrics
 * - Incidents and off-track events
 * - Line deviation data
 * 
 * Output format matches modules/sim-driver-dna/data/schema.ts TelemetryMetrics
 */

/**
 * Convert completed lap data into DNA metrics format
 * @param {Object} completedLap - Lap data from lap-capture.js
 * @param {Array} previousLaps - Array of previous lap data from current session
 * @returns {Object} TelemetryMetrics object ready for DNA scoring
 */
function convertLapToDNAMetrics(completedLap, previousLaps = []) {
  const telemetryBuffer = completedLap.telemetry_samples || [];
  
  // Extract input traces
  const throttleTrace = [];
  const brakeTrace = [];
  const steeringTrace = [];
  const lineDeviation = [];
  
  let offTrackCount = 0;
  let wheelSpinCount = 0;
  let previousSurface = null;
  
  telemetryBuffer.forEach(frame => {
    // Input traces (normalize to 0-100%)
    if (frame.throttle !== undefined) throttleTrace.push(frame.throttle * 100);
    if (frame.brake !== undefined) brakeTrace.push(frame.brake * 100);
    if (frame.steering !== undefined) steeringTrace.push(frame.steering * 100); // -100 to 100
    
    // Off-track detection (surface type transitions)
    const currentSurface = frame.trackSurface || frame.surface;
    if (currentSurface !== undefined) {
      // Surface 0 = off-track, 1 = off-track grass, 4 = on-track
      if (previousSurface === 4 && (currentSurface === 0 || currentSurface === 1)) {
        offTrackCount++;
      }
      previousSurface = currentSurface;
    }
    
    // Wheel spin detection (wheel speed > car speed significantly)
    if (frame.wheelSpinFL || frame.wheelSpinFR || frame.wheelSpinRL || frame.wheelSpinRR) {
      wheelSpinCount++;
    }
    
    // Line deviation (if available from racing line data)
    if (frame.lineDeviation !== undefined) {
      lineDeviation.push(Math.abs(frame.lineDeviation));
    }
  });
  
  // Collect lap times from current session
  const lapTimes = [];
  previousLaps.forEach(lap => {
    if (lap.lap_time && lap.lap_time > 0) {
      lapTimes.push(lap.lap_time);
    }
  });
  // Add current lap
  if (completedLap.lap_time && completedLap.lap_time > 0) {
    lapTimes.push(completedLap.lap_time);
  }
  
  // Detect incidents (spins, contacts)
  // For LMU, we can check for sudden deceleration + rotation
  let incidentCount = 0;
  for (let i = 1; i < telemetryBuffer.length; i++) {
    const prev = telemetryBuffer[i - 1];
    const curr = telemetryBuffer[i];
    
    // Detect spin: High rotation rate + speed loss
    const rotationRate = Math.abs((curr.yawVelocity || 0) - (prev.yawVelocity || 0));
    const speedLoss = (prev.speed || 0) - (curr.speed || 0);
    
    if (rotationRate > 0.5 && speedLoss > 20) {
      incidentCount++;
    }
  }
  
  // Estimate overtakes (this is placeholder - would need opponent data)
  const overtakes = 0; // TODO: Calculate from position changes in multiplayer
  
  // Setup changes (would come from session metadata)
  const _setupChanges = 0; // TODO: Track setup modifications during session
  
  // Build TelemetryMetrics object
  const metrics = {
    lapTimes,
    throttleTrace,
    brakeTrace,
    steeringTrace,
    incidents: incidentCount,
    overtakes,
    offTracks: offTrackCount,
    carClass: completedLap.car_class || 'Unknown',
    wheelSpinEvents: wheelSpinCount,
    lineDeviation: lineDeviation.length > 0 ? lineDeviation : undefined,
    setupChanges: undefined // Will be populated if setup changes detected
  };
  
  return metrics;
}

/**
 * Aggregate session-level metrics for DNA scoring
 * Called when session ends to process all laps together
 * @param {Array} sessionLaps - All laps from current session
 * @returns {Object} Aggregated TelemetryMetrics for full session
 */
function aggregateSessionMetrics(sessionLaps) {
  if (sessionLaps.length === 0) {
    console.warn('[DNA Processor] No laps to aggregate');
    return null;
  }
  
  const lapTimes = [];
  const allThrottle = [];
  const allBrake = [];
  const allSteering = [];
  const allLineDeviation = [];
  let totalIncidents = 0;
  let totalOffTracks = 0;
  let totalWheelSpins = 0;
  
  sessionLaps.forEach(lap => {
    // Collect lap times
    if (lap.lap_time && lap.lap_time > 0) {
      lapTimes.push(lap.lap_time);
    }
    
    // Aggregate telemetry traces
    const buffer = lap.telemetry_samples || [];
    buffer.forEach(frame => {
      if (frame.throttle !== undefined) allThrottle.push(frame.throttle * 100);
      if (frame.brake !== undefined) allBrake.push(frame.brake * 100);
      if (frame.steering !== undefined) allSteering.push(frame.steering * 100);
      if (frame.lineDeviation !== undefined) allLineDeviation.push(Math.abs(frame.lineDeviation));
    });
    
    // Count incidents and excursions
    // (Would need to re-process or store these counts per lap)
  });
  
  // Get car class from first lap
  const carClass = sessionLaps[0].car_class || 'Unknown';
  
  return {
    lapTimes,
    throttleTrace: allThrottle,
    brakeTrace: allBrake,
    steeringTrace: allSteering,
    incidents: totalIncidents,
    overtakes: 0, // TODO: Calculate from position data
    offTracks: totalOffTracks,
    carClass,
    wheelSpinEvents: totalWheelSpins,
    lineDeviation: allLineDeviation.length > 0 ? allLineDeviation : undefined,
    setupChanges: undefined
  };
}

/**
 * Extract minimal DNA metrics from single lap (for instant feedback)
 * @param {Object} completedLap - Lap data from lap-capture.js
 * @returns {Object} Lightweight metrics for quick DNA update
 */
function extractQuickMetrics(completedLap) {
  const buffer = completedLap.telemetry_samples || [];
  
  // Quick variance calculation for technique score
  const throttle = buffer.map(f => (f.throttle || 0) * 100).filter(v => v > 0);
  const brake = buffer.map(f => (f.brake || 0) * 100).filter(v => v > 0);
  
  const throttleVariance = calculateVariance(throttle);
  const brakeVariance = calculateVariance(brake);
  
  return {
    lapTime: completedLap.lap_time,
    throttleConsistency: 100 - Math.min(100, throttleVariance),
    brakeConsistency: 100 - Math.min(100, brakeVariance),
    sampleCount: buffer.length
  };
}

/**
 * Calculate statistical variance
 */
function calculateVariance(arr) {
  if (arr.length === 0) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const squaredDiffs = arr.map(x => (x - mean) ** 2);
  return squaredDiffs.reduce((a, b) => a + b, 0) / arr.length;
}

module.exports = {
  convertLapToDNAMetrics,
  aggregateSessionMetrics,
  extractQuickMetrics
};

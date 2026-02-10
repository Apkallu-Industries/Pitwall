/**
 * Corner Timeline Contract Validator
 * ==================================
 * Validates Corner Timeline objects against the canonical contract schema.
 * Ensures all corner detection outputs conform to specification.
 */

/**
 * Validate a Corner Timeline object against the contract schema
 * @param {Object} timeline - Corner Timeline object to validate
 * @returns {Object} Validation result with success flag and error details
 */
function validateCornerTimeline(timeline) {
  const errors = [];
  const warnings = [];
  
  // 1. Validate top-level structure
  if (!validateTopLevelStructure(timeline, errors)) {
    return { valid: false, errors, warnings };
  }
  
  // 2. Validate identity fields
  validateIdentityFields(timeline, errors, warnings);
  
  // 3. Validate context object
  validateContext(timeline.context, errors, warnings);
  
  // 4. Validate phases structure and sequence
  validatePhases(timeline.phases, errors, warnings);
  
  // 5. Validate telemetry arrays
  validateTelemetry(timeline.telemetry, errors, warnings);
  
  // 6. Validate events array
  validateEvents(timeline.events, errors, warnings);
  
  // 7. Validate metrics object
  validateMetrics(timeline.metrics, errors, warnings);
  
  // 8. Validate archetype classification
  validateArchetype(timeline.archetype, errors, warnings);
  
  // 9. Validate behavioral fingerprint
  validateFingerprint(timeline.fingerprint, errors, warnings);
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate top-level required fields are present
 */
function validateTopLevelStructure(timeline, errors) {
  const requiredFields = [
    'cornerID', 'trackID', 'cornerNumber', 'lapNumber', 'sessionID',
    'driverID', 'timestamp', 'context', 'phases', 'telemetry', 
    'events', 'metrics', 'archetype', 'fingerprint'
  ];
  
  let valid = true;
  for (const field of requiredFields) {
    if (!(field in timeline)) {
      errors.push(`Missing required field: ${field}`);
      valid = false;
    }
  }
  
  return valid;
}

/**
 * Validate identity fields have correct types and format
 */
function validateIdentityFields(timeline, errors, warnings) {
  // cornerID should be non-empty string
  if (typeof timeline.cornerID !== 'string' || timeline.cornerID.length === 0) {
    errors.push('cornerID must be a non-empty string');
  }
  
  // trackID should be non-empty string
  if (typeof timeline.trackID !== 'string' || timeline.trackID.length === 0) {
    errors.push('trackID must be a non-empty string');
  }
  
  // cornerNumber should be positive integer
  if (!Number.isInteger(timeline.cornerNumber) || timeline.cornerNumber < 1) {
    errors.push('cornerNumber must be a positive integer');
  }
  
  // lapNumber should be positive integer
  if (!Number.isInteger(timeline.lapNumber) || timeline.lapNumber < 1) {
    errors.push('lapNumber must be a positive integer');
  }
  
  // sessionID should be non-empty string
  if (typeof timeline.sessionID !== 'string' || timeline.sessionID.length === 0) {
    errors.push('sessionID must be a non-empty string');
  }
  
  // driverID should be non-empty string
  if (typeof timeline.driverID !== 'string' || timeline.driverID.length === 0) {
    errors.push('driverID must be a non-empty string');
  }
  
  // timestamp should be positive number
  if (typeof timeline.timestamp !== 'number' || timeline.timestamp <= 0) {
    errors.push('timestamp must be a positive number');
  }
}

/**
 * Validate context object structure
 */
function validateContext(context, errors, warnings) {
  if (typeof context !== 'object' || context === null) {
    errors.push('context must be an object');
    return;
  }
  
  // Required context fields
  const requiredFields = [
    'sessionType', 'carModel', 'drivingAids'
  ];
  
  for (const field of requiredFields) {
    if (!(field in context)) {
      errors.push(`Missing required context field: ${field}`);
    }
  }
  
  // Validate session type
  const validSessionTypes = ['practice', 'qualifying', 'race', 'time_trial'];
  if (context.sessionType && !validSessionTypes.includes(context.sessionType)) {
    errors.push(`Invalid sessionType: ${context.sessionType}`);
  }
  
  // Validate driving aids structure
  if (context.drivingAids) {
    const requiredAids = ['autoClutch', 'autoBlip', 'tractionControl', 'abs', 'steeringAssist'];
    for (const aid of requiredAids) {
      if (typeof context.drivingAids[aid] !== 'boolean') {
        errors.push(`drivingAids.${aid} must be a boolean`);
      }
    }
  }
}

/**
 * Validate phases structure and logical sequence
 */
function validatePhases(phases, errors, warnings) {
  if (typeof phases !== 'object' || phases === null) {
    errors.push('phases must be an object');
    return;
  }
  
  const requiredPhases = ['approach', 'braking', 'turnIn', 'apex', 'exit', 'departure'];
  const phaseWindows = [];
  
  // Validate each phase exists and has required structure
  for (const phaseName of requiredPhases) {
    if (!(phaseName in phases)) {
      errors.push(`Missing required phase: ${phaseName}`);
      continue;
    }
    
    const phase = phases[phaseName];
    if (!validatePhaseWindow(phase, phaseName, errors)) {
      continue;
    }
    
    phaseWindows.push({ name: phaseName, ...phase });
  }
  
  // Validate phase sequence makes logical sense
  if (phaseWindows.length === requiredPhases.length) {
    validatePhaseSequence(phaseWindows, errors, warnings);
  }
}

/**
 * Validate individual phase window structure
 */
function validatePhaseWindow(phase, phaseName, errors) {
  if (typeof phase !== 'object' || phase === null) {
    errors.push(`${phaseName} phase must be an object`);
    return false;
  }
  
  const requiredFields = ['startTrackPos', 'endTrackPos', 'startTime', 'endTime', 'duration', 'distance'];
  let valid = true;
  
  for (const field of requiredFields) {
    if (typeof phase[field] !== 'number') {
      errors.push(`${phaseName}.${field} must be a number`);
      valid = false;
    }
  }
  
  // Validate logical relationships
  if (valid) {
    if (phase.endTrackPos <= phase.startTrackPos) {
      errors.push(`${phaseName}: endTrackPos must be greater than startTrackPos`);
    }
    if (phase.endTime <= phase.startTime) {
      errors.push(`${phaseName}: endTime must be greater than startTime`);
    }
    if (Math.abs(phase.duration - (phase.endTime - phase.startTime)) > 0.001) {
      errors.push(`${phaseName}: duration must equal endTime - startTime`);
    }
  }
  
  return valid;
}

/**
 * Validate phase sequence is logical
 */
function validatePhaseSequence(phaseWindows, errors, warnings) {
  // Sort phases by expected order
  const orderedPhases = phaseWindows.sort((a, b) => a.startTime - b.startTime);
  
  // Check time progression
  for (let i = 1; i < orderedPhases.length; i++) {
    if (orderedPhases[i].startTime < orderedPhases[i-1].endTime) {
      warnings.push(`Phase overlap detected: ${orderedPhases[i-1].name} and ${orderedPhases[i].name}`);
    }
  }
  
  // Check position progression
  for (let i = 1; i < orderedPhases.length; i++) {
    if (orderedPhases[i].startTrackPos < orderedPhases[i-1].endTrackPos) {
      warnings.push(`Position regression detected: ${orderedPhases[i-1].name} to ${orderedPhases[i].name}`);
    }
  }
}

/**
 * Validate telemetry arrays structure and consistency
 */
function validateTelemetry(telemetry, errors, warnings) {
  if (typeof telemetry !== 'object' || telemetry === null) {
    errors.push('telemetry must be an object');
    return;
  }
  
  const requiredArrays = [
    'timeOffsets', 'trackPosition', 'lateralOffset', 'speed', 'heading',
    'throttle', 'brake', 'steering', 'gear', 'gLongitudinal', 'gLateral'
  ];
  
  let referenceLength = null;
  
  // Validate each array exists and is consistent length
  for (const arrayName of requiredArrays) {
    if (!(arrayName in telemetry)) {
      errors.push(`Missing required telemetry array: ${arrayName}`);
      continue;
    }
    
    if (!Array.isArray(telemetry[arrayName])) {
      errors.push(`telemetry.${arrayName} must be an array`);
      continue;
    }
    
    if (referenceLength === null) {
      referenceLength = telemetry[arrayName].length;
    } else if (telemetry[arrayName].length !== referenceLength) {
      errors.push(`telemetry.${arrayName} length (${telemetry[arrayName].length}) does not match reference (${referenceLength})`);
    }
  }
  
  // Validate telemetry data ranges
  if (referenceLength > 0) {
    validateTelemetryRanges(telemetry, errors, warnings);
  }
}

/**
 * Validate telemetry data is within reasonable ranges
 */
function validateTelemetryRanges(telemetry, errors, warnings) {
  // Speed range check (0-400 km/h)
  for (let i = 0; i < telemetry.speed.length; i++) {
    if (telemetry.speed[i] < 0 || telemetry.speed[i] > 400) {
      warnings.push(`Speed out of range at sample ${i}: ${telemetry.speed[i]} km/h`);
    }
  }
  
  // Lateral offset range check (-50 to +50 meters)
  for (let i = 0; i < telemetry.lateralOffset.length; i++) {
    if (Math.abs(telemetry.lateralOffset[i]) > 50) {
      warnings.push(`Lateral offset out of range at sample ${i}: ${telemetry.lateralOffset[i]} meters`);
    }
  }
  
  // G-force range checks
  for (let i = 0; i < telemetry.gLongitudinal.length; i++) {
    if (Math.abs(telemetry.gLongitudinal[i]) > 5) {
      warnings.push(`Longitudinal G out of range at sample ${i}: ${telemetry.gLongitudinal[i]} G`);
    }
  }
}

/**
 * Validate events array structure
 */
function validateEvents(events, errors, warnings) {
  if (!Array.isArray(events)) {
    errors.push('events must be an array');
    return;
  }
  
  const validEventTypes = [
    'brake_initial', 'brake_peak', 'brake_release', 'brake_trail',
    'turn_in', 'steering_peak', 'steering_unwind',
    'min_speed', 'apex_speed', 'throttle_application',
    'oversteer_moment', 'understeer_moment', 'traction_loss',
    'racing_line_deviation', 'optimal_path_hit'
  ];
  
  const validPhases = ['approach', 'braking', 'turnIn', 'apex', 'exit', 'departure'];
  
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    
    // Required fields
    const requiredFields = ['type', 'timestamp', 'trackPosition', 'phase', 'intensity'];
    for (const field of requiredFields) {
      if (!(field in event)) {
        errors.push(`Event ${i}: missing required field ${field}`);
      }
    }
    
    // Validate event type
    if (event.type && !validEventTypes.includes(event.type)) {
      errors.push(`Event ${i}: invalid event type ${event.type}`);
    }
    
    // Validate phase
    if (event.phase && !validPhases.includes(event.phase)) {
      errors.push(`Event ${i}: invalid phase ${event.phase}`);
    }
    
    // Validate intensity range
    if (typeof event.intensity === 'number' && (event.intensity < 0 || event.intensity > 1)) {
      errors.push(`Event ${i}: intensity must be between 0 and 1`);
    }
  }
}

/**
 * Validate metrics object structure and ranges
 */
function validateMetrics(metrics, errors, warnings) {
  if (typeof metrics !== 'object' || metrics === null) {
    errors.push('metrics must be an object');
    return;
  }
  
  const requiredMetrics = [
    'entrySpeed', 'apexSpeed', 'exitSpeed', 'minSpeed', 'speedLoss',
    'brakingDistance', 'brakingForce', 'brakingEfficiency', 'trailBrakingDepth',
    'turnInSharpness', 'steeringSmootness', 'steeringSaturation',
    'lineDeviation', 'lineOptimality', 'cornerRadius',
    'riskLevel', 'safetyMargin', 'aggressiveness',
    'timeInCorner', 'timeOptimality', 'energyLoss',
    'deviationFromReference', 'lineConsistency', 'speedConsistency'
  ];
  
  for (const metric of requiredMetrics) {
    if (typeof metrics[metric] !== 'number') {
      errors.push(`metrics.${metric} must be a number`);
    }
  }
  
  // Validate ranges for normalized metrics (0-1)
  const normalizedMetrics = [
    'brakingEfficiency', 'trailBrakingDepth', 'turnInSharpness', 'steeringSmootness',
    'steeringSaturation', 'lineOptimality', 'riskLevel', 'safetyMargin',
    'aggressiveness', 'timeOptimality', 'lineConsistency', 'speedConsistency'
  ];
  
  for (const metric of normalizedMetrics) {
    if (typeof metrics[metric] === 'number' && (metrics[metric] < 0 || metrics[metric] > 1)) {
      warnings.push(`metrics.${metric} outside normalized range [0,1]: ${metrics[metric]}`);
    }
  }
}

/**
 * Validate archetype classification
 */
function validateArchetype(archetype, errors, warnings) {
  if (typeof archetype !== 'object' || archetype === null) {
    errors.push('archetype must be an object');
    return;
  }
  
  const requiredFields = ['primary', 'confidence'];
  for (const field of requiredFields) {
    if (!(field in archetype)) {
      errors.push(`archetype missing required field: ${field}`);
    }
  }
  
  // Validate confidence is in range [0,1]
  if (typeof archetype.confidence === 'number' && 
      (archetype.confidence < 0 || archetype.confidence > 1)) {
    errors.push('archetype.confidence must be between 0 and 1');
  }
}

/**
 * Validate behavioral fingerprint vector
 */
function validateFingerprint(fingerprint, errors, warnings) {
  if (typeof fingerprint !== 'object' || fingerprint === null) {
    errors.push('fingerprint must be an object');
    return;
  }
  
  const requiredDimensions = [
    'brakingTiming', 'brakingForce', 'brakingSmootness', 'trailBraking',
    'turnInTiming', 'turnInSharpness', 'steeringSmootness', 'steeringPrecision',
    'lineChoice', 'lineConsistency', 'lineOptimality', 'lineRisk',
    'carrySpeed', 'exitPriority', 'speedConsistency', 'speedOptimality',
    'riskTolerance', 'adaptability', 'confidence', 'efficiency'
  ];
  
  if (requiredDimensions.length !== 20) {
    errors.push('Internal error: Fingerprint should have exactly 20 dimensions');
  }
  
  for (const dimension of requiredDimensions) {
    if (!(dimension in fingerprint)) {
      errors.push(`fingerprint missing required dimension: ${dimension}`);
      continue;
    }
    
    const value = fingerprint[dimension];
    if (typeof value !== 'number') {
      errors.push(`fingerprint.${dimension} must be a number`);
    } else if (value < 0 || value > 1) {
      errors.push(`fingerprint.${dimension} must be between 0 and 1, got ${value}`);
    }
  }
}

module.exports = {
  validateCornerTimeline,
  validatePhaseWindow,
  validateTelemetryRanges
};
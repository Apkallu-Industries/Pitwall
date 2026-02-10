/**
 * Schema validation for telemetry:corners payload
 * Used at router boundary to ensure payload integrity
 */

function validateCornerPayload(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object') {
    errors.push('Payload must be an object');
    return { valid: false, errors };
  }

  // Required fields
  if (!payload.sessionId || typeof payload.sessionId !== 'string') {
    errors.push('sessionId must be a non-empty string');
  }

  if (typeof payload.lapNumber !== 'number' || payload.lapNumber < 1) {
    errors.push('lapNumber must be a positive integer');
  }

  if (!Array.isArray(payload.corners)) {
    errors.push('corners must be an array');
  } else {
    // Validate each corner object
    payload.corners.forEach((corner, idx) => {
      if (!corner || typeof corner !== 'object') {
        errors.push(`corners[${idx}] must be an object`);
        return;
      }

      const requiredFields = ['id', 'name', 'timeMs', 'entrySpeed', 'apexSpeed', 'exitSpeed', 'score'];
      requiredFields.forEach(field => {
        if (corner[field] === undefined || corner[field] === null) {
          errors.push(`corners[${idx}].${field} is required`);
        }
      });

      // Type checks
      if (typeof corner.id !== 'string') {
        errors.push(`corners[${idx}].id must be a string`);
      }

      if (typeof corner.name !== 'string') {
        errors.push(`corners[${idx}].name must be a string`);
      }

      ['timeMs', 'entrySpeed', 'apexSpeed', 'exitSpeed', 'score'].forEach(field => {
        if (typeof corner[field] !== 'number') {
          errors.push(`corners[${idx}].${field} must be a number`);
        }
      });

      // Optional fields with type checks
      if (corner.deltaMs !== undefined && corner.deltaMs !== null && typeof corner.deltaMs !== 'number') {
        errors.push(`corners[${idx}].deltaMs must be a number or null`);
      }

      if (corner.brakingStartPct !== undefined && corner.brakingStartPct !== null && typeof corner.brakingStartPct !== 'number') {
        errors.push(`corners[${idx}].brakingStartPct must be a number or null`);
      }

      if (corner.throttleOnPct !== undefined && corner.throttleOnPct !== null && typeof corner.throttleOnPct !== 'number') {
        errors.push(`corners[${idx}].throttleOnPct must be a number or null`);
      }

      // Range validation
      if (corner.score < 0 || corner.score > 100) {
        errors.push(`corners[${idx}].score must be between 0 and 100`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    version: '1.0.0'
  };
}

module.exports = {
  validateCornerPayload,
};

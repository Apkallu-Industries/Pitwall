/**
 * Setup Validator & Engineering Logic Shield
 * Enforces "Cathedral-grade" standards on AI-generated setup reports.
 */

import { CANONICAL_UNITS } from '../assets/setup/setup-constants.js';

/**
 * Validates a setup configuration object against schema and logic rules.
 * @param {object} config - The JSON configuration block to validate (configurations[idx])
 * @returns {object} - { valid: boolean, errors: string[], warnings: string[] }
 */
export function validateSetupConfig(config) {
  const errors = [];
  const warnings = [];

  // 1. Regex Definitions (Tightened)
  const REGEX = {
    SPRINGS: /^[0-9]+(\.[0-9]+)? N\/mm$/,
    TOE: /^[+-][0-9]+(\.[0-9]+)? deg$/,
    CAMBER: /^[+-][0-9]+(\.[0-9]+)? deg$/,
    ARB: /^[+-][0-9]+ clicks$/,
    AERO: /^[+-][0-9]+ clicks$/,
    PRESSURE: /^[0-9]+(\.[0-9]+)? PSI$/,
    RIDE_HEIGHT: /^[0-9]+(\.[0-9]+)? mm$/,
    PERCENTAGE: /^[0-9]+(\.[0-9]+)?%$/
  };

  // 2. Unit Shield Checks
  if (config.suspension?.springs) {
    ['front', 'rear'].forEach(axle => {
      const val = config.suspension.springs[axle];
      if (!val.match(REGEX.SPRINGS)) errors.push(`Springs error: "${val}" (Expected: "XX N/mm")`);
    });
  }

  if (config.suspension?.arbs) {
    ['front', 'rear'].forEach(axle => {
      const val = config.suspension.arbs[axle];
      if (!val.match(REGEX.ARB)) errors.push(`ARB error: "${val}" (Expected signed value: "+X clicks" or "-X clicks")`);
    });
  }

  if (config.suspension?.toe) {
    ['front', 'rear'].forEach(axle => {
      const val = config.suspension.toe[axle];
      if (!val.match(REGEX.TOE)) errors.push(`Toe error: "${val}" (Expected signed value: "+0.XX deg")`);
    });
  }

  if (config.tires?.pressures) {
    ['fl', 'fr', 'rl', 'rr'].forEach(corner => {
      const val = config.tires.pressures[corner];
      if (!val.match(REGEX.PRESSURE)) errors.push(`Pressure error: "${val}" (Expected: "XX.X PSI")`);
    });
  }

  // 3. Engineering Logic Shield (Refined)
  const text = (config.description + ' ' + (config.tradeoffs || []).join(' ')).toLowerCase();

  // Aero Shield
  if ((text.includes('reduce') || text.includes('decrease')) && 
      (text.includes('wing') || text.includes('aero')) && 
      (text.includes('increase') || text.includes('more')) && 
      (text.includes('downforce') || text.includes('grip'))) {
    errors.push("LOGIC ERROR: Reducing wing angle cannot describe increasing downforce/grip.");
  }

  // Mechanical Shield
  if (config.suspension?.springs) {
    if (text.includes('soften front') && text.includes('sharper turn-in')) {
      warnings.push("LOGIC WARNING: Softening front increases mechanical grip but may slow response. Rationale describes sharper turn-in.");
    }
    if (text.includes('stiffen front') && (text.includes('quicker response') || text.includes('more understeer'))) {
      // This is generally correct, but let's watch for contradictions
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Sanitizes and normalizes values to standard units.
 */
export function normalizeSetupValue(val, targetUnit) {
  if (typeof val === 'number') return `${val} ${targetUnit}`;
  if (typeof val !== 'string') return `0 ${targetUnit}`;
  
  // If no unit, add it
  if (!val.match(/[a-zA-Z]/)) {
    return `${val} ${targetUnit}`;
  }
  
  // Replace incorrect units
  const cleaned = val.replace(/kgf\/mm|N\/m|bar|psi/gi, targetUnit);
  return cleaned;
}

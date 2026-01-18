/**
 * PMR Setup Parameter Mapper
 * Maps AI-generated setup recommendations to PMR's .vset XML parameter format
 */

/**
 * Parameter mapping from friendly names to PMR XML parameter names
 */
const PARAMETER_MAP = {
  // Tires & Chassis
  'tires.pressures.fl': 'FL-tire-pressure',
  'tires.pressures.fr': 'FR-tire-pressure',
  'tires.pressures.rl': 'RL-tire-pressure',
  'tires.pressures.rr': 'RR-tire-pressure',
  'tires.compound': null, // Handled via tire-choice
  
  // Suspension - Camber
  'suspension.camber.front': ['FL-camber', 'FR-camber'],
  'suspension.camber.rear': ['RL-camber', 'RR-camber'],
  
  // Suspension - Toe
  'suspension.toe.front': ['FL-toe', 'FR-toe'],
  'suspension.toe.rear': ['RL-toe', 'RR-toe'],
  
  // Suspension - Ride Height
  'suspension.rideHeight.front': null, // Calculated from spring platform
  'suspension.rideHeight.rear': null,
  
  // Suspension - Springs
  'suspension.springs.front': ['FL-spring-rate', 'FR-spring-rate'],
  'suspension.springs.rear': ['RL-spring-rate', 'RR-spring-rate'],
  
  // Suspension - Anti-Roll Bars
  'suspension.arbs.front': 'F-antirollbar',
  'suspension.arbs.rear': 'R-antirollbar',
  
  // Dampers
  'dampers.bump.front': ['FL-slow-bump', 'FR-slow-bump'],
  'dampers.bump.rear': ['RL-slow-bump', 'RR-slow-bump'],
  'dampers.rebound.front': ['FL-slow-rebound', 'FR-slow-rebound'],
  'dampers.rebound.rear': ['RL-slow-rebound', 'RR-slow-rebound'],
  'dampers.fastBump.front': ['FL-fast-bump', 'FR-fast-bump'],
  'dampers.fastBump.rear': ['RL-fast-bump', 'RR-fast-bump'],
  'dampers.fastRebound.front': ['FL-fast-rebound', 'FR-fast-rebound'],
  'dampers.fastRebound.rear': ['RL-fast-rebound', 'RR-fast-rebound'],
  
  // Aero
  'aero.frontWing': 'FW-downforce-scale',
  'aero.rearWing': 'R-wing-angle',
  'aero.rearWingScale': 'RW-downforce-scale',
  
  // Differential
  'differential.preload': 'diff-preload',
  'differential.power': 'diff-ramp-power',
  'differential.coast': 'diff-ramp-coast',
  'differential.clutches': 'diff-clutches',
  
  // Brakes
  'brakes.balance': 'brake-bias',
  'brakes.pressure': 'brake-pressure',
  
  // Transmission
  'transmission.finalDrive': 'final-drive',
  
  // Electronics
  'electronics.tc': 'tractionControl',
  'electronics.abs': 'abs'
};

/**
 * Value conversion functions
 */
const VALUE_CONVERTERS = {
  // Tire pressure: PSI to Pascals (PMR uses Pascals)
  tirePressure: (psi) => {
    const pascals = psi * 6894.76;
    return Math.round(pascals);
  },
  
  // Spring rate: Cathedral N/mm to PMR N/m
  springRate: (nmm) => {
    return Math.round(nmm * 1000);
  },

  
  // Camber: degrees (negative)
  camber: (degrees) => {
    return parseFloat(degrees);
  },
  
  // Toe: degrees (can be positive or negative)
  toe: (degrees) => {
    return parseFloat(degrees);
  },
  
  // ARB: clicks to N/m (approximate conversion)
  arb: (clicks, baseValue = 70000) => {
    // Each click is approximately 5000 N/m
    return baseValue + (clicks * 5000);
  },
  
  // Dampers: Direct N/m values
  damper: (value) => {
    return Math.round(value);
  },
  
  // Brake bias: percentage to decimal (0.0-1.0)
  brakeBias: (percentage) => {
    return parseFloat((percentage / 100).toFixed(4));
  },
  
  // Percentage values (0-100)
  percentage: (value) => {
    return Math.round(value);
  }
};

/**
 * Parse AI setup parameter string (e.g., "22.2 PSI", "-1.2 deg", "135 N/mm", "135 kgf/mm")
 * @param {string} value - Value string from AI
 * @returns {number} Parsed numeric value
 */
function parseSetupValue(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return 0;
  
  // Normalized unit handling
  const lowerValue = value.toLowerCase();
  
  // Extract number
  const numMatch = value.match(/[-+]?[0-9]*\.?[0-9]+/);
  if (!numMatch) return 0;
  return parseFloat(numMatch[0]);
}


export class PMRSetupMapper {
  /**
   * Main entry point for Cathedral Platform
   */
  static mapToNative(config) {
    const parameters = this.mapToParameters(config);
    return {
      version: 1,
      parameters: parameters
    };
  }


  /**
   * Map AI setup to PMR parameters
   * @param {object} aiSetup - AI-generated setup object
   * @returns {object} PMR parameter object
   */
  static mapToParameters(aiSetup) {
    const pmrParams = {};

  
  // Tires
  if (aiSetup.tires?.pressures) {
    const pressures = aiSetup.tires.pressures;
    pmrParams['FL-tire-pressure'] = VALUE_CONVERTERS.tirePressure(parseSetupValue(pressures.fl));
    pmrParams['FR-tire-pressure'] = VALUE_CONVERTERS.tirePressure(parseSetupValue(pressures.fr));
    pmrParams['RL-tire-pressure'] = VALUE_CONVERTERS.tirePressure(parseSetupValue(pressures.rl));
    pmrParams['RR-tire-pressure'] = VALUE_CONVERTERS.tirePressure(parseSetupValue(pressures.rr));
  }
  
  // Suspension - Camber
  if (aiSetup.suspension?.camber) {
    const camber = aiSetup.suspension.camber;
    const frontCamber = VALUE_CONVERTERS.camber(parseSetupValue(camber.front));
    const rearCamber = VALUE_CONVERTERS.camber(parseSetupValue(camber.rear));
    pmrParams['FL-camber'] = frontCamber;
    pmrParams['FR-camber'] = frontCamber;
    pmrParams['RL-camber'] = rearCamber;
    pmrParams['RR-camber'] = rearCamber;
  }
  
  // Suspension - Toe
  if (aiSetup.suspension?.toe) {
    const toe = aiSetup.suspension.toe;
    const frontToe = VALUE_CONVERTERS.toe(parseSetupValue(toe.front));
    const rearToe = VALUE_CONVERTERS.toe(parseSetupValue(toe.rear));
    pmrParams['FL-toe'] = frontToe;
    pmrParams['FR-toe'] = frontToe;
    pmrParams['RL-toe'] = rearToe;
    pmrParams['RR-toe'] = rearToe;
  }
  
  // Suspension - Springs
  if (aiSetup.suspension?.springs) {
    const springs = aiSetup.suspension.springs;
    const frontSpring = VALUE_CONVERTERS.springRate(parseSetupValue(springs.front));
    const rearSpring = VALUE_CONVERTERS.springRate(parseSetupValue(springs.rear));
    pmrParams['FL-spring-rate'] = frontSpring;
    pmrParams['FR-spring-rate'] = frontSpring;
    pmrParams['RL-spring-rate'] = rearSpring;
    pmrParams['RR-spring-rate'] = rearSpring;
  }
  
  // Suspension - ARBs
  if (aiSetup.suspension?.arbs) {
    const arbs = aiSetup.suspension.arbs;
    pmrParams['F-antirollbar'] = VALUE_CONVERTERS.arb(parseSetupValue(arbs.front), 70000);
    pmrParams['R-antirollbar'] = VALUE_CONVERTERS.arb(parseSetupValue(arbs.rear), 40000);
  }
  
  // Dampers - Slow Bump
  if (aiSetup.dampers?.slowBump) {
    const slowBump = aiSetup.dampers.slowBump;
    pmrParams['FL-slow-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(slowBump.front || slowBump.frontLeft || 16000));
    pmrParams['FR-slow-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(slowBump.front || slowBump.frontRight || 16000));
    pmrParams['RL-slow-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(slowBump.rear || slowBump.rearLeft || 16000));
    pmrParams['RR-slow-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(slowBump.rear || slowBump.rearRight || 16000));
  }
  
  // Dampers - Fast Bump
  if (aiSetup.dampers?.fastBump) {
    const fastBump = aiSetup.dampers.fastBump;
    pmrParams['FL-fast-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(fastBump.front || fastBump.frontLeft || 7500));
    pmrParams['FR-fast-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(fastBump.front || fastBump.frontRight || 7500));
    pmrParams['RL-fast-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(fastBump.rear || fastBump.rearLeft || 7000));
    pmrParams['RR-fast-bump'] = VALUE_CONVERTERS.damper(parseSetupValue(fastBump.rear || fastBump.rearRight || 7000));
  }
  
  // Dampers - Slow Rebound
  if (aiSetup.dampers?.slowRebound) {
    const slowRebound = aiSetup.dampers.slowRebound;
    pmrParams['FL-slow-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(slowRebound.front || slowRebound.frontLeft || 16000));
    pmrParams['FR-slow-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(slowRebound.front || slowRebound.frontRight || 16000));
    pmrParams['RL-slow-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(slowRebound.rear || slowRebound.rearLeft || 15000));
    pmrParams['RR-slow-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(slowRebound.rear || slowRebound.rearRight || 15000));
  }
  
  // Dampers - Fast Rebound
  if (aiSetup.dampers?.fastRebound) {
    const fastRebound = aiSetup.dampers.fastRebound;
    pmrParams['FL-fast-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(fastRebound.front || fastRebound.frontLeft || 8000));
    pmrParams['FR-fast-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(fastRebound.front || fastRebound.frontRight || 8000));
    pmrParams['RL-fast-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(fastRebound.rear || fastRebound.rearLeft || 8000));
    pmrParams['RR-fast-rebound'] = VALUE_CONVERTERS.damper(parseSetupValue(fastRebound.rear || fastRebound.rearRight || 8000));
  }
  
  // Bumpstops - Size
  if (aiSetup.bumpstops?.size) {
    const size = aiSetup.bumpstops.size;
    pmrParams['FL-bumpstop-size'] = parseSetupValue(size.frontLeft || size.front || 0.01);
    pmrParams['FR-bumpstop-size'] = parseSetupValue(size.frontRight || size.front || 0.01);
    pmrParams['RL-bumpstop-size'] = parseSetupValue(size.rearLeft || size.rear || 0.015);
    pmrParams['RR-bumpstop-size'] = parseSetupValue(size.rearRight || size.rear || 0.015);
  }
  
  // Bumpstops - Stiffness
  if (aiSetup.bumpstops?.stiffness) {
    const stiffness = aiSetup.bumpstops.stiffness;
    pmrParams['FL-bumpstop-stiffness'] = VALUE_CONVERTERS.damper(parseSetupValue(stiffness.front || stiffness.frontLeft || 300000));
    pmrParams['FR-bumpstop-stiffness'] = VALUE_CONVERTERS.damper(parseSetupValue(stiffness.front || stiffness.frontRight || 300000));
    pmrParams['RL-bumpstop-stiffness'] = VALUE_CONVERTERS.damper(parseSetupValue(stiffness.rear || stiffness.rearLeft || 200000));
    pmrParams['RR-bumpstop-stiffness'] = VALUE_CONVERTERS.damper(parseSetupValue(stiffness.rear || stiffness.rearRight || 200000));
  }
  
  // Differential
  if (aiSetup.differential) {
    if (aiSetup.differential.preload) {
      pmrParams['diff-preload'] = parseSetupValue(aiSetup.differential.preload);
    }
    if (aiSetup.differential.power) {
      pmrParams['diff-ramp-power'] = VALUE_CONVERTERS.percentage(parseSetupValue(aiSetup.differential.power));
    }
    if (aiSetup.differential.coast) {
      pmrParams['diff-ramp-coast'] = VALUE_CONVERTERS.percentage(parseSetupValue(aiSetup.differential.coast));
    }
  }
  
  // Brakes
  if (aiSetup.brakes?.balance) {
    pmrParams['brake-bias'] = VALUE_CONVERTERS.brakeBias(parseSetupValue(aiSetup.brakes.balance));
  }
  
  // Aero
  if (aiSetup.aero) {
    if (aiSetup.aero.rearWing) {
      pmrParams['R-wing-angle'] = parseSetupValue(aiSetup.aero.rearWing);
    }
    if (aiSetup.aero.frontWing !== undefined) {
      pmrParams['FW-downforce-scale'] = parseSetupValue(aiSetup.aero.frontWing) / 100 || 1.0;
    }
    if (aiSetup.aero.rearWingScale !== undefined) {
      pmrParams['RW-downforce-scale'] = parseSetupValue(aiSetup.aero.rearWingScale) / 100 || 1.0;
    }
  }
  
    return pmrParams;
  }

  /**
   * Get default PMR parameters (baseline values from existing Maserati MC12 GT1 setup)
   * COMPLETE 151-parameter template - ensures AI generates comprehensive recommendations
   * @returns {object} Default parameter object
   */
  static getDefaultParameters() {
    return {
      // FFB Settings (preserved from template)

    'ffb-rack-stiffness': 6000000,
    'ffb-tierod-stiffness': 30000000,
    'ffb-base-rack': 0.9999999776482582,
    'ffb-smoothing': 0.10000000149011612,
    'ffb-brake-boost': 0,
    'ffb-eq-hi-d': 0,
    'ffb-deep-gain': 0.9999999776482582,
    'ffb-eq-level-md': 1.0000000149011612,
    'ffb-low-force-boost': 0,
    'ffb-Mz-boost': -5.960464477539063e-08,
    'ffb-eq-level-hi': 1.0000000149011612,
    'ffb-tierod-damping': 300000,
    'ffb-eq-freq-md_hi': 100,
    'ffb-friction-boost': 6.51925802230835e-09,
    'ffb-load-boost': 0,
    'ffb-eq-hi-k': 10000,
    'ffb-detail-boost': 0,
    'ffb-eq-level-lo': 1.0000000149011612,
    'ffb-safety-smoothing': 0.05999999865889549,
    'ffb-bbw-F:d:rps': 0,
    'ffb-eq-freq-lo_md': 10,
    
    // Tire Pressures (Pascals)
    'FL-tire-pressure': 169600,
    'FR-tire-pressure': 169600,
    'RL-tire-pressure': 157000,
    'RR-tire-pressure': 157000,
    'FL-tire-choice': -1,
    'FR-tire-choice': -1,
    'RL-tire-choice': -1,
    'RR-tire-choice': -1,
    
    // Camber (degrees)
    'FL-camber': -3.3999999910593033,
    'FR-camber': -3.3999999910593033,
    'RL-camber': -2.799999989569187,
    'RR-camber': -2.799999989569187,
    
    // Toe (degrees)
    'FL-toe': -0.09999999403953552,
    'FR-toe': -0.09999999403953552,
    'RL-toe': 0.10000000894069672,
    'RR-toe': 0.10000000894069672,
    
    // Caster (front only)
    'FL-caster': 0,
    'FR-caster': 0,
    'FL-caster-adjuster': 0.019999999552965164,
    'FR-caster-adjuster': 0.019999999552965164,
    
    // KPI Adjusters
    'FL-kpi-adjuster': 0,
    'FR-kpi-adjuster': 0,
    
    // Springs (N/m)
    'FL-spring-rate': 250000,
    'FR-spring-rate': 250000,
    'RL-spring-rate': 250000,
    'RR-spring-rate': 250000,
    'FL-spring-platform': 0.003000002237968147,
    'FR-spring-platform': 0.003000002237968147,
    'RL-spring-platform': 0.005000002332963049,
    'RR-spring-platform': 0.005000002332963049,
    
    // Dampers - Slow Bump (N/m/s)
    'FL-slow-bump': 16000,
    'FR-slow-bump': 16000,
    'RL-slow-bump': 16000,
    'RR-slow-bump': 16000,
    
    // Dampers - Fast Bump (N/m/s)
    'FL-fast-bump': 7500,
    'FR-fast-bump': 7500,
    'RL-fast-bump': 7000,
    'RR-fast-bump': 7000,
    
    // Dampers - Slow Rebound (N/m/s)
    'FL-slow-rebound': 16000,
    'FR-slow-rebound': 16000,
    'RL-slow-rebound': 15000,
    'RR-slow-rebound': 15000,
    
    // Dampers - Fast Rebound (N/m/s)
    'FL-fast-rebound': 8000,
    'FR-fast-rebound': 8000,
    'RL-fast-rebound': 8000,
    'RR-fast-rebound': 8000,
    
    // Bumpstops
    'FL-bumpstop-size': 0.009999999776482582,
    'FR-bumpstop-size': 0.009999999776482582,
    'RL-bumpstop-size': 0.014999999664723873,
    'RR-bumpstop-size': 0.014999999664723873,
    'FL-bumpstop-stiffness': 300000,
    'FR-bumpstop-stiffness': 300000,
    'RL-bumpstop-stiffness': 200000,
    'RR-bumpstop-stiffness': 200000,
    
    // ARBs (N/m)
    'F-antirollbar': 70000,
    'R-antirollbar': 40000,
    
    // Differential
    'diff-preload': 200,
    'diff-ramp-power': 60,
    'diff-ramp-coast': 30,
    'diff-clutches': 6,
    
    // Brakes
    'brake-bias': 0.6099999863654375,
    'brake-pressure': 0.9500000067055225,
    'brake': 0.009999999776482582,
    'input-FL:brake': -1,
    'input-FR:brake': -1,
    'input-RL:brake': -1,
    'input-RR:brake': -1,
    'tweaker-brake-drag-speed': 1,
    
    // Aero
    'R-wing-angle': 3,
    'FW-downforce-scale': 1,
    'RW-downforce-scale': 1,
    'aero-front-stream-x': 0,
    'aero-front-stream-y': 0,
    'aero-front-stream-z': 0,
    
    // Transmission
    'final-drive': 9,
    'gear-install-gearbox-1': 0,
    'gear-install-gearbox-2': 2,
    'gear-install-gearbox-3': 5,
    'gear-install-gearbox-4': 8,
    'gear-install-gearbox-5': 12,
    'gear-install-gearbox-6': 14,
    'gear-install-gearbox-R': 0,
    'gear-install-gearbox-N': 0,
    
    // Electronics
    'tractionControl': 0,
    'abs': 0,
    
    // Fuel
    'fuelLevel': 49.998870849609375,
    'ice-fuel-capacity': 75.51000213623047,
    'ice-fuel-remaining': 37.755001068115234,
    
    // Steering & Control
    'steering': 0,
    'rack-steering-rate': 1.0000000074505806,
    'tweak-rack-stop': 0.05000000074505806,
    'input-gear': 0,
    'input-raw-throttle': 0,
    'legacy-throttle': 1,
    'legacy-clutch': 0,
    
    // Starter
    'starter-floor-rpm': 400,
    'starter-idle': 1500,
    'starter-torque': 70,
    
    // Physics
    'restitution-base': 0,
    'restitution-angular': 0,
    
    // Session State
    'scoring-lap-proportion': 0,
    
    // Game State - Air Temperature (Kelvin)
    'game-FL-air-temperature': 295,
    'game-FR-air-temperature': 295,
    'game-RL-air-temperature': 295,
    'game-RR-air-temperature': 295,
    
    // Game State - Tread Temperature (Kelvin)
    'game-FL-tread-temperature': 378,
    'game-FR-tread-temperature': 378,
    'game-RL-tread-temperature': 378,
    'game-RR-tread-temperature': 378,
    
    // Game State - Carcass Temperature (Kelvin)
    'game-FL-carcass-temperature': 378,
    'game-FR-carcass-temperature': 378,
    'game-RL-carcass-temperature': 378,
    'game-RR-carcass-temperature': 378,
    
    // Game State - Tread Wear
    'game-FL-tread-wear': 1,
    'game-FR-tread-wear': 1,
    'game-RL-tread-wear': 1,
    'game-RR-tread-wear': 1,
    'game-FL-tread-L-wear': 0,
    'game-FL-tread-C-wear': 0,
    'game-FL-tread-R-wear': 0,
    'game-FR-tread-L-wear': 0,
    'game-FR-tread-C-wear': 0,
    'game-FR-tread-R-wear': 0,
    'game-RL-tread-L-wear': 0,
    'game-RL-tread-C-wear': 0,
    'game-RL-tread-R-wear': 0,
    'game-RR-tread-L-wear': 0,
    'game-RR-tread-C-wear': 0,
    'game-RR-tread-R-wear': 0
  };
  }
}


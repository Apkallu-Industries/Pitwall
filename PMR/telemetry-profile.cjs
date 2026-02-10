// PMR Telemetry Profile (Sovereign Format)
// Mapping of PMR telemetry fields to internal unified names
module.exports = {
  id: 'pmr',
  ui: {
    primaryColor: '#f59e0b',
    displayName: 'Project Motor Racing'
  },
  
  // Core vehicle dynamics
  speed: { path: 'chassis.forwardSpeed', scale: 3.6, fallback: 'general.estLinearSpeed' },
  rpm: { path: 'drivetrain.engineRPM' },
  gear: { path: 'input.gear' },
  throttle: { path: 'input.accelerator' },
  brake: { path: 'input.brake' },
  clutch: { path: 'input.clutch' },
  steering: { path: 'input.steering' },
  
  // Tire information - Structured for PmrLiveDashboard.jsx
  tireTemps: {
    fl: { 
      temperature: { path: 'wheels[0].temperatures.tread.y', fallback: 'wheels[0].temperatures.carcass' },
      pressure: { path: 'wheels[0].pressure' }
    },
    fr: { 
      temperature: { path: 'wheels[1].temperatures.tread.y', fallback: 'wheels[1].temperatures.carcass' },
      pressure: { path: 'wheels[1].pressure' }
    },
    rl: { 
      temperature: { path: 'wheels[2].temperatures.tread.y', fallback: 'wheels[2].temperatures.carcass' },
      pressure: { path: 'wheels[3].pressure' } // Corrected map rr to wheels[3]
    },
    rr: { 
      temperature: { path: 'wheels[3].temperatures.tread.y', fallback: 'wheels[3].temperatures.carcass' },
      pressure: { path: 'wheels[3].pressure' }
    }
  },

  // Redundant fields for backward compatibility or simple widgets
  tirePressures: {
    fl: { path: 'wheels[0].pressure' },
    fr: { path: 'wheels[1].pressure' },
    rl: { path: 'wheels[2].pressure' },
    rr: { path: 'wheels[3].pressure' }
  },

  brakeTemps: {
    fl: { path: 'wheels[0].temperatures.brake' },
    fr: { path: 'wheels[1].temperatures.brake' },
    rl: { path: 'wheels[2].temperatures.brake' },
    rr: { path: 'wheels[3].temperatures.brake' }
  },
  
  wheelSlip: {
    fl: { path: 'wheels[0].slipRatio' },
    fr: { path: 'wheels[1].slipRatio' },
    rl: { path: 'wheels[2].slipRatio' },
    rr: { path: 'wheels[3].slipRatio' }
  },
  
  // G‑forces
  gForce: {
    lat: { path: 'chassis.accelerationLS.x' },
    long: { path: 'chassis.accelerationLS.z' },
    vert: { path: 'chassis.accelerationLS.y' }
  },
  
  // Fuel
  fuelLevel: { path: 'drivetrain.fuelRemaining' },
  
  // Vehicle setup
  brakeBias: { path: 'setup.brakeBias' },
  abs: { path: 'general.absActive' },
  
  // Lap & Session metrics
  lap: {
    lapDistance: { path: 'participant.lapProgress', scale: 100 },
    currentLapTime: { path: 'participant.currentLapTime', scale: 1000 }, // ms
    bestLapTime: { path: 'participant.bestLapTime', scale: 1000 },    // ms
    lapNumber: { path: 'participant.currentLap' }
  },
  
  // Suspension - Structured for SuspensionWidget.jsx
  suspension: {
    compression: {
      fl: { path: 'wheels[0].damperVelocity' },
      fr: { path: 'wheels[1].damperVelocity' },
      rl: { path: 'wheels[2].damperVelocity' },
      rr: { path: 'wheels[3].damperVelocity' }
    },
    rebound: {
      fl: { path: 'wheels[0].damperVelocity', scale: -1 }, // Rebound is usually -ve speed
      fr: { path: 'wheels[1].damperVelocity', scale: -1 },
      rl: { path: 'wheels[2].damperVelocity', scale: -1 },
      rr: { path: 'wheels[3].damperVelocity', scale: -1 }
    },
    travel: {
      fl: { path: 'wheels[0].springStrain' },
      fr: { path: 'wheels[1].springStrain' },
      rl: { path: 'wheels[2].springStrain' },
      rr: { path: 'wheels[3].springStrain' }
    }
  },

  // Steering Dynamics
  steeringRate: { path: 'general.steeringWheelAngleRate', fallback: 'input.steeringRate' },

  // Additional telemetry
  engineTemp: { path: 'drivetrain.engineTemp' },
  oilTemp: { path: 'drivetrain.oilTemp' }
};



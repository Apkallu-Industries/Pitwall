// iRacing Telemetry Profile (Sovereign Format)
// Mapping of iRacing telemetry fields to internal unified names
module.exports = {
  id: 'iracing',
  ui: {
    primaryColor: '#2563eb', // Blue-600
    displayName: 'iRacing'
  },
  
  // Core vehicle dynamics
  speed: { path: 'Speed', scale: 3.6 },
  rpm: { path: 'RPM' },
  gear: { path: 'Gear' },
  throttle: { path: 'Throttle' },
  brake: { path: 'Brake' },
  clutch: { path: 'Clutch' },
  steering: { path: 'SteeringWheelAngle' },
  
  // AXIS / MoTeC Required Channels
  "Wheel Speed FL": { path: 'LFwheelSpin', scale: 3.6 }, // Converting rad/s to km/h usually requires tire radius, but scale 3.6 is a placeholder or for m/s
  "Wheel Speed FR": { path: 'RFwheelSpin', scale: 3.6 },
  "Wheel Speed RL": { path: 'LRwheelSpin', scale: 3.6 },
  "Wheel Speed RR": { path: 'RRwheelSpin', scale: 3.6 },
  
  "Susp Pos FL": { path: 'LFshockDefl', scale: 1000 }, // m to mm
  "Susp Pos FR": { path: 'RFshockDefl', scale: 1000 },
  "Susp Pos RL": { path: 'LRshockDefl', scale: 1000 },
  "Susp Pos RR": { path: 'RRshockDefl', scale: 1000 },

  "G Force Lat": { path: 'LatAccel' },
  "G Force Long": { path: 'LongAccel' },
  "G Force Vert": { path: 'VertAccel' },

  "Throttle Pos": { path: 'Throttle', scale: 100 },
  "Brake Pos": { path: 'Brake', scale: 100 },
  "Steering Angle": { path: 'SteeringWheelAngle' },

  // Tire information
  tireTemps: {
    fl: { path: 'LFtempCL' },
    fr: { path: 'RFtempCL' },
    rl: { path: 'LRtempCL' },
    rr: { path: 'RRtempCL' }
  },
  
  wheelSlip: {
    fl: { path: 'LFwheelSpin' },
    fr: { path: 'RFwheelSpin' },
    rl: { path: 'LRwheelSpin' },
    rr: { path: 'RRwheelSpin' }
  },
  
  // Fuel
  fuelLevel: { path: 'FuelLevel' },
  
  // Vehicle setup
  brakeBias: { path: 'dcBrakeBias' },
  abs: { path: 'dcABS' },
  
  // Lap metrics
  lapDistance: { path: 'LapDistPct', scale: 100 },
  lapTime: { path: 'LapCurrentLapTime' },
  
  // Additional telemetry
  engineTemp: { path: 'WaterTemp' },
  oilTemp: { path: 'OilTemp' }
};

// PMR/profiles/pmr-profile.cjs
// Sovereign Telemetry Profile for Project Motor Racing
// Defines the contract between raw UDP data and the DDRE Golden Path.

const { findPmrCarByTelemetryName } = require('../adapter/pmr-cars.cjs');

const pmrProfile = {
  id: 'pmr',
  name: 'Project Motor Racing',
  version: '1.0.0',
  
  // 🎯 Field Mapping Rules
  mappings: {
    // Core Physics
    speed: { path: 'chassis.forwardSpeed', scale: 3.6, fallback: 'general.estLinearSpeed' },
    rpm: { path: 'drivetrain.engineRPM' },
    gear: { path: 'input.gear' },
    throttle: { path: 'input.accelerator' },
    brake: { path: 'input.brake' },
    clutch: { path: 'input.clutch' },
    steering: { path: 'input.steering' },
    
    // G-Forces
    g: {
      lat: { path: 'chassis.accelerationLS.x' },
      long: { path: 'chassis.accelerationLS.z' },
      vert: { path: 'chassis.accelerationLS.y' }
    },
    
    // Tires
    tires: {
      useWheelIndex: true, // PMR uses LF, RF, LR, RR index (0,1,2,3)
      paths: {
        pressure: 'pressure',
        temp: { path: 'temperatures.tread.y', fallback: 'temperatures.carcass' },
        brakeTemp: 'temperatures.brake'
      }
    },
    
    // Fuel & Energy
    fuel: { path: 'drivetrain.fuelRemaining' },
    battery: { path: 'drivetrain.batteryRemaining' },
  },
  
  // 🎨 UI Configuration Metadata
  ui: {
    dashboard: '@pmr/ui/PmrLiveDashboard.jsx',
    theme: {
      primary: '#f59e0b', // Amber-500
      accent: '#d97706',
    },
    gauges: {
      speedUnit: 'km/h',
      maxRpm: 9000,
      redline: 8500,
    }
  },
  
  // 🧬 Normalization Functions
  normalize: (telemetry = {}, participant = {}, raceInfo = {}) => {
    // Profile-level shaping: car metadata, UI hints, fuel, tyres.
    const carName = participant.vehicleName || telemetry.session?.carName;
    const carMeta = carName ? findPmrCarByTelemetryName(carName) : null;

    const rpmMax = carMeta?.redline || telemetry.carMeta?.redline || 9000;

    const fuelRemaining = telemetry.signals?.hybrid?.batteryState ?? telemetry.carState?.fuelRemaining ?? telemetry.drivetrain?.fuelRemaining;
    const fuelPerLap = telemetry.drivetrain?.fuelPerLap;
    const lapsRemaining = (fuelRemaining && fuelPerLap) ? fuelRemaining / fuelPerLap : null;

    const tyres = telemetry.signals?.tyres || {};

    return {
      carMeta: carMeta ? {
        drivetrain: carMeta.drivetrain,
        redline: carMeta.redline,
        fuelCapacityL: carMeta.fuelCapacityL,
        tyreCompound: carMeta.defaultCompound || carMeta.tyreCompound,
        tyreSize: carMeta.tyreSize,
        aeroProfile: carMeta.aeroProfile,
        carClass: carMeta.carClass
      } : undefined,

      uiHints: {
        rpmMax,
        rpmRed: rpmMax ? rpmMax * 0.94 : undefined,
        speedUnit: 'km/h',
        tyreTargets: carMeta?.tyreTargets || null
      },

      fuel: {
        remainingL: fuelRemaining ?? null,
        perLap: fuelPerLap ?? null,
        lapsRemaining
      },

      tyres: {
        compound: carMeta?.defaultCompound || carMeta?.tyreCompound || null,
        pressures: ['LF','RF','LR','RR'].map((k, idx) => tyres?.[k]?.press ?? tyres?.[k]?.pressure ?? null)
      }
    };
  }
};

module.exports = pmrProfile;

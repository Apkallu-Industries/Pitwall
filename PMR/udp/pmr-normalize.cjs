// backend/telemetry/udp/pmr-normalize.js
// Normalizes PMR telemetry data to DDRE's universal format
// Ported to CommonJS

const { findPmrCarByTelemetryName } = require('./pmr-cars.cjs');

/**
 * Convert PMR telemetry to DDRE normalized format
 * @param {Object} telemetry - Parsed telemetry packet from decodeTelemetryPacket
 * @param {Object} participant - Participant data from decodeParticipant
 * @param {Object} raceInfo - Race info from decodeRaceInfo
 * @returns {Object} - Normalized telemetry matching DDRE schema
 */
function normalizePMRTelemetry(telemetry, participant = {}, raceInfo = {}) {
  const drivetrain = telemetry?.drivetrain || {};
  const input = telemetry?.input || {};
  const chassis = telemetry?.chassis || {};
  const general = telemetry?.general || {};
  const wheels = telemetry?.wheels || [];
  
  // Calculate speed from chassis or fallback to general
  const speedMs = chassis.forwardSpeed ?? general.estLinearSpeed ?? 0;
  const speedKmh = speedMs * 3.6;
  
  // 🔍 Fuzzy match car name from telemetry to PMR registry
  let carModel = participant?.vehicleName || 'Unknown';
  if (carModel && carModel !== 'Unknown') {
    const matchedCar = findPmrCarByTelemetryName(carModel);
    if (matchedCar) {
      carModel = matchedCar.name;
    }
  }
  
  return {
    game: 'pmr',
    timestamp: Date.now(),
    
    // Core physics (Flattened for TelemetryCalculator and UI charts)
    speed: speedKmh,
    speedMph: speedKmh * 0.621371,
    rpm: drivetrain.engineRPM || 0,
    gear: input.gear || 0,
    throttle: input.accelerator || 0,
    brake: input.brake || 0,
    clutch: input.clutch || 0,
    steering: input.steering || 0,

    // G-Forces (Flattened for TelemetryCalculator)
    g: {
      lat: chassis.accelerationLS?.x || 0,
      long: chassis.accelerationLS?.z || 0,
      vert: chassis.accelerationLS?.y || 0,
    },

    // Fuel (Flattened for TelemetryCalculator)
    fuelLevel: drivetrain.fuelRemaining || 0,
    fuelCapacity: telemetry?.constant?.fuelCapacity || null,

    // Lap & timing
    lap: {
      current: participant?.currentLap || 0,
      total: raceInfo?.isLapCount ? raceInfo.duration : 0,
      currentLapTime: participant?.currentLapTime || 0,
      lastLapTime: participant?.bestLapTime || 0,
      bestLapTime: participant?.bestLapTime || 0,
      sector: participant?.currentSector || 1,
      sectorTimes: participant?.currentSectorTimes || [],
    },
    
    // Session info
    session: {
      type: raceInfo?.session || 'Unknown',
      track: raceInfo?.track || 'Unknown Track',
      trackConfig: raceInfo?.layout || null,
      trackLength: raceInfo?.layoutLength || null,
      timeRemaining: !raceInfo?.isLapCount ? raceInfo?.duration : null,
      timeElapsed: null,
      weather: raceInfo?.weather || 'Clear',
      trackTemp: raceInfo?.trackTempC || null,
      airTemp: raceInfo?.ambientTempC || null,
    },
    
    // Driver info
    driver: {
      name: participant?.driverName || 'Unknown',
      carClass: participant?.vehicleClass || 'Unknown',
      carModel: carModel,
      carNumber: null,
      teamName: null,
    },
    
    // Position & race data
    position: {
      overall: participant?.racePos || null,
      inClass: null,
      totalCars: raceInfo?.numParticipants || null,
    },
    
    // Hybrid System (MGU/ERS)
    hybrid: {
      batteryPct: drivetrain.batteryRemaining || 0,
      motorRpm: drivetrain.motorRPM || 0,
      useRate: drivetrain.batteryUseRate || 0,
      isHybrid: telemetry?.constant?.isHybrid || false,
    },
    
    // Tires (4 wheels: LF, RF, LR, RR)
    tireTemps: wheels.length === 4 ? {
      LF: normalizeTireData(wheels[0]),
      RF: normalizeTireData(wheels[1]),
      LR: normalizeTireData(wheels[2]),
      RR: normalizeTireData(wheels[3]),
      compound: null,
    } : null,
    
    // Suspension (Advanced)
    suspension: telemetry?.suspension ? {
      loads: telemetry.suspension.avgLoads || [],
      loadBias: telemetry.suspension.loadBias || 0,
    } : null,
    
    physics: {
      gForceX: chassis.accelerationLS?.x || 0, 
      gForceY: chassis.accelerationLS?.y || 0,
      gForceZ: chassis.accelerationLS?.z || 0,
      pitch: 0,
      roll: 0,
      yaw: 0,
    },
    
    // Provenance Hook
    provenance: {
      source: 'PMR',
      adapter: 'PmrAdapter',
      version: '1.2.0',
      timestamp: Date.now()
    },
    
    // Flags & penalties
    flags: {
      yellow: (participant?.flags & 0x02) !== 0,
      blue: (participant?.flags & 0x08) !== 0,
      white: (participant?.flags & 0x04) !== 0,
      checkered: (participant?.flags & 0x01) !== 0,
      penalty: participant?.dq || false,
    },
    
    // Pit state
    pit: {
      inPits: participant?.inPits || false,
      inPitLane: participant?.inPits || false,
      limiterOn: drivetrain.speedLimiterActive || false,
      stopCount: 0,
    },
    
    // Engine data (extended)
    engine: {
      rpm: drivetrain.engineRPM || 0,
      revRatio: drivetrain.engineRevRatio || 0,
      torque: drivetrain.engineTorque || 0,
      power: drivetrain.enginePower || 0,
      oilTemp: drivetrain.engineOilTemperature || null,
      coolantTemp: drivetrain.engineCoolantTemperature || null,
      exhaustTemp: drivetrain.exhaustGasTemperature || null,
      oilPressure: drivetrain.engineOilPressure || null,
      turboRPM: drivetrain.engineTurboRPM || 0,
      turboBoost: drivetrain.engineTurboBoostPressure || 0,
    },
    
    // Setup data (if available)
    setup: telemetry?.setup ? {
      brakeBias: telemetry.setup.brakeBias,
      frontARB: telemetry.setup.frontAntiRollStiffness,
      rearARB: telemetry.setup.rearAntiRollStiffness,
      absLevel: telemetry.setup.absLevel,
      tcsLevel: telemetry.setup.tcsLevel,
    } : null,
    
    _raw: {
      telemetry,
      participant,
      raceInfo,
    },
  };
}

function normalizeTireData(wheel) {
  if (!wheel) return null;
  
  const temps = wheel.temperatures || {};
  
  return {
    pressure: wheel.pressure || 0,
    temperature: temps.tread?.y || temps.carcass || 0,
    wear: 0,
    innerTemp: temps.tread?.z || null,
    middleTemp: temps.tread?.y || null,
    outerTemp: temps.tread?.x || null,
    brakeTemp: temps.brake || 0,
    rimTemp: temps.rim || 0,
    internalAirTemp: temps.internalAir || 0,
    
    // Pro Dynamics
    slipRatio: wheel.slipRatio || 0,
    slipAngle: wheel.slipAngle || 0,
    damperVelocity: wheel.damperVelocity || 0,
    springStrain: wheel.springStrain || 0,
    wheelTorque: wheel.wheelTorque || 0,
    angularVelocity: wheel.angularVelocity || 0,
  };
}

module.exports = {
  normalizePMRTelemetry
};

// backend/adapters/pmr/pmr-parser.cjs
// Ported from backend/telemetry/udp/pmr-parser.js

const UDPPacketType = {
  RaceInfo: 0,
  ParticipantRaceState: 1,
  ParticipantVehicleTelemetry: 2,
  SessionStopped: 3,
};

const UDPRaceSessionState = {
  Inactive: 0,
  Active: 1,
  Complete: 2,
};

const WHEEL_STRUCT_SIZE = 124;

function assertReadable(buffer, offset, bytesNeeded, label) {
  if (offset < 0 || offset + bytesNeeded > buffer.length) {
    throw new RangeError(`Cannot read ${label}: need ${bytesNeeded} bytes at offset ${offset}, buffer size ${buffer.length}`);
  }
}

function readU8(buffer, offset) {
  assertReadable(buffer, offset, 1, 'uint8');
  return buffer.readUInt8(offset);
}

function readU16LE(buffer, offset) {
  assertReadable(buffer, offset, 2, 'uint16');
  return buffer.readUInt16LE(offset);
}

function readU32LE(buffer, offset) {
  assertReadable(buffer, offset, 4, 'uint32');
  return buffer.readUInt32LE(offset);
}

function readF32LE(buffer, offset) {
  assertReadable(buffer, offset, 4, 'float32');
  return buffer.readFloatLE(offset);
}

function readDynStr(buffer, offset) {
  const len = readU8(buffer, offset);
  const start = offset + 1;
  assertReadable(buffer, start, len, 'dynamic string');
  const value = buffer.toString('utf8', start, start + len).replace(/\0+$/, '');
  return { value, length: len, nextOffset: start + len };
}

function readFloatList(buffer, offset) {
  const len = readU8(buffer, offset);
  const start = offset + 1;
  const bytes = len * 4;
  assertReadable(buffer, start, bytes, 'float list');
  const values = [];
  for (let i = 0; i < len; i++) {
    values.push(buffer.readFloatLE(start + i * 4));
  }
  return { values, length: len, nextOffset: start + bytes };
}

function decodeRaceInfo(buffer) {
  const packetType = readU8(buffer, 0);
  if (packetType !== UDPPacketType.RaceInfo) {
    throw new Error(`Expected RaceInfo packet, received type ${packetType}`);
  }
  const packetVersion = readU16LE(buffer, 1);
  let offset = 3;

  const track = readDynStr(buffer, offset); offset = track.nextOffset;
  const layout = readDynStr(buffer, offset); offset = layout.nextOffset;
  const season = readDynStr(buffer, offset); offset = season.nextOffset;
  const weather = readDynStr(buffer, offset); offset = weather.nextOffset;
  const session = readDynStr(buffer, offset); offset = session.nextOffset;
  const gameMode = readDynStr(buffer, offset); offset = gameMode.nextOffset;

  const layoutLength = readF32LE(buffer, offset); offset += 4;
  const duration = readF32LE(buffer, offset); offset += 4;
  const overtime = readF32LE(buffer, offset); offset += 4;
  const ambientTempC = readF32LE(buffer, offset); offset += 4;
  const trackTempC = readF32LE(buffer, offset); offset += 4;

  let sessionTimeElapsed = 0;
  let trackGrip = 0;
  if (packetVersion > 1) {
    sessionTimeElapsed = readF32LE(buffer, offset); offset += 4;
    trackGrip = readF32LE(buffer, offset); offset += 4;
  }

  const isLapsRaw = readU8(buffer, offset); offset += 1;

  let sessionIsLaps = isLapsRaw;
  if (packetVersion > 1) {
    sessionIsLaps = readU8(buffer, offset); offset += 1;
  }

  const stateRaw = readU8(buffer, offset); offset += 1;
  const numParticipants = readU8(buffer, offset); offset += 1;

  const state = Object.values(UDPRaceSessionState).includes(stateRaw)
    ? stateRaw
    : UDPRaceSessionState.Inactive;

  return {
    packetType: UDPPacketType.RaceInfo,
    packetVersion,
    track: track.value,
    layout: layout.value,
    season: season.value,
    weather: weather.value,
    session: session.value,
    gameMode: gameMode.value,
    layoutLength,
    duration,
    overtime,
    ambientTempC,
    trackTempC,
    sessionTimeElapsed,
    trackGrip,
    isLapCount: isLapsRaw === 1,
    isLapsRaw,
    sessionIsLaps: sessionIsLaps === 1,
    state,
    numParticipants,
    nextOffset: offset,
  };
}

function decodeParticipant(buffer) {
  const packetType = readU8(buffer, 0);
  if (packetType !== UDPPacketType.ParticipantRaceState) {
    throw new Error(`Expected ParticipantRaceState packet, received type ${packetType}`);
  }
  const packetVersion = readU16LE(buffer, 1);
  let offset = 3;

  const isPlayerRaw = readU8(buffer, offset); offset += 1;
  const vehicleId = buffer.readInt32LE(offset); offset += 4;

  const vehicleName = readDynStr(buffer, offset); offset = vehicleName.nextOffset;
  const driverName = readDynStr(buffer, offset); offset = driverName.nextOffset;
  const liveryId = readDynStr(buffer, offset); offset = liveryId.nextOffset;
  const vehicleClass = readDynStr(buffer, offset); offset = vehicleClass.nextOffset;

  const racePos = buffer.readInt32LE(offset); offset += 4;
  const currentLap = buffer.readInt32LE(offset); offset += 4;
  const currentLapTime = readF32LE(buffer, offset); offset += 4;
  const bestLapTime = readF32LE(buffer, offset); offset += 4;
  const lapProgress = readF32LE(buffer, offset); offset += 4;
  const currentSector = buffer.readInt32LE(offset); offset += 4;

  const currentSectorTimes = readFloatList(buffer, offset); offset = currentSectorTimes.nextOffset;
  const bestSectorTimes = readFloatList(buffer, offset); offset = bestSectorTimes.nextOffset;

  let lastLapTime = 0;
  let lastSectorTimes = [];
  let inPitLane = 0;
  if (packetVersion > 1) {
    lastLapTime = readF32LE(buffer, offset); offset += 4;
    const lastSectors = readFloatList(buffer, offset);
    lastSectorTimes = lastSectors.values;
    offset = lastSectors.nextOffset;
    inPitLane = readU8(buffer, offset); offset += 1;
  } else {
    // In V1, inPits was here
    inPitLane = readU8(buffer, offset); offset += 1;
  }

  const sessionFinished = readU8(buffer, offset); offset += 1;
  const dq = buffer.readInt32LE(offset); offset += 4;
  const flags = readU8(buffer, offset); offset += 1;

  let lapValid = true;
  let tyreCompoundFront = '';
  let tyreCompoundRear = '';
  let aeroDamage = 0;
  let suspensionDamage = 0;
  let engineDamage = 0;

  if (packetVersion > 1) {
    lapValid = readU8(buffer, offset) === 1; offset += 1;
    const compoundF = readDynStr(buffer, offset); tyreCompoundFront = compoundF.value; offset = compoundF.nextOffset;
    const compoundR = readDynStr(buffer, offset); tyreCompoundRear = compoundR.value; offset = compoundR.nextOffset;
    aeroDamage = readF32LE(buffer, offset); offset += 4;
    suspensionDamage = readF32LE(buffer, offset); offset += 4;
    engineDamage = readF32LE(buffer, offset); offset += 4;
  }

  return {
    packetType: UDPPacketType.ParticipantRaceState,
    packetVersion,
    isPlayer: isPlayerRaw === 1,
    isPlayerRaw,
    vehicleId,
    vehicleName: vehicleName.value,
    driverName: driverName.value,
    liveryId: liveryId.value,
    vehicleClass: vehicleClass.value,
    racePos,
    currentLap,
    currentLapTime,
    bestLapTime,
    lastLapTime,
    lapProgress,
    currentSector,
    currentSectorTimes: currentSectorTimes.values,
    bestSectorTimes: bestSectorTimes.values,
    lastSectorTimes,
    inPits: inPitLane === 1,
    inPitLane: inPitLane === 1,
    sessionFinished: sessionFinished === 1,
    dq: dq === 1,
    dqRaw: dq,
    flags,
    lapValid,
    tyreCompoundFront,
    tyreCompoundRear,
    damage: {
      aero: aeroDamage,
      suspension: suspensionDamage,
      engine: engineDamage
    },
    nextOffset: offset,
  };
}

function readVec3(buffer, offset) {
  assertReadable(buffer, offset, 12, 'vec3');
  return {
    x: buffer.readFloatLE(offset),
    y: buffer.readFloatLE(offset + 4),
    z: buffer.readFloatLE(offset + 8),
  };
}

function readQuat(buffer, offset) {
  assertReadable(buffer, offset, 16, 'quat');
  return {
    x: buffer.readFloatLE(offset),
    y: buffer.readFloatLE(offset + 4),
    z: buffer.readFloatLE(offset + 8),
    w: buffer.readFloatLE(offset + 12),
  };
}

function decodeWheel(buffer, offset) {
  assertReadable(buffer, offset, WHEEL_STRUCT_SIZE, 'wheel');
  let cursor = offset;
  const contactMaterialHash = buffer.readInt32LE(cursor); cursor += 4;
  const angularVelocity = buffer.readFloatLE(cursor); cursor += 4;
  const linearSpeed = buffer.readFloatLE(cursor); cursor += 4;
  const slide = readVec3(buffer, cursor); cursor += 12;
  const force = readVec3(buffer, cursor); cursor += 12;
  const moment = readVec3(buffer, cursor); cursor += 12;
  const contactRadius = buffer.readFloatLE(cursor); cursor += 4;
  const pressure = buffer.readFloatLE(cursor); cursor += 4;
  const inclination = buffer.readFloatLE(cursor); cursor += 4;
  const slipRatio = buffer.readFloatLE(cursor); cursor += 4;
  const slipAngle = buffer.readFloatLE(cursor); cursor += 4;
  const tread = readVec3(buffer, cursor); cursor += 12;
  const carcass = buffer.readFloatLE(cursor); cursor += 4;
  const internalAir = buffer.readFloatLE(cursor); cursor += 4;
  const wellAir = buffer.readFloatLE(cursor); cursor += 4;
  const rim = buffer.readFloatLE(cursor); cursor += 4;
  const brake = buffer.readFloatLE(cursor); cursor += 4;
  const springStrain = buffer.readFloatLE(cursor); cursor += 4;
  const damperVelocity = buffer.readFloatLE(cursor); cursor += 4;
  const hubTorque = buffer.readFloatLE(cursor); cursor += 4;
  const hubPower = buffer.readFloatLE(cursor); cursor += 4;
  const wheelTorque = buffer.readFloatLE(cursor); cursor += 4;
  const wheelPower = buffer.readFloatLE(cursor); cursor += 4;

  return {
    contactMaterialHash,
    angularVelocity,
    linearSpeed,
    slide,
    force,
    moment,
    contactRadius,
    pressure,
    inclination,
    slipRatio,
    slipAngle,
    temperatures: {
      tread,
      carcass,
      internalAir,
      wellAir,
      rim,
      brake,
    },
    springStrain,
    damperVelocity,
    hubTorque,
    hubPower,
    wheelTorque,
    wheelPower,
  };
}

function readWheelList(buffer, offset) {
  const count = readU8(buffer, offset);
  let cursor = offset + 1;
  const wheels = [];
  for (let i = 0; i < count; i++) {
    wheels.push(decodeWheel(buffer, cursor));
    cursor += WHEEL_STRUCT_SIZE;
  }
  return { wheels, count, nextOffset: cursor };
}

function decodeChassis(buffer, offset) {
  assertReadable(buffer, offset, 112, 'chassis');
  const positionWS = readVec3(buffer, offset); offset += 12;
  const orientation = readQuat(buffer, offset); offset += 16;
  const angularVelocityWS = readVec3(buffer, offset); offset += 12;
  const angularVelocityLS = readVec3(buffer, offset); offset += 12;
  const velocityWS = readVec3(buffer, offset); offset += 12;
  const velocityLS = readVec3(buffer, offset); offset += 12;
  const accelerationWS = readVec3(buffer, offset); offset += 12;
  const accelerationLS = readVec3(buffer, offset); offset += 12;
  const overallSpeed = readF32LE(buffer, offset); offset += 4;
  const forwardSpeed = readF32LE(buffer, offset); offset += 4;
  const sideslip = readF32LE(buffer, offset); offset += 4;

  return {
    data: {
      positionWS,
      orientation,
      angularVelocityWS,
      angularVelocityLS,
      velocityWS,
      velocityLS,
      accelerationWS,
      accelerationLS,
      overallSpeed,
      forwardSpeed,
      sideslip,
    },
    nextOffset: offset,
  };
}

function decodeDrivetrain(buffer, offset) {
  if (offset + 120 > buffer.length) {
    return {
      data: {
        engineRPM: 0, engineRevRatio: 0, engineTorque: 0, enginePower: 0, engineLoad: 0,
        engineTurboRPM: 0, engineTurboBoostPressure: 0, fuelRemaining: 0, fuelUseRate: 0,
        engineOilPressure: 0, engineOilTemperature: 0, engineCoolantTemperature: 0,
        exhaustGasTemperature: 0, motorRPM: 0, batteryRemaining: 0, batteryUseRate: 0,
        transmissionRPM: 0, gearboxInputRPM: 0, gearboxOutputRPM: 0, gearboxTorque: 0,
        gearboxPower: 0, gearboxLoadIn: 0, gearboxLoadOut: 0, timeSinceShift: 0,
        estDrivenSpeed: 0, outputTorque: 0, outputPower: 0, outputEfficiency: 0,
        starterActive: false, engineRunning: false, engineFanRunning: false,
        revLimiterActive: false, tractionControlActive: false, speedLimiterEnabled: false,
        speedLimiterActive: false, gears: [],
      },
      nextOffset: offset,
    };
  }

  const engineRPM = readF32LE(buffer, offset); offset += 4;
  const engineRevRatio = readF32LE(buffer, offset); offset += 4;
  const engineTorque = readF32LE(buffer, offset); offset += 4;
  const enginePower = readF32LE(buffer, offset); offset += 4;
  const engineLoad = readF32LE(buffer, offset); offset += 4;
  const engineTurboRPM = readF32LE(buffer, offset); offset += 4;
  const engineTurboBoostPressure = readF32LE(buffer, offset); offset += 4;
  const fuelRemaining = readF32LE(buffer, offset); offset += 4;
  const fuelUseRate = readF32LE(buffer, offset); offset += 4;
  const engineOilPressure = readF32LE(buffer, offset); offset += 4;
  const engineOilTemperature = readF32LE(buffer, offset); offset += 4;
  const engineCoolantTemperature = readF32LE(buffer, offset); offset += 4;
  const exhaustGasTemperature = readF32LE(buffer, offset); offset += 4;

  const motorRPM = readF32LE(buffer, offset); offset += 4;
  const batteryRemaining = readF32LE(buffer, offset); offset += 4;
  const batteryUseRate = readF32LE(buffer, offset); offset += 4;

  const transmissionRPM = readF32LE(buffer, offset); offset += 4;
  const gearboxInputRPM = readF32LE(buffer, offset); offset += 4;
  const gearboxOutputRPM = readF32LE(buffer, offset); offset += 4;
  const gearboxTorque = readF32LE(buffer, offset); offset += 4;
  const gearboxPower = readF32LE(buffer, offset); offset += 4;
  const gearboxLoadIn = readF32LE(buffer, offset); offset += 4;
  const gearboxLoadOut = readF32LE(buffer, offset); offset += 4;
  const timeSinceShift = readF32LE(buffer, offset); offset += 4;
  const estDrivenSpeed = readF32LE(buffer, offset); offset += 4;
  const outputTorque = readF32LE(buffer, offset); offset += 4;
  const outputPower = readF32LE(buffer, offset); offset += 4;
  const outputEfficiency = readF32LE(buffer, offset); offset += 4;

  const starterActive = readU8(buffer, offset) === 1; offset += 1;
  const engineRunning = readU8(buffer, offset) === 1; offset += 1;
  const engineFanRunning = readU8(buffer, offset) === 1; offset += 1;
  const revLimiterActive = readU8(buffer, offset) === 1; offset += 1;
  const tractionControlActive = readU8(buffer, offset) === 1; offset += 1;
  const speedLimiterEnabled = readU8(buffer, offset) === 1; offset += 1;
  const speedLimiterActive = readU8(buffer, offset) === 1; offset += 1;

  const gears = [];
  if (offset < buffer.length) {
    try {
      const gearCount = readU8(buffer, offset); offset += 1;
      for (let i = 0; i < gearCount && offset + 8 <= buffer.length; i++) {
        const upshiftRPM = readF32LE(buffer, offset); offset += 4;
        const downshiftRPM = readF32LE(buffer, offset); offset += 4;
        gears.push({ upshiftRPM, downshiftRPM });
      }
    } catch (e) {
      // Ignore gear list errors
    }
  }

  return {
    data: {
      engineRPM, engineRevRatio, engineTorque, enginePower, engineLoad,
      engineTurboRPM, engineTurboBoostPressure, fuelRemaining, fuelUseRate,
      engineOilPressure, engineOilTemperature, engineCoolantTemperature,
      exhaustGasTemperature, motorRPM, batteryRemaining, batteryUseRate,
      transmissionRPM, gearboxInputRPM, gearboxOutputRPM, gearboxTorque,
      gearboxPower, gearboxLoadIn, gearboxLoadOut, timeSinceShift,
      estDrivenSpeed, outputTorque, outputPower, outputEfficiency,
      starterActive, engineRunning, engineFanRunning, revLimiterActive,
      tractionControlActive, speedLimiterEnabled, speedLimiterActive,
      gears,
    },
    nextOffset: offset,
  };
}

function decodeSuspension(buffer, offset) {
  if (offset >= buffer.length) {
    return { data: { avgLoads: [], loadBias: 0 }, nextOffset: offset };
  }
  const avgLoads = readFloatList(buffer, offset);
  offset = avgLoads.nextOffset;
  const loadBias = offset + 4 <= buffer.length ? readF32LE(buffer, offset) : 0;
  offset += 4;
  return { data: { avgLoads: avgLoads.values, loadBias }, nextOffset: offset };
}

function decodeInput(buffer, offset) {
  if (offset + 24 > buffer.length) {
    return {
      data: { steering: 0, accelerator: 0, brake: 0, clutch: 0, handbrake: 0, gear: 0 },
      nextOffset: offset,
    };
  }
  const steering = readF32LE(buffer, offset); offset += 4;
  const accelerator = readF32LE(buffer, offset); offset += 4;
  const brake = readF32LE(buffer, offset); offset += 4;
  const clutch = readF32LE(buffer, offset); offset += 4;
  const handbrake = readF32LE(buffer, offset); offset += 4;
  const gear = buffer.readInt32LE(offset); offset += 4;
  return { data: { steering, accelerator, brake, clutch, handbrake, gear }, nextOffset: offset };
}

function decodeSetup(buffer, offset) {
  if (offset + 22 > buffer.length) {
    return {
      data: {
        brakeBias: 0, frontAntiRollStiffness: 0, rearAntiRollStiffness: 0,
        regenLimit: 0, deployLimit: 0, absLevel: 0, tcsLevel: 0,
      },
      nextOffset: offset,
    };
  }
  const brakeBias = readF32LE(buffer, offset); offset += 4;
  const frontAntiRollStiffness = readF32LE(buffer, offset); offset += 4;
  const rearAntiRollStiffness = readF32LE(buffer, offset); offset += 4;
  const regenLimit = readF32LE(buffer, offset); offset += 4;
  const deployLimit = readF32LE(buffer, offset); offset += 4;
  const absLevel = readU32LE(buffer, offset); offset += 4;
  const tcsLevel = readU32LE(buffer, offset); offset += 4;
  return {
    data: {
      brakeBias, frontAntiRollStiffness, rearAntiRollStiffness,
      regenLimit, deployLimit, absLevel, tcsLevel,
    },
    nextOffset: offset,
  };
}

function decodeGeneral(buffer, offset) {
  if (offset + 45 > buffer.length) {
    return {
      data: {
        centerOfGravity: { x: 0, y: 0, z: 0 }, steeringWheelAngle: 0, totalMass: 0,
        drivenWheelAngVel: 0, nonDrivenWheelAngVel: 0, estRollingSpeed: 0,
        estLinearSpeed: 0, totalBrakeForce: 0, absActive: false,
      },
      nextOffset: offset,
    };
  }
  const centerOfGravity = readVec3(buffer, offset); offset += 12;
  const steeringWheelAngle = readF32LE(buffer, offset); offset += 4;
  const totalMass = readF32LE(buffer, offset); offset += 4;
  const drivenWheelAngVel = readF32LE(buffer, offset); offset += 4;
  const nonDrivenWheelAngVel = readF32LE(buffer, offset); offset += 4;
  const estRollingSpeed = readF32LE(buffer, offset); offset += 4;
  const estLinearSpeed = readF32LE(buffer, offset); offset += 4;
  const totalBrakeForce = readF32LE(buffer, offset); offset += 4;
  const absActive = readU32LE(buffer, offset) === 1; offset += 4;
  return {
    data: {
      centerOfGravity, steeringWheelAngle, totalMass, drivenWheelAngVel,
      nonDrivenWheelAngVel, estRollingSpeed, estLinearSpeed, totalBrakeForce, absActive,
    },
    nextOffset: offset,
  };
}

function decodeConstant(buffer, offset) {
  if (offset + 76 > buffer.length) {
    return {
      data: {
        chassisBBMin: { x: 0, y: 0, z: 0 }, chassisBBMax: { x: 0, y: 0, z: 0 },
        starterIdleRPM: 0, engineTorquePeakRPM: 0, enginePowerPeakRPM: 0,
        engineMaxRPM: 0, engineMaxTorque: 0, engineMaxPower: 0, engineMaxBoost: 0,
        fuelCapacity: 0, batteryCapacity: 0, trackWidthFront: 0, trackWidthRear: 0,
        wheelbase: 0, numberOfWheels: 0, numberOfForwardGears: 0,
        numberOfReverseGears: 0, isHybrid: false,
      },
      nextOffset: offset,
    };
  }
  const chassisBBMin = readVec3(buffer, offset); offset += 12;
  const chassisBBMax = readVec3(buffer, offset); offset += 12;
  const starterIdleRPM = readF32LE(buffer, offset); offset += 4;
  const engineTorquePeakRPM = readF32LE(buffer, offset); offset += 4;
  const enginePowerPeakRPM = readF32LE(buffer, offset); offset += 4;
  const engineMaxRPM = readF32LE(buffer, offset); offset += 4;
  const engineMaxTorque = readF32LE(buffer, offset); offset += 4;
  const engineMaxPower = readF32LE(buffer, offset); offset += 4;
  const engineMaxBoost = readF32LE(buffer, offset); offset += 4;
  const fuelCapacity = readF32LE(buffer, offset); offset += 4;
  const batteryCapacity = readF32LE(buffer, offset); offset += 4;
  const trackWidthFront = readF32LE(buffer, offset); offset += 4;
  const trackWidthRear = readF32LE(buffer, offset); offset += 4;
  const wheelbase = readF32LE(buffer, offset); offset += 4;
  const numberOfWheels = readU8(buffer, offset); offset += 1;
  const numberOfForwardGears = readU8(buffer, offset); offset += 1;
  const numberOfReverseGears = readU8(buffer, offset); offset += 1;
  const isHybrid = readU8(buffer, offset) === 1; offset += 1;
  return {
    data: {
      chassisBBMin, chassisBBMax, starterIdleRPM, engineTorquePeakRPM,
      enginePowerPeakRPM, engineMaxRPM, engineMaxTorque, engineMaxPower,
      engineMaxBoost, fuelCapacity, batteryCapacity, trackWidthFront,
      trackWidthRear, wheelbase, numberOfWheels, numberOfForwardGears,
      numberOfReverseGears, isHybrid,
    },
    nextOffset: offset,
  };
}

function decodeTelemetryPacket(buffer) {
  const packetType = readU8(buffer, 0);
  if (packetType !== UDPPacketType.ParticipantVehicleTelemetry) {
    throw new Error(`Expected ParticipantVehicleTelemetry packet, received type ${packetType}`);
  }
  const packetVersion = readU16LE(buffer, 1);
  let offset = 3;

  const vehicleId = buffer.readInt32LE(offset); offset += 4;
  const wheelList = readWheelList(buffer, offset);
  offset = wheelList.nextOffset;

  let chassis, drivetrain, suspension, input, setup, general, constant;

  try {
    const chassisResult = decodeChassis(buffer, offset);
    chassis = chassisResult.data;
    offset = chassisResult.nextOffset;
  } catch (e) {}

  try {
    const drivetrainResult = decodeDrivetrain(buffer, offset);
    drivetrain = drivetrainResult.data;
    offset = drivetrainResult.nextOffset;
  } catch (e) {}

  try {
    const suspensionResult = decodeSuspension(buffer, offset);
    suspension = suspensionResult.data;
    offset = suspensionResult.nextOffset;
  } catch (e) {}

  try {
    const inputResult = decodeInput(buffer, offset);
    input = inputResult.data;
    offset = inputResult.nextOffset;
  } catch (e) {}

  try {
    const setupResult = decodeSetup(buffer, offset);
    setup = setupResult.data;
    offset = setupResult.nextOffset;
  } catch (e) {}

  try {
    const generalResult = decodeGeneral(buffer, offset);
    general = generalResult.data;
    offset = generalResult.nextOffset;
  } catch (e) {}

  try {
    const constantResult = decodeConstant(buffer, offset);
    constant = constantResult.data;
    offset = constantResult.nextOffset;
  } catch (e) {}

  return {
    packetType: UDPPacketType.ParticipantVehicleTelemetry,
    packetVersion,
    vehicleId,
    wheels: wheelList.wheels,
    chassis,
    drivetrain,
    suspension,
    input,
    setup,
    general,
    constant,
    units: { temp: 'C', pressure: 'kPa' },
  };
}

module.exports = {
  UDPPacketType,
  UDPRaceSessionState,
  readU8,
  readU16LE,
  readU32LE,
  readF32LE,
  readDynStr,
  readFloatList,
  decodeRaceInfo,
  decodeParticipant,
  decodeTelemetryPacket
};

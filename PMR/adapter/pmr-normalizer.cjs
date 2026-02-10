// backend/adapters/pmr/pmr-normalizer.cjs
// Normalizes PMR telemetry data to the Cathedral Standard

const { findPmrCarByTelemetryName } = require('./pmr-cars.cjs');

// ------------------------------------------------------------
// 🟥 Replay Detection State (Cathedral Firewall)
// Module-level state persists across normalize() calls
// ------------------------------------------------------------
let lastSimTimestamp = null;     // For replay inference
let inferredReplay = false;      // Sticky replay state
let lastLap = null;              // For session restart detection
let lastTrack = null;            // For session restart detection
let lastCar = null;              // For session restart detection

/**
 * Detect a clean session restart (not replay)
 * @param {Object} raceInfo - PMR race info packet
 * @param {Object} participant - PMR participant packet
 * @returns {boolean} - True if this is a session restart
 */
function detectSessionRestart(raceInfo, participant) {
    const trackName = raceInfo.track || 'unknown';
    const carName = participant.vehicleName || 'unknown';
    const lap = participant.currentLap || 0;
    const inPits = participant.inPits || false;

    // Track or car changed → guaranteed new session
    const trackChanged = lastTrack && trackName !== lastTrack;
    const carChanged = lastCar && carName !== lastCar;
    
    if (trackChanged || carChanged) return true;

    // Lap reset (e.g., from 12 → 1) while in pits → likely restart, not replay
    const lapReset = lastLap !== null && lap < lastLap;
    if (lapReset && inPits) return true;

    return false;
}

/**
 * Map PMR flag bitmasks to Cathedral flag schema
 * @param {Object} participant - PMR participant packet
 * @param {Object} raceInfo - PMR race info packet
 * @returns {Object} - Cathedral flags object
 */
function mapPmrFlags(participant, raceInfo) {
    // PMR flag bitmask constants (from PMR documentation/reverse engineering)
    // Note: These are placeholder values - adjust based on actual PMR flag bits
    const FLAG_GREEN     = 0x01;  // Green flag / racing
    const FLAG_YELLOW    = 0x02;  // Yellow flag / caution
    const FLAG_BLUE      = 0x04;  // Blue flag / being lapped
    const FLAG_BLACK     = 0x08;  // Black flag / penalty
    const FLAG_WHITE     = 0x10;  // White flag / final lap
    const FLAG_CHECKERED = 0x20;  // Checkered flag / race end
    const FLAG_MEATBALL  = 0x40;  // Meatball flag / mechanical issue

    const pmrFlags = participant.flags || 0;
    const hasFlag = (mask) => (pmrFlags & mask) === mask;

    // Session state from race info
    const sessionState = raceInfo.state || 0; // 0=Inactive, 1=Active, 2=Complete
    const sessionActive = sessionState === 1;

    return {
        onTrack: sessionActive && !participant.inPits,
        inPits: participant.inPits || false,
        greenFlag: hasFlag(FLAG_GREEN) || (!hasFlag(FLAG_YELLOW) && !hasFlag(FLAG_BLACK) && sessionActive),
        yellowFlag: hasFlag(FLAG_YELLOW),
        blueFlag: hasFlag(FLAG_BLUE),
        blackFlag: hasFlag(FLAG_BLACK),
        whiteFlag: hasFlag(FLAG_WHITE),
        checkeredFlag: hasFlag(FLAG_CHECKERED) || sessionState === 2,
        meatballFlag: hasFlag(FLAG_MEATBALL)
    };
}


/**
 * Normalizes PMR data to the Cathedral Standard TelemetryFrame.
 * 
 * @param {Object} rawPmrPacket - The packet from decodeTelemetryPacket
 * @param {Object} participant - From decodeParticipant
 * @param {Object} raceInfo - From decodeRaceInfo
 * @param {Object} identity - The Cathedral Identity object
 * @param {Map} allParticipants - Global map of all current participants
 * @returns {TelemetryFrame}
 */
module.exports = function normalizeFrame(rawPmrPacket, participant = {}, raceInfo = {}, identity = {}, allParticipants = new Map(), options = {}) {
    const data = rawPmrPacket || {};
    const drivetrain = data.drivetrain || {};
    const input = data.input || {};
    const chassis = data.chassis || {};
    const general = data.general || {}; const wheels = data.wheels || [];
    const includeRaw = options.includeRaw || false;
    const source = options.source || 'game';

    // ------------------------------------------------------------
    // 🟥 REPLAY DETECTION (Cathedral Firewall)
    // ------------------------------------------------------------
    // PMR doesn't expose a native replay flag, so we use time-based inference
    const simTime = raceInfo.duration || 0;
    
    // 1. Detect session restart BEFORE replay inference
    const isRestart = detectSessionRestart(raceInfo, participant);
    if (isRestart) {
        inferredReplay = false;        // Clear replay inference
        lastSimTimestamp = null;       // Reset time tracking
        console.log('[PMR Normalizer] 🔄 Session restart detected - clearing replay state');
    }

    // 2. Replay inference (time moving backwards)
    if (lastSimTimestamp !== null) {
        const delta = simTime - lastSimTimestamp;

        // Large backwards jump → replay unless restart
        if (delta < -1.0 && !isRestart) {
            if (!inferredReplay) {
                console.log('[PMR Normalizer] 🟥 Replay detected (time jump backwards)');
            }
            inferredReplay = true;
        }
    }

    lastSimTimestamp = simTime;

    // 3. Combine native + inferred replay (PMR has no native flag)
    const isReplay = inferredReplay;

    // 4. Update session tracking state
    lastLap = participant.currentLap || 0;
    lastTrack = raceInfo.track || 'unknown';
    lastCar = participant.vehicleName || 'unknown';

    // ------------------------------------------------------------
    // END REPLAY DETECTION
    // ------------------------------------------------------------

    // 🔍 Fuzzy match car name
    let carModel = participant?.vehicleName || 'Unknown';
    let carMeta = null;
    if (carModel && carModel !== 'Unknown') {
        const matchedCar = findPmrCarByTelemetryName(carModel);
        if (matchedCar) {
            carModel = matchedCar.name;
            carMeta = matchedCar;
        }
    }

    // Speed Calculation
    const speedMs = chassis.forwardSpeed ?? general.estLinearSpeed ?? 0;
    const speedKph = speedMs * 3.6;

    // 🏎️ Racecraft Logic: Calculate front/rear gaps (Delta Time)
    const gaps = { front: 99.9, rear: 99.9 };
    const combat = { sideBySide: false, overlapFront: false, overlapRear: false, inTraffic: false };
    
    if (participant.vehicleId !== undefined && allParticipants.size > 1) {
        const myProgress = (participant.currentLap || 0) + (participant.lapProgress || 0);
        let minFrontDelta = Infinity;
        let minRearDelta = Infinity;

        for (const [vId, p] of allParticipants) {
            if (vId === participant.vehicleId) continue;
            
            const pProgress = (p.currentLap || 0) + (p.lapProgress || 0);
            const deltaProgress = pProgress - myProgress;
            
            // Normalize delta to nearest lap (-0.5 to 0.5 lap distance)
            let normalizedDelta = deltaProgress;
            if (normalizedDelta > 0.5) normalizedDelta -= 1.0;
            if (normalizedDelta < -0.5) normalizedDelta += 1.0;

            const timeEstimate = speedMs > 1 ? (Math.abs(normalizedDelta) * (raceInfo.layoutLength || 4000)) / speedMs : 99.9;

            if (normalizedDelta > 0 && normalizedDelta < minFrontDelta) {
                minFrontDelta = normalizedDelta;
                gaps.front = timeEstimate;
            } else if (normalizedDelta < 0 && Math.abs(normalizedDelta) < minRearDelta) {
                minRearDelta = Math.abs(normalizedDelta);
                gaps.rear = timeEstimate;
            }

            // Side-by-side overlap detection (< 3 meters)
            if (Math.abs(normalizedDelta) * (raceInfo.layoutLength || 4000) < 3.0) {
                combat.sideBySide = true;
                if (normalizedDelta > 0) combat.overlapFront = true;
                else combat.overlapRear = true;
            }
        }
        combat.inTraffic = (gaps.front < 1.0 || gaps.rear < 1.0);
    }

    // 🧬 The "Gold Standard" Signals Loop
    const signals = {
        braking: {
            pedal: input.brake || 0,
            raw: input.brake || 0,
            lockup: general.absActive || drivetrain.revLimiterActive || false,
            bias: data.setup?.brakeBias || 0
        },
        throttle: {
            pedal: input.accelerator || 0,
            raw: input.accelerator || 0
        },
        steering: {
            angle: general.steeringWheelAngle || 0,
            torque: drivetrain.outputTorque || 0
        },
        dynamics: {
            speed: speedMs,
            rpm: drivetrain.engineRPM || 0,
            gear: input.gear || 0,
            yawRate: chassis.angularVelocityLS?.y || 0,
            latAccel: chassis.accelerationLS?.x || 0,
            longAccel: chassis.accelerationLS?.z || 0,
            roll: chassis.orientation?.x || 0,
            pitch: chassis.orientation?.y || 0
        },
        tyres: {
            LF: mapPmrWheel(wheels[0]),
            RF: mapPmrWheel(wheels[1]),
            LR: mapPmrWheel(wheels[2]),
            RR: mapPmrWheel(wheels[3])
        },
        suspension: {
            LF: mapPmrSuspension(wheels[0]),
            RF: mapPmrSuspension(wheels[1]),
            LR: mapPmrSuspension(wheels[2]),
            RR: mapPmrSuspension(wheels[3])
        },
        brakes: {
            LF: mapPmrBrake(wheels[0]),
            RF: mapPmrBrake(wheels[1]),
            LR: mapPmrBrake(wheels[2]),
            RR: mapPmrBrake(wheels[3])
        },
        hybrid: {
            ersDeploy: drivetrain.ersDeploy || drivetrain.ersPower || null,
            ersHarvest: drivetrain.ersHarvest || null,
            batteryState: drivetrain.batteryRemaining || null,
            engineMap: drivetrain.engineMap || null,
            pushToPassActive: drivetrain.pushToPass || drivetrain.ptpActive || false
        },
        pit: {
            inPits: participant.inPits || participant.inPitLane || false,
            pitLimiter: input.pitLimiter || false,
            pitSpeedLimit: raceInfo.pitSpeedLimit || null,
            pitStopActive: participant.inPits || participant.inPitLane || false, // Infered from pit lane status in PMR
            penalties: {
                driveThrough: participant.penaltyDriveThrough || false,
                stopGo: participant.penaltyStopGo || false,
                time: participant.penaltyTime || 0,
                meatball: (participant.flags || 0) & 0x40 ? true : false
            }
        },
        damage: {
            aero: participant.damage?.aero || 0,
            suspension: participant.damage?.suspension || 0,
            engine: participant.damage?.engine || 0
        },
        // --- CATHEDRAL UNIFIED SIGNALS ---
        speedKmh: speedKph,
        rpm: drivetrain.engineRPM || 0,
        gear: input.gear || 0,
        throttle: input.accelerator || 0,
        brake: input.brake || 0,
        clutch: input.clutch || 0,
        steering: general.steeringWheelAngle || 0,
        gLat: (chassis.accelerationLS?.x || 0) / 9.80665,
        gLong: (chassis.accelerationLS?.z || 0) / 9.80665,
        gVert: (chassis.accelerationLS?.y || 0) / 9.80665,
        tireTemps: [
            mapPmrWheel(wheels[0]).middle || 0,
            mapPmrWheel(wheels[1]).middle || 0,
            mapPmrWheel(wheels[2]).middle || 0,
            mapPmrWheel(wheels[3]).middle || 0
        ],
        tirePressures: [
            mapPmrWheel(wheels[0]).press || 0,
            mapPmrWheel(wheels[1]).press || 0,
            mapPmrWheel(wheels[2]).press || 0,
            mapPmrWheel(wheels[3]).press || 0
        ]
    };

    return {
        source: 'pmr',
        timestampSim: raceInfo.duration || 0,
        timestampHost: Date.now(),

        session: {
            trackName: raceInfo.track || 'Unknown Track',
            carName: carModel || 'Unknown Car',
            driverId: identity.platformId,
            driverName: identity.gameDriverName,
            layoutLength: raceInfo.layoutLength || null,
            sessionType: raceInfo.sessionType || raceInfo.state || null,
            carClass: carMeta?.carClass || null,
            trackGrip: raceInfo.trackGrip || null,
            sessionTimeElapsed: raceInfo.sessionTimeElapsed || 0
        },

        carMeta: {
            ...(carMeta ? {
                drivetrain: carMeta.drivetrain,
                redline: carMeta.redline,
                fuelCapacityL: carMeta.fuelCapacityL,
                tyreSize: carMeta.tyreSize,
                aeroProfile: carMeta.aeroProfile,
                carClass: carMeta.carClass
            } : {}),
            tyreCompound: participant.tyreCompoundFront || carMeta?.defaultCompound || carMeta?.tyreCompound
        },

        carState: {
            speedKmh: speedKph,
            gear: input.gear || 0,
            rpm: drivetrain.engineRPM || 0,
            throttle: input.accelerator || 0,
            brake: input.brake || 0,
            clutch: input.clutch || 0,
            steeringAngle: general.steeringWheelAngle || 0,
            steeringTorque: drivetrain.outputTorque || 0
        },

        signals,
        racecraft: {
            gaps,
            combat,
            pressure: gaps.rear < 0.3 ? 'high' : (gaps.rear < 0.7 ? 'moderate' : 'low')
        },

        timing: {
            currentLapTime: participant.currentLapTime || 0,
            lastLapTime: participant.lastLapTime || 0,
            bestLapTime: participant.bestLapTime || 0,
            sectorSplits: participant.currentSectorTimes || undefined, // Map current sectors if splits not explicitly available
            lastSectorTimes: participant.lastSectorTimes || undefined,
            lapValid: participant.lapValid ?? true
        },

        position: {
            lap: participant.currentLap || 0,
            lapDistPct: participant.lapProgress || 0,
            coordinates: {
                x: chassis.positionWS?.x || 0,
                y: chassis.positionWS?.y || 0,
                z: chassis.positionWS?.z || 0
            }
        },

        weather: {
            airTemp: raceInfo.ambientTempC || 0,
            trackTemp: raceInfo.trackTempC || 0,
            humidity: raceInfo.humidity || null,
            rainIntensity: raceInfo.rainIntensity || 0,
            wind: (raceInfo.windSpeed || raceInfo.windDir) ? { speed: raceInfo.windSpeed || 0, direction: raceInfo.windDir || 0 } : undefined,
            skies: raceInfo.skies || null
        },

        flags: {
            ...mapPmrFlags(participant, raceInfo),
            isReplay: isReplay
        },

        meta: {
            source,
            protocolVersion: raceInfo.packetVersion || 1,
            raw: includeRaw ? rawPmrPacket : undefined
        }
    };
};

/**
 * Maps PMR Wheel/Tyre structure to Cathedral format
 */
function mapPmrWheel(pmrWheel) {
    if (!pmrWheel) return { inside: 0, middle: 0, outside: 0, wear: 0, press: 0, carcass: 0 };
    
    // PMR tread temperatures are a vec3 (x=inside, y=middle, z=outside)
    const temps = pmrWheel.temperatures || {};
    const tread = temps.tread || { x: 0, y: 0, z: 0 };
    
    return {
        inside: tread.x,
        middle: tread.y,
        outside: tread.z,
        wear: 1.0 - (pmrWheel.linearSpeed > 0 ? 0.01 : 0), // Placeholder if wear not in struct
        press: pmrWheel.pressure || 0,
        carcass: temps.carcass || tread.y,
        brake: temps.brake || 0,
        slipRatio: pmrWheel.slipRatio || pmrWheel.longitudinalSlip || 0,
        slipAngle: pmrWheel.slipAngle || pmrWheel.lateralSlip || 0
    };
}

function mapPmrSuspension(pmrWheel) {
    if (!pmrWheel) return {};
    return {
        travel: pmrWheel.suspensionTravel || pmrWheel.travel || undefined,
        velocity: pmrWheel.suspensionVelocity || pmrWheel.vel || undefined,
        packer: pmrWheel.packer || undefined,
        rideHeight: pmrWheel.rideHeight || undefined
    };
}

function mapPmrBrake(pmrWheel) {
    if (!pmrWheel) return {};
    return {
        temp: pmrWheel.temperatures?.brake || undefined,
        pressure: pmrWheel.brakePressure || pmrWheel.pressureBrake || undefined
    };
}

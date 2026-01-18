// src/telemetry/telemetryMapper.cjs
// Standardizes raw telemetry from various simulations into the UnifiedTelemetrySample.

/**
 * @param {string} gameId - e.g., 'acc', 'ams2', 'r3e', 'rf2'
 * @param {object} rawData - The parsed struct from koffi
 * @returns {object} - UnifiedTelemetrySample
 */
function mapToUnified(gameId, rawData) {
    const now = Date.now();

    switch (gameId) {
        case 'acc':
            return mapACC(rawData, now);
        case 'ams2':
            return mapAMS2(rawData, now);
        case 'r3e':
            return mapR3E(rawData, now);
        case 'rf2':
            return mapRF2(rawData, now);
        default:
            return { game: gameId, ts: now, sample: {} };
    }
}

function mapRF2(data, ts) {
    // Calculate speed from local velocity components
    const speedMs = Math.sqrt(
        Math.pow(data.mLocalVel_x, 2) +
        Math.pow(data.mLocalVel_y, 2) +
        Math.pow(data.mLocalVel_z, 2)
    );

    return {
        game: 'rf2',
        ts: ts,
        packetId: data.mID,
        sample: {
            speedKmh: speedMs * 3.6,
            gear: data.mGear,
            rpm: data.mEngineRPM,
            throttle: data.mFilteredThrottle,
            brake: data.mFilteredBrake,
            steering: data.mFilteredSteering,
            fuel: data.mFuel,
            clutch: data.mFilteredClutch,
            // rFactor 2 position and laps
            position: 0, // In telemetry block, position is not included, need Scoring map
            laps: data.mLapNumber
        }
    };
}


function mapR3E(data, ts) {
    return {
        game: 'r3e',
        ts: ts,
        packetId: 0, // R3E doesn't have a direct packet id in the polled part, use 0
        sample: {
            speedKmh: data.car_speed * 3.6,
            gear: data.gear,
            rpm: data.engine_rps * (60 / (2 * Math.PI)),
            throttle: data.throttle,
            brake: data.brake,
            fuel: data.fuel_left,
            clutch: data.clutch
        }
    };
}


function mapAMS2(data, ts) {
    return {
        game: 'ams2',
        ts: ts,
        packetId: data.mBuildVersionNumber, // Using build version as a packet id surrogate if none exists
        sample: {
            speedKmh: data.mSpeed * 3.6, // m/s to km/h
            gear: data.mGear,
            rpm: data.mEngineRpm,
            throttle: data.mFilteredThrottle,
            brake: data.mFilteredBrake,
            steering: data.mFilteredSteering,
            fuel: data.mFuelLevel,
            clutch: data.mFilteredClutch,
            // AMS2 specific participant mapping could go here
        }
    };
}


function mapACC(data, ts) {
    // rawData for ACC usually contains { physics, graphics, static } if we combined them,
    // but often we poll physics most frequently.
    // If data is just the physics block:
    return {
        game: 'acc',
        ts: ts,
        packetId: data.packetId,
        sample: {
            speedKmh: data.speedKmh,
            gear: data.gear,
            rpm: data.rpms,
            throttle: data.gas,
            brake: data.brake,
            steering: data.steerAngle,
            fuel: data.fuel,
            clutch: data.clutch,

            // 3D Motion
            velocity: {
                x: data.velocity?.[0] || 0,
                y: data.velocity?.[1] || 0,
                z: data.velocity?.[2] || 0
            },
            accG: {
                x: data.accG?.[0] || 0,
                y: data.accG?.[1] || 0,
                z: data.accG?.[2] || 0
            },
            pitch: data.pitch,
            roll: data.roll,
            heading: data.heading,

            // Wheels & Tyres (Arrays for MoTeC/Router compatibility)
            wheelSlip: data.wheelSlip || [0, 0, 0, 0],
            wheelSpeed: data.wheelAngularSpeed || [0, 0, 0, 0],
            wheelPressure: data.wheelsPressure || [0, 0, 0, 0], // PSI or bar? ACC usually PSI or Bar.
            wheelLoad: data.wheelLoad || [0, 0, 0, 0],

            // Suspension
            suspensionTravel: data.suspensionTravel || [0, 0, 0, 0],

            // Temperatures (Core)
            tyreTemp: data.tyreCoreTemperature || [0, 0, 0, 0],
            // Detailed Temps
            tyreTempI: data.tyreTempI || [0, 0, 0, 0],
            tyreTempM: data.tyreTempM || [0, 0, 0, 0],
            tyreTempO: data.tyreTempO || [0, 0, 0, 0],

            // Brakes
            brakeTemp: data.brakeTemp || [0, 0, 0, 0],
            brakePressure: data.brakePressure || [0, 0, 0, 0],
            padLife: data.padLife || [0, 0, 0, 0],
            discLife: data.discLife || [0, 0, 0, 0],

            // Car State
            tc: data.tc,
            abs: data.abs,
            tractionControl: data.tc, // Alias
            antiLockBrakes: data.abs, // Alias
            turboBoost: data.turboBoost,
            oilTemp: 0, // Not in physics?
            waterTemp: data.waterTemp,

            // Force Feedback / Input
            ffb: data.finalFF,

            // Damage
            carDamage: data.carDamage || [0, 0, 0, 0, 0],

            // Router Compatibility Aliases
            tireTemps: data.tyreCoreTemperature || [0, 0, 0, 0],
            tirePressures: data.wheelsPressure || [0, 0, 0, 0]
        }
    };
}

module.exports = { mapToUnified };

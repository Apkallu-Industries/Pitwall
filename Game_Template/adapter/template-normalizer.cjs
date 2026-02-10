// backend/adapters/Game_Template/template-normalizer.cjs

/**
 * Normalizes raw sim data into the Cathedral Standard TelemetryFrame.
 * 
 * @param {Object} raw The raw decoded shared memory object
 * @param {Object} identity The extracted identity object
 * @returns {TelemetryFrame}
 */
module.exports = function normalizeFrame(raw, identity) {
    return {
        source: 'template', // TODO: Replace with sim name (e.g. 'acc', 'ams2')
        timestampSim: raw.sessionTime || 0,
        timestampHost: Date.now(),

        session: {
            trackName: raw.trackName || 'unknown',
            carName: raw.carName || 'unknown',
            driverId: raw.driverId || identity.platformId, // Fallback to SteamID if game has no unique internal ID
            driverName: identity.gameDriverName
        },

        carState: {
            speedKph: raw.speed || 0, // Ensure km/h
            gear: raw.gear || 'N',    // Ensure consistent mapping
            rpm: raw.rpm || 0,
            throttle: raw.throttle || 0, // 0.0 - 1.0
            brake: raw.brake || 0,       // 0.0 - 1.0
            clutch: raw.clutch || 0,     // 0.0 - 1.0
            steeringAngle: raw.steering || 0 // Degrees
        },

        position: {
            lap: raw.lap || 0,
            lapDistPct: raw.lapDistPct || 0, // 0.0 - 1.0
            coordinates: {
                x: raw.posX || 0,
                y: raw.posY || 0,
                z: raw.posZ || 0
            }
        },

        weather: {
            airTemp: raw.airTemp || 0,
            trackTemp: raw.trackTemp || 0,
            rainIntensity: raw.rain || 0 // 0.0 - 1.0
        },

        flags: {
            onTrack: raw.onTrack || false,
            inPits: raw.inPits || false,
            isReplay: raw.isReplay || false,
            greenFlag: raw.greenFlag || false
        }
    };
};

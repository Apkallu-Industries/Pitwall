// src/telemetry/timing/lapTiming.cjs
/**
 * Lap Timing and Sector Logic.
 */

class LapTiming {
    constructor() {
        this.currentLap = 0;
        this.currentSector = 0;
        this.lapDistance = 0;
        this.lapDistanceNormalized = 0;

        this.lastLapTime = 0;
        this.bestLapTime = 0;

        this.lastSectorTime = 0;
        this.sectorTimes = [0, 0, 0];
        this.bestSectorTimes = [0, 0, 0];

        this.bestLapSectorTimes = [0, 0, 0];

        this.deltaToBest = 0;
    }

    /**
     * Updates the timing state based on new telemetry data.
     */
    update(telemetry) {
        // Implementation will vary by sim, but this provides the structure
    }

    /**
     * Resets best laps (e.g., on session change).
     */
    resetBests() {
        this.bestLapTime = 0;
        this.bestSectorTimes = [0, 0, 0];
        this.bestLapSectorTimes = [0, 0, 0];
    }
}

module.exports = { LapTiming };

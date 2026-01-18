/**
 * StrategyEngine.cjs - The "Mental Model" for racecraft strategy.
 * 
 * Tracks consumption, degradation, and session pace to forecast pit windows.
 * Emits strategy:prediction for UI and AI consumers.
 */

const EventEmitter = require('events');
const backendEmitter = require('../../shared/services/backendEmitter.cjs');

class StrategyEngine extends EventEmitter {
    constructor() {
        super();
        this.reset();

        // Listen for lap completions to update per-lap models
        backendEmitter.on('telemetry:lapCompleted', (lapData) => {
            this.processLapCompleted(lapData);
        });

        // Listen for live frames for high-frequency health checks
        backendEmitter.on('telemetry:frame', (frame) => {
            this.processFrame(frame);
        });
    }

    reset() {
        this.stats = {
            fuel: {
                avgPerLap: 0,
                history: [],
                stintStart: null,
                lapsRemaining: 0,
                marginToEnd: 0
            },
            tyres: {
                avgDegPerLap: 0,
                lapsToCliff: 0,
                stintHealthScore: 100
            },
            prediction: {
                recommendedPitLap: 0,
                shouldPitNow: false,
                reason: null
            }
        };
        this.lastPrediction = null;
    }

    /**
     * Process high-frequency telemetry frames for live health monitoring
     */
    processFrame(frame) {
        if (!frame || !frame.carState) return;

        const fuelNow = frame.carState.fuelLevel || frame.signals?.fuelLevel || 0;

        // High-frequency health score updates
        // In a real sim, we'd use tyre temps and slip to degrade health score live
        if (frame.signals?.tireTemps) {
            // Heuristic: excessive temp degrades health score faster
            const maxTemp = Math.max(...frame.signals.tireTemps);
            if (maxTemp > 100) { // Overheating
                this.stats.tyres.stintHealthScore -= 0.001 * (maxTemp - 100);
            }
        }

        this._emitPredictionThrottled();
    }

    /**
     * Process lap completion data for accurate fuel modeling
     */
    processLapCompleted(lapData) {
        if (!lapData || lapData.fuelUsed === undefined) return;

        // 1. Update Fuel Model
        const fuelUsed = lapData.fuelUsed;
        if (fuelUsed > 0) {
            this.stats.fuel.history.push(fuelUsed);
            // Keep a rolling average of last 5 laps
            if (this.stats.fuel.history.length > 5) this.stats.fuel.history.shift();

            this.stats.fuel.avgPerLap = this.stats.fuel.history.reduce((a, b) => a + b, 0) / this.stats.fuel.history.length;
        }

        // 2. Update Prediction (Laps Remaining)
        const fuelNow = lapData.fuelRemaining || 0; // We'd need this in lapData or from current frame
        if (this.stats.fuel.avgPerLap > 0) {
            this.stats.fuel.lapsRemaining = fuelNow / this.stats.fuel.avgPerLap;
        }

        // 3. Emit detailed strategy update
        backendEmitter.emit('strategy:fuel:update', {
            avgPerLap: this.stats.fuel.avgPerLap,
            lapsRemaining: this.stats.fuel.lapsRemaining
        });

        this.generatePrediction();
    }

    generatePrediction() {
        // Core Strategy logic: Cross-reference fuel and tyres
        const fuelLaps = Math.floor(this.stats.fuel.lapsRemaining);
        const tyreLaps = Math.floor(this.stats.tyres.lapsToCliff || 20); // Placeholder cliff

        const recommendedLap = Math.min(fuelLaps, tyreLaps);

        const prediction = {
            simId: 'global', // Should be dynamic
            lapsToEmpty: fuelLaps,
            lapsToTyreCliff: tyreLaps,
            stintHealthScore: Math.max(0, Math.floor(this.stats.tyres.stintHealthScore)),
            fuelToEnd: 0, // Need session length context
            recommendedPitLap: recommendedLap,
            timestamp: Date.now()
        };

        this.lastPrediction = prediction;
        backendEmitter.emit('strategy:prediction', prediction);
    }

    _emitPredictionThrottled() {
        // Throttle high-frequency prediction emits to 2Hz
        const now = Date.now();
        if (!this._lastEmit || now - this._lastEmit > 500) {
            if (this.lastPrediction) {
                backendEmitter.emit('strategy:prediction', this.lastPrediction);
            }
            this._lastEmit = now;
        }
    }
}

// Singleton for the backend process
module.exports = new StrategyEngine();

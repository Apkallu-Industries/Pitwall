/**
 * PitOptimizer.cjs - The tactical coordinator of the Strategy Layer.
 * 
 * Evaluates StrategyEngine predictions to decide WHEN to pit and 
 * WHAT service to request (fuel/tyres).
 */

const backendEmitter = require('../../shared/services/backendEmitter.cjs');
const automationManager = require('./AutomationManager.cjs');

class PitOptimizer {
    constructor() {
        this.preparedStint = null;

        // Listen for new predictions from the StrategyEngine
        backendEmitter.on('strategy:prediction', (prediction) => {
            this.evaluateStrategy(prediction);
        });
    }

    /**
     * Core Decision Logic
     */
    evaluateStrategy(prediction) {
        // Thresholds for "Should Pit Now"
        const FUEL_THRESHOLD = 1.5; // Laps remaining
        const HEALTH_THRESHOLD = 20; // % health score

        let shouldPitNow = false;
        let reason = null;

        if (prediction.lapsToEmpty <= FUEL_THRESHOLD) {
            shouldPitNow = true;
            reason = "Fuel Critical";
        } else if (prediction.stintHealthScore <= HEALTH_THRESHOLD) {
            shouldPitNow = true;
            reason = "Tyre Degradation";
        }

        // If the strategist decides to pit, prepare the rituals
        if (shouldPitNow) {
            this.preparePitRituals(prediction, reason);
        } else {
            this.preparedStint = null;
        }
    }

    /**
     * Pre-stages rituals in the UAF without executing them immediately
     */
    preparePitRituals(prediction, reason) {
        // Calculate required fuel (Simplified: fill to end of session laps)
        // In a real implementation, we'd fetch total session laps from SessionEngine
        const fuelToFill = 50; // Placeholder: 50L fixed fill logic

        const prepared = {
            shouldPitNow: true,
            reason: reason,
            lapsRemaining: prediction.lapsToEmpty,
            recommendedFuel: fuelToFill,
            recommendedTyres: prediction.stintHealthScore < 40 ? "New Set" : "Stay",
            timestamp: Date.now()
        };

        this.preparedStint = prepared;

        // Emit for UI/AI consumption
        backendEmitter.emit('strategy:pit:prepared', prepared);

        // Optional: Pre-dispatch parameters to AutomationManager (but don't EXECUTE)
        // automationManager.setPreparedParams('SET_PIT_FUEL', { amount: fuelToFill });
    }

    getPreparedStint() {
        return this.preparedStint;
    }
}

// Singleton
module.exports = new PitOptimizer();

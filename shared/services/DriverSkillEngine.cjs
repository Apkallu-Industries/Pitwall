// shared/services/DriverSkillEngine.cjs
// Moved from backend/services/DriverSkillEngine.cjs

const DriverArchetype = require('../../backend/services/DriverArchetype.cjs');

class DriverSkillEngine {
    constructor() {
        this.snapshots = new Map(); // In-memory cache for current session
    }

    /**
     * Update/Calculate the driver's skill profile for a session
     * @param {Object} input - { driverId, rigId, laps: LapSummary[], rigContext }
     */
    calculateSkillProfile(input) {
        const { laps, rigContext } = input;
        if (!laps || laps.length < 1) return null;

        const gearTier = rigContext?.gearTier || 1;
        const gearTierFactor = Math.max(1, gearTier / 2.5);

        // 1. Calculate Core Axes
        const brakingControl = this._calculateBrakingControl(laps, gearTierFactor);
        const steeringDiscipline = this._calculateSteeringDiscipline(laps, gearTierFactor);
        const throttleDiscipline = this._calculateThrottleDiscipline(laps);
        const consistency = this._calculateConsistency(laps, rigContext);
        const adaptability = this._calculateAdaptability(laps);

        const skillScores = { brakingControl, steeringDiscipline, throttleDiscipline, consistency, adaptability };
        const archetypeData = DriverArchetype.classify(skillScores, laps);

        return {
            driverId: input.driverId,
            rigId: input.rigId,
            timestamp: new Date().toISOString(),
            ...skillScores,
            ...archetypeData,
            confidence: Math.min(100, (laps.length / 10) * 100)
        };
    }

    _calculateBrakingControl(laps, gearTierFactor) {
        let totalJitter = 0, totalIncidents = 0;
        laps.forEach(lap => {
            const score = lap.braking || 75;
            const penalty = Math.abs(lap.incidentPenalty || 0);
            totalJitter += (100 - score);
            totalIncidents += penalty;
        });
        const avgJitter = totalJitter / laps.length;
        const avgIncidents = totalIncidents / laps.length;
        const errorMetric = (avgJitter * 0.7 + avgIncidents * 0.3);
        return Math.max(0, Math.min(100, 100 - (errorMetric * gearTierFactor)));
    }

    _calculateSteeringDiscipline(laps, gearTierFactor) {
        let totalClipping = 0;
        laps.forEach(lap => {
            const ffb = lap.ffbHealth || { clippingPct: 0 };
            totalClipping += ffb.clippingPct;
        });
        const avgClipping = totalClipping / laps.length;
        const clippingPenalty = avgClipping * 2 * gearTierFactor;
        return Math.max(0, Math.min(100, 90 - clippingPenalty));
    }

    _calculateThrottleDiscipline(laps) {
        let totalScore = 0;
        laps.forEach(lap => { totalScore += (lap.exit || 80); });
        return Math.max(0, Math.min(100, totalScore / laps.length));
    }

    _calculateConsistency(laps, rigContext) {
        let totalScore = 0;
        laps.forEach(lap => { totalScore += (lap.consistency || 70); });
        const gearTier = rigContext?.gearTier || 1;
        const rigNormalization = 1.0 + (5 - gearTier) * 0.05;
        return Math.max(0, Math.min(100, (totalScore / laps.length) * rigNormalization));
    }

    _calculateAdaptability(laps) {
        if (laps.length < 2) return 50;
        const firstHalf = laps.slice(0, Math.floor(laps.length / 2));
        const secondHalf = laps.slice(Math.floor(laps.length / 2));
        const avgTime1 = firstHalf.reduce((a, b) => a + b.lapTime, 0) / firstHalf.length;
        const avgTime2 = secondHalf.reduce((a, b) => a + b.lapTime, 0) / secondHalf.length;
        const improvement = avgTime1 - avgTime2;
        if (improvement > 0) {
            return Math.min(100, 60 + (improvement / 100));
        } else {
            return Math.max(30, 60 + (improvement / 200));
        }
    }
}

module.exports = new DriverSkillEngine();

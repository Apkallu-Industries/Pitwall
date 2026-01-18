/**
 * RacecraftClassifier - The "Tactician"
 * 
 * Analyzes combat segments to classify the driver's racecraft DNA.
 * Identifies if the driver is Defensive, Attacking, or Passive in traffic.
 */

class RacecraftClassifier {
    /**
     * Classify racecraft behavior over a stint/segment
     * @param {Array} combatFrames - Telemetry frames where combat signals were active
     * @returns {Object} { classification, traits, confidence }
     */
    classify(combatFrames) {
        if (!combatFrames || combatFrames.length === 0) {
            return { classification: 'clean_air', traits: [], confidence: 1 };
        }

        const metrics = this._calculateCombatMetrics(combatFrames);
        return this._runTacticalHeuristics(metrics);
    }

    _calculateCombatMetrics(frames) {
        let defensiveLaps = 0;
        let attackingLaps = 0;
        let overlapTime = 0;
        let totalSpeedLossInTraffic = 0; // Speed delta vs clean-air average

        for (const f of frames) {
            const rc = f.racecraft;
            if (!rc) continue;

            if (rc.combat.overlapFront || rc.combat.overlapRear) overlapTime++;
            
            // Heuristic: If we are in traffic and gap to front is increasing while rear is decreasing
            if (rc.gaps.front > 0.5 && rc.gaps.rear < 0.3) defensiveLaps++;
            if (rc.gaps.front < 0.3) attackingLaps++;
        }

        return {
            overlapRatio: overlapTime / frames.length,
            defensiveBias: defensiveLaps / frames.length,
            attackingBias: attackingLaps / frames.length,
        };
    }

    _runTacticalHeuristics(metrics) {
        let classification = 'Neutral';
        let traits = [];
        let confidence = 0.6;

        if (metrics.defensiveBias > 0.6) {
            classification = 'Defensive';
            traits.push('Early Apex Blocking');
            traits.push('Sacrificed Exits');
        } else if (metrics.attackingBias > 0.6) {
            classification = 'Attacking';
            traits.push('Late Braking Pressure');
            traits.push('Frequent Overlap Attempts');
        }

        if (metrics.overlapRatio > 0.3) {
            traits.push('High-Pressure Combat');
            confidence = 0.8;
        }

        return { classification, traits, confidence };
    }
}

module.exports = new RacecraftClassifier();

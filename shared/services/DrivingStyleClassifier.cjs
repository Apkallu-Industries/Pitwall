/**
 * DrivingStyleClassifier - The "DNA Analyst"
 * 
 * Analyzes telemetry patterns over a lap to classify the driver's handling style.
 * Focuses on 'Pivot' (aggressive, rotation-based) vs 'Rotation' (smooth, momentum-based).
 */

class DrivingStyleClassifier {
    /**
     * Classify a driver's style based on a completed lap
     * @param {Array} frames - Full array of TelemetryFrames for the lap
     * @param {Object} scores - Scoring result from LapScorer
     * @returns {Object} Classification result { style: string, traits: Array, confidence: number }
     */
    classify(frames, scores) {
        if (!frames || frames.length === 0 || !scores) {
            return { style: 'unknown', traits: [], confidence: 0 };
        }

        const metrics = this._calculateMetrics(frames);
        const classification = this._runHeuristics(metrics, scores);

        return {
            style: classification.style,
            traits: classification.traits,
            confidence: classification.confidence,
            metrics: metrics // Helpful for AI context
        };
    }

    _calculateMetrics(frames) {
        let brakeReleaseGradients = [];
        let yawSteerRatios = [];
        let throttleAggression = [];
        let peakYawRate = 0;
        let peakSteerAngle = 0;

        for (let i = 1; i < frames.length; i++) {
            const s = frames[i].signals;
            const prevS = frames[i - 1].signals;

            if (!s || !prevS) continue;

            // 1. Brake Release Gradient
            if (prevS.braking?.pedal > 0.3 && s.braking?.pedal < prevS.braking?.pedal) {
                brakeReleaseGradients.push(prevS.braking.pedal - s.braking.pedal);
            }

            // 2. Yaw/Steer Ratio (Rotation vs Scrubbing)
            if (Math.abs(s.steering?.angle) > 0.1 && s.dynamics?.speed > 15) {
                const ratio = Math.abs(s.dynamics.yawRate || 0) / (Math.abs(s.steering.angle) + 0.01);
                yawSteerRatios.push(ratio);
            }

            // 3. Throttle Aggression (Gradient of application)
            if (s.throttle?.pedal > prevS.throttle?.pedal && s.throttle?.pedal > 0.1) {
                throttleAggression.push(s.throttle.pedal - prevS.throttle.pedal);
            }

            peakYawRate = Math.max(peakYawRate, Math.abs(s.dynamics?.yawRate || 0));
            peakSteerAngle = Math.max(peakSteerAngle, Math.abs(s.steering?.angle || 0));
        }

        return {
            avgBrakeRelease: this._avg(brakeReleaseGradients),
            avgYawSteerRatio: this._avg(yawSteerRatios),
            avgThrottleAggression: this._avg(throttleAggression),
            peakYawRate,
            peakSteerAngle
        };
    }

    _runHeuristics(metrics, scores) {
        const traits = [];
        let pivotScore = 0;
        let rotationScore = 0;

        // Pivot Trait: Sharp Brake Release
        if (metrics.avgBrakeRelease > 0.15) {
            traits.push('Sharp Brake Release');
            pivotScore += 2;
        } else if (metrics.avgBrakeRelease < 0.05) {
            traits.push('Smooth Trail Braking');
            rotationScore += 2;
        }

        // Pivot Trait: High Yaw Spikes relative to Steering
        if (metrics.avgYawSteerRatio > 1.2) {
            traits.push('High Rotation Efficiency');
            pivotScore += 3;
        } else if (metrics.avgYawSteerRatio < 0.6) {
            traits.push('Understeer/Scrubbing Tendency');
            rotationScore += 1;
        }

        // Rotation Trait: High Exit Score + Progressive Throttle
        if (scores.exit > 85 && metrics.avgThrottleAggression < 0.1) {
            traits.push('Progressive Exit');
            rotationScore += 2;
        } else if (metrics.avgThrottleAggression > 0.2) {
            traits.push('Aggressive Power Delivery');
            pivotScore += 1;
        }

        // Conclusion
        let style = 'Neutral';
        let confidence = 0.5;

        if (pivotScore > rotationScore + 2) {
            style = 'Pivot';
            confidence = Math.min(0.95, 0.5 + (pivotScore - rotationScore) * 0.1);
        } else if (rotationScore > pivotScore + 2) {
            style = 'Rotation';
            confidence = Math.min(0.95, 0.5 + (rotationScore - pivotScore) * 0.1);
        }

        return { style, traits, confidence };
    }

    _avg(arr) {
        if (!arr || arr.length === 0) return 0;
        return arr.reduce((a, b) => a + b, 0) / arr.length;
    }
}

module.exports = new DrivingStyleClassifier();

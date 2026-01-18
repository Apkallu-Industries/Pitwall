/**
 * DriverArchetype - The Heuristic Classification Engine
 * 
 * Assigns behavioral labels based on skill axis patterns.
 */

class DriverArchetype {
    /**
     * Classify a driver based on normalized skill scores
     * @param {Object} scores - { brakingControl, steeringDiscipline, throttleDiscipline, consistency, adaptability }
     * @param {Array} laps - Recent lap data for context (pace, clipping)
     */
    classify(scores, laps = []) {
        const patterns = this._getArchetypePatterns();
        const matches = [];

        // Calculate match score for each archetype
        for (const [key, pattern] of Object.entries(patterns)) {
            const matchScore = this._calculateMatch(scores, pattern);
            matches.push({ key, label: pattern.label, score: matchScore, priority: pattern.priority });
        }

        // Sort by match score (descending) and priority
        matches.sort((a, b) => {
            if (b.score !== a.score) return b.score - a.score;
            return b.priority - a.priority;
        });

        const primary = matches[0];
        const secondary = matches.find(m => m.key !== primary.key && m.score > 40) || null;

        return {
            archetype: primary.label,
            secondaryArchetype: secondary ? secondary.label : null,
            archetypeMatches: matches.map(m => ({ label: m.label, score: Math.round(m.score) }))
        };
    }

    _calculateMatch(scores, pattern) {
        let totalWeight = 0;
        let weightedScore = 0;

        for (const [axis, target] of Object.entries(pattern.thresholds)) {
            const weight = pattern.weights[axis] || 1;
            totalWeight += weight;

            // Target Matching logic:
            // For traits where target is HIGH (e.g. 90), we want score to be >= target.
            // For traits where target is LOW (e.g. 30), we want score to be <= target.
            
            let match;
            if (target >= 50) {
                // High performance trait
                match = Math.max(0, Math.min(100, 100 - (Math.max(0, target - scores[axis]) * 2)));
            } else {
                // Low performance / struggle trait (e.g. Unrefined)
                match = Math.max(0, Math.min(100, 100 - (Math.max(0, scores[axis] - target) * 2)));
            }
            
            weightedScore += match * weight;
        }

        return weightedScore / totalWeight;
    }

    _getArchetypePatterns() {
        return {
            precision: {
                label: 'Precision Operator',
                priority: 10,
                thresholds: {
                    brakingControl: 75,
                    steeringDiscipline: 75,
                    consistency: 70
                },
                weights: {
                    brakingControl: 1.5,
                    steeringDiscipline: 1.5,
                    consistency: 1.0
                }
            },
            aggressor: {
                label: 'Aggressive Finisher',
                priority: 5,
                thresholds: {
                    throttleDiscipline: 40,
                    consistency: 50,
                    adaptability: 70
                },
                weights: {
                    throttleDiscipline: 1.0,
                    consistency: 1.2,
                    adaptability: 1.5
                }
            },
            smooth: {
                label: 'Smooth Operator',
                priority: 8,
                thresholds: {
                    throttleDiscipline: 75,
                    brakingControl: 65,
                    steeringDiscipline: 70
                },
                weights: {
                    throttleDiscipline: 1.5,
                    brakingControl: 1.0,
                    steeringDiscipline: 1.0
                }
            },
            lateBraker: {
                label: 'Late Braker',
                priority: 6,
                thresholds: {
                    brakingControl: 85,
                    consistency: 60
                },
                weights: {
                    brakingControl: 2.0,
                    consistency: 1.0
                }
            },
            unrefined: {
                label: 'Unrefined Torque',
                priority: 3,
                thresholds: {
                    steeringDiscipline: 40,
                    throttleDiscipline: 50
                },
                weights: {
                    steeringDiscipline: 1.5,
                    throttleDiscipline: 1.0
                }
            }
        };
    }
}

module.exports = new DriverArchetype();

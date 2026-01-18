/**
 * Autonomous DNA Evolution Service
 * Learns driver preferences automatically by observing setup patterns
 */

export class AutonomousDNAService {
  /**
   * Analyze timeline events and infer DNA profile updates
   * @param {Array} timelineEvents - Array of setup timeline events
   * @param {Object} currentDNA - Current DNA profile
   * @returns {Object} - Suggested DNA updates with confidence scores
   */
  static async inferDNAFromPatterns(timelineEvents, currentDNA) {
    if (!timelineEvents || timelineEvents.length < 5) {
      return {
        hasUpdates: false,
        message: 'Insufficient data for DNA inference (minimum 5 events required)'
      };
    }

    const learningSignals = {
      brakingStyle: [],
      rotationPreference: [],
      curbAggression: []
    };

    // Extract DNA influence from events
    for (const event of timelineEvents) {
      if (event.dnaInfluence) {
        if (event.dnaInfluence.brakingStyle !== undefined) {
          learningSignals.brakingStyle.push(event.dnaInfluence.brakingStyle);
        }
        if (event.dnaInfluence.rotationPreference !== undefined) {
          learningSignals.rotationPreference.push(event.dnaInfluence.rotationPreference);
        }
        if (event.dnaInfluence.curbAggression !== undefined) {
          learningSignals.curbAggression.push(event.dnaInfluence.curbAggression);
        }
      }
    }

    // Calculate averages and confidence
    const inferredDNA = {};
    const confidence = {};

    for (const [trait, values] of Object.entries(learningSignals)) {
      if (values.length >= 3) {
        const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
        const variance = values.reduce((sum, v) => sum + Math.pow(v - avg, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);
        
        inferredDNA[trait] = avg;
        // Lower std dev = higher confidence (more consistent behavior)
        confidence[trait] = Math.max(0, 1 - stdDev);
      }
    }

    // Detect drift from current DNA
    const drift = {};
    let hasDrift = false;

    for (const trait of ['brakingStyle', 'rotationPreference', 'curbAggression']) {
      if (inferredDNA[trait] !== undefined && currentDNA[trait] !== undefined) {
        const delta = Math.abs(inferredDNA[trait] - currentDNA[trait]);
        if (delta > 0.15) { // 15% threshold for significant drift
          drift[trait] = {
            current: currentDNA[trait],
            inferred: inferredDNA[trait],
            delta: delta,
            confidence: confidence[trait]
          };
          hasDrift = true;
        }
      }
    }

    return {
      hasUpdates: hasDrift,
      inferredDNA,
      confidence,
      drift,
      sampleSize: timelineEvents.length,
      recommendation: hasDrift 
        ? 'Your driving style has evolved. Consider updating your DNA profile.'
        : 'Your DNA profile is aligned with your recent driving patterns.'
    };
  }

  /**
   * Detect repeated parameter adjustments (convergence patterns)
   */
  static detectConvergencePatterns(timelineEvents) {
    const parameterHistory = {};

    for (const event of timelineEvents) {
      if (event.delta && event.delta.to) {
        for (const [param, value] of Object.entries(event.delta.to)) {
          if (!parameterHistory[param]) {
            parameterHistory[param] = [];
          }
          parameterHistory[param].push({
            value,
            timestamp: event.timestamp,
            context: event.context
          });
        }
      }
    }

    const convergentParams = {};
    const oscillatingParams = {};

    for (const [param, history] of Object.entries(parameterHistory)) {
      if (history.length >= 3) {
        const lastThree = history.slice(-3);
        const allSame = lastThree.every(h => h.value === lastThree[0].value);
        
        if (allSame) {
          convergentParams[param] = {
            value: lastThree[0].value,
            stability: 'high',
            message: `Stabilized at ${lastThree[0].value}`
          };
        } else {
          // Check for oscillation (back and forth changes)
          const values = lastThree.map(h => h.value);
          const unique = [...new Set(values)];
          if (unique.length === 2) {
            oscillatingParams[param] = {
              values: unique,
              message: 'Parameter oscillating - may need different approach'
            };
          }
        }
      }
    }

    return {
      convergent: convergentParams,
      oscillating: oscillatingParams,
      totalParams: Object.keys(parameterHistory).length
    };
  }

  /**
   * Detect corner-specific patterns
   */
  static detectCornerPatterns(timelineEvents) {
    const cornerAdjustments = {};

    for (const event of timelineEvents) {
      if (event.context?.corner && event.delta?.semantic) {
        const corner = event.context.corner;
        if (!cornerAdjustments[corner]) {
          cornerAdjustments[corner] = [];
        }
        cornerAdjustments[corner].push({
          adjustment: event.delta.semantic,
          parameters: event.delta.to,
          timestamp: event.timestamp
        });
      }
    }

    const patterns = {};
    for (const [corner, adjustments] of Object.entries(cornerAdjustments)) {
      if (adjustments.length >= 2) {
        patterns[corner] = {
          frequency: adjustments.length,
          commonAdjustments: adjustments.map(a => a.adjustment),
          message: `You've adjusted ${corner} ${adjustments.length} times`
        };
      }
    }

    return patterns;
  }
}

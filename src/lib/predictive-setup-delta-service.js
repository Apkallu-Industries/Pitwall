/**
 * Predictive Setup Delta Service (Phase 7.2)
 * Generates pre-session setup recommendations based on Chronicle patterns
 */

import { CathedralOracle } from './cathedral-oracle.js';
import { AutonomousDNAService } from './autonomous-dna-service.js';

export class PredictiveSetupDeltaService {
  /**
   * Generate pre-session setup recommendations
   * @param {Object} context - Session context (track, car, session type)
   * @param {Array} timeline - Setup timeline from Chronicle
   * @param {Object} patterns - Analyzed patterns
   * @param {Object} currentSetup - Current setup (if available)
   * @returns {Object} - Recommended deltas with reasoning
   */
  static async generatePreSessionDeltas(context, timeline, patterns, currentSetup = null) {
    console.log('🔮 Predictive Delta Service: Analyzing historical patterns...');

    const recommendations = {
      deltas: [],
      confidence: 'low',
      reasoning: [],
      estimatedImpact: null
    };

    // 1. Track/Car specific patterns
    const trackCarDeltas = this._analyzeTrackCarHistory(
      context.track_name,
      context.car_name,
      timeline
    );

    if (trackCarDeltas.length > 0) {
      recommendations.deltas.push(...trackCarDeltas);
      recommendations.reasoning.push(
        `Found ${trackCarDeltas.length} consistent adjustments for ${context.track_name}`
      );
    }

    // 2. Session type patterns
    const sessionDeltas = this._analyzeSessionTypePatterns(
      context.session_type,
      timeline
    );

    if (sessionDeltas.length > 0) {
      recommendations.deltas.push(...sessionDeltas);
      recommendations.reasoning.push(
        `Applied ${sessionDeltas.length} ${context.session_type}-specific adjustments`
      );
    }

    // 3. Convergent parameter recommendations
    if (patterns?.convergent) {
      const convergentDeltas = this._applyConvergentParameters(patterns.convergent, currentSetup);
      if (convergentDeltas.length > 0) {
        recommendations.deltas.push(...convergentDeltas);
        recommendations.reasoning.push(
          `Using ${convergentDeltas.length} stabilized parameters from your history`
        );
      }
    }

    // 4. DNA-influenced adjustments
    if (context.driverDNA) {
      const dnaDeltas = this._generateDNABasedDeltas(context.driverDNA, currentSetup);
      if (dnaDeltas.length > 0) {
        recommendations.deltas.push(...dnaDeltas);
        recommendations.reasoning.push(
          `Applied ${dnaDeltas.length} DNA-influenced adjustments`
        );
      }
    }

    // Calculate confidence
    const totalDeltas = recommendations.deltas.length;
    if (totalDeltas >= 5) {
      recommendations.confidence = 'high';
    } else if (totalDeltas >= 2) {
      recommendations.confidence = 'medium';
    }

    // Estimate impact
    recommendations.estimatedImpact = this._estimateImpact(recommendations.deltas, timeline);

    return {
      hasRecommendations: totalDeltas > 0,
      recommendations,
      message: totalDeltas > 0
        ? `Oracle recommends ${totalDeltas} pre-session adjustments`
        : 'Insufficient historical data for predictions'
    };
  }

  /**
   * Analyze track/car specific history
   */
  static _analyzeTrackCarHistory(trackName, carName, timeline) {
    const deltas = [];
    const trackCarEvents = timeline.filter(event =>
      event.setupSnapshot?.track === trackName &&
      event.setupSnapshot?.car === carName
    );

    if (trackCarEvents.length < 2) return deltas;

    // Find most common adjustments
    const parameterFrequency = {};
    const parameterValues = {};

    for (const event of trackCarEvents) {
      if (event.delta?.to) {
        for (const [param, value] of Object.entries(event.delta.to)) {
          parameterFrequency[param] = (parameterFrequency[param] || 0) + 1;
          if (!parameterValues[param]) {
            parameterValues[param] = [];
          }
          parameterValues[param].push(value);
        }
      }
    }

    // Recommend parameters adjusted 50%+ of the time
    for (const [param, frequency] of Object.entries(parameterFrequency)) {
      const adjustmentRate = frequency / trackCarEvents.length;
      if (adjustmentRate >= 0.5) {
        // Calculate most common value
        const values = parameterValues[param];
        const avgValue = this._calculateMostCommonValue(values);

        deltas.push({
          parameter: param,
          recommendedValue: avgValue,
          currentValue: null, // Will be filled if currentSetup provided
          reason: `You adjust this ${frequency}/${trackCarEvents.length} times at ${trackName}`,
          confidence: adjustmentRate,
          source: 'track_car_history'
        });
      }
    }

    return deltas;
  }

  /**
   * Analyze session type patterns
   */
  static _analyzeSessionTypePatterns(sessionType, timeline) {
    const deltas = [];
    const sessionEvents = timeline.filter(event =>
      event.context?.sessionType === sessionType
    );

    if (sessionEvents.length < 2) return deltas;

    const sessionParams = {};
    for (const event of sessionEvents) {
      if (event.delta?.to) {
        for (const [param, value] of Object.entries(event.delta.to)) {
          if (!sessionParams[param]) {
            sessionParams[param] = [];
          }
          sessionParams[param].push(value);
        }
      }
    }

    // Find consistent session-specific values
    for (const [param, values] of Object.entries(sessionParams)) {
      if (values.length >= 2) {
        const avgValue = this._calculateMostCommonValue(values);
        deltas.push({
          parameter: param,
          recommendedValue: avgValue,
          reason: `Your typical ${sessionType} setup uses this value`,
          confidence: 0.7,
          source: 'session_type_pattern'
        });
      }
    }

    return deltas;
  }

  /**
   * Apply convergent parameters from pattern analysis
   */
  static _applyConvergentParameters(convergentParams, currentSetup) {
    const deltas = [];

    for (const [param, data] of Object.entries(convergentParams)) {
      const currentValue = currentSetup?.[param];
      
      // Only recommend if different from current
      if (!currentValue || currentValue !== data.value) {
        deltas.push({
          parameter: param,
          recommendedValue: data.value,
          currentValue,
          reason: data.message || 'Stabilized parameter from your history',
          confidence: data.stability === 'high' ? 0.9 : 0.75,
          source: 'convergent_pattern'
        });
      }
    }

    return deltas;
  }

  /**
   * Generate DNA-based setup deltas
   */
  static _generateDNABasedDeltas(driverDNA, currentSetup) {
    const deltas = [];

    // Aggressive braking style → stiffer front, more front brake bias
    if (driverDNA.brakingStyle > 0.7) {
      deltas.push({
        parameter: 'brake_bias',
        recommendedValue: 'increase by 1-2%',
        reason: 'Your DNA shows aggressive late braking',
        confidence: 0.8,
        source: 'dna_braking_style'
      });
    }

    // High rotation preference → looser rear, lower rear ARB
    if (driverDNA.rotationPreference > 0.7) {
      deltas.push({
        parameter: 'rear_arb',
        recommendedValue: 'reduce by 1 click',
        reason: 'Your DNA shows preference for aggressive rotation',
        confidence: 0.8,
        source: 'dna_rotation_preference'
      });
    }

    // High curb aggression → stiffer springs, higher ride height
    if (driverDNA.curbAggression > 0.7) {
      deltas.push({
        parameter: 'ride_height',
        recommendedValue: 'increase by 1-2mm',
        reason: 'Your DNA shows aggressive curb usage',
        confidence: 0.75,
        source: 'dna_curb_aggression'
      });
    }

    return deltas;
  }

  /**
   * Calculate most common value from array
   */
  static _calculateMostCommonValue(values) {
    // For numeric values, calculate average
    const numericValues = values.map(v => parseFloat(v)).filter(v => !isNaN(v));
    if (numericValues.length > 0) {
      const avg = numericValues.reduce((sum, v) => sum + v, 0) / numericValues.length;
      return avg.toFixed(2);
    }

    // For non-numeric, find mode
    const frequency = {};
    for (const value of values) {
      frequency[value] = (frequency[value] || 0) + 1;
    }

    return Object.entries(frequency)
      .sort((a, b) => b[1] - a[1])[0][0];
  }

  /**
   * Estimate lap time impact of recommended deltas
   */
  static _estimateImpact(deltas, timeline) {
    if (deltas.length === 0) return null;

    // Simple heuristic: more high-confidence deltas = higher impact
    const highConfidenceDeltas = deltas.filter(d => d.confidence >= 0.8);
    const avgConfidence = deltas.reduce((sum, d) => sum + d.confidence, 0) / deltas.length;

    let estimatedGain = 'minimal';
    if (highConfidenceDeltas.length >= 3 && avgConfidence >= 0.75) {
      estimatedGain = 'significant (0.2-0.5s per lap)';
    } else if (highConfidenceDeltas.length >= 1) {
      estimatedGain = 'moderate (0.1-0.2s per lap)';
    }

    return {
      estimatedGain,
      confidence: avgConfidence,
      highConfidenceCount: highConfidenceDeltas.length
    };
  }

  /**
   * Format deltas for display
   */
  static formatDeltasForDisplay(recommendations) {
    if (!recommendations.hasRecommendations) {
      return 'No recommendations available';
    }

    const lines = [];
    lines.push(`🔮 Oracle Pre-Session Recommendations (${recommendations.recommendations.confidence} confidence):\n`);

    for (const delta of recommendations.recommendations.deltas) {
      const arrow = delta.currentValue ? ` (${delta.currentValue} → ${delta.recommendedValue})` : ` → ${delta.recommendedValue}`;
      lines.push(`  • ${delta.parameter}${arrow}`);
      lines.push(`    ${delta.reason}`);
    }

    if (recommendations.recommendations.estimatedImpact) {
      lines.push(`\n📊 Estimated Impact: ${recommendations.recommendations.estimatedImpact.estimatedGain}`);
    }

    return lines.join('\n');
  }
}

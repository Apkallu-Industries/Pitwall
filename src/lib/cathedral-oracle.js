/**
 * The Cathedral Oracle - Predictive Proactive Tuning
 * Predicts what the driver will want before they ask
 */

export class CathedralOracle {
  /**
   * Generate predictive setup suggestions based on historical patterns
   * @param {Object} context - Current session context
   * @param {Array} timeline - Setup timeline events
   * @param {Object} patterns - Analyzed patterns from Chronicle
   * @returns {Object} - Predictive suggestions with confidence scores
   */
  static async predict(context, timeline, patterns) {
    console.log('🔮 Cathedral Oracle: Generating predictions...');

    const predictions = {
      parameterSuggestions: [],
      cornerSpecific: [],
      sessionSpecific: [],
      confidence: 'low'
    };

    // Prediction 1: Track/Car specific patterns
    const trackCarPredictions = this._predictFromTrackCarHistory(
      context.track_name,
      context.car_name,
      timeline
    );

    // Prediction 2: Convergent parameter recommendations
    if (patterns?.convergent) {
      for (const [param, data] of Object.entries(patterns.convergent)) {
        predictions.parameterSuggestions.push({
          parameter: param,
          suggestedValue: data.value,
          reason: `You've consistently settled on this value across ${timeline.length} sessions`,
          confidence: data.stability === 'high' ? 0.9 : 0.7
        });
      }
    }

    // Prediction 3: Corner-specific patterns
    const cornerPatterns = this._detectCornerPatterns(timeline, context.track_name);
    if (cornerPatterns.length > 0) {
      predictions.cornerSpecific = cornerPatterns;
    }

    // Prediction 4: Session type patterns
    const sessionPredictions = this._predictFromSessionType(
      context.session_type,
      timeline
    );

    // Calculate overall confidence
    const totalPredictions = 
      predictions.parameterSuggestions.length +
      predictions.cornerSpecific.length +
      sessionPredictions.length;

    if (totalPredictions >= 5) {
      predictions.confidence = 'high';
    } else if (totalPredictions >= 2) {
      predictions.confidence = 'medium';
    }

    return {
      hasPredictions: totalPredictions > 0,
      predictions,
      message: totalPredictions > 0
        ? `Oracle has ${totalPredictions} predictive suggestions based on your history`
        : 'Insufficient historical data for predictions'
    };
  }

  /**
   * Predict based on track/car combination history
   */
  static _predictFromTrackCarHistory(trackName, carName, timeline) {
    const trackCarEvents = timeline.filter(event => 
      event.setupSnapshot?.track === trackName &&
      event.setupSnapshot?.car === carName
    );

    if (trackCarEvents.length < 3) {
      return [];
    }

    const predictions = [];
    const parameterFrequency = {};

    // Analyze which parameters are frequently adjusted for this track/car
    for (const event of trackCarEvents) {
      if (event.delta?.to) {
        for (const param of Object.keys(event.delta.to)) {
          parameterFrequency[param] = (parameterFrequency[param] || 0) + 1;
        }
      }
    }

    // Recommend pre-adjusting frequently changed parameters
    for (const [param, frequency] of Object.entries(parameterFrequency)) {
      if (frequency >= 2) {
        predictions.push({
          parameter: param,
          reason: `You've adjusted this ${frequency} times at ${trackName}`,
          action: 'Consider pre-tuning before session start'
        });
      }
    }

    return predictions;
  }

  /**
   * Detect corner-specific adjustment patterns
   */
  static _detectCornerPatterns(timeline, trackName) {
    const cornerAdjustments = {};

    for (const event of timeline) {
      if (event.context?.corner && event.context?.trackName === trackName) {
        const corner = event.context.corner;
        if (!cornerAdjustments[corner]) {
          cornerAdjustments[corner] = [];
        }
        cornerAdjustments[corner].push({
          adjustment: event.delta?.semantic,
          parameters: event.delta?.to
        });
      }
    }

    const patterns = [];
    for (const [corner, adjustments] of Object.entries(cornerAdjustments)) {
      if (adjustments.length >= 2) {
        // Find most common adjustment
        const adjustmentCounts = {};
        for (const adj of adjustments) {
          const key = adj.adjustment || 'unknown';
          adjustmentCounts[key] = (adjustmentCounts[key] || 0) + 1;
        }

        const mostCommon = Object.entries(adjustmentCounts)
          .sort((a, b) => b[1] - a[1])[0];

        if (mostCommon) {
          patterns.push({
            corner,
            prediction: mostCommon[0],
            frequency: mostCommon[1],
            confidence: mostCommon[1] / adjustments.length,
            message: `At ${corner}, you typically: ${mostCommon[0]}`
          });
        }
      }
    }

    return patterns;
  }

  /**
   * Predict based on session type (practice vs qualifying vs race)
   */
  static _predictFromSessionType(sessionType, timeline) {
    const sessionEvents = timeline.filter(event => 
      event.context?.sessionType === sessionType
    );

    if (sessionEvents.length < 2) {
      return [];
    }

    const predictions = [];

    // Analyze session-specific tendencies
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

    // Find parameters with consistent session-specific values
    for (const [param, values] of Object.entries(sessionParams)) {
      const avgValue = values.reduce((sum, v) => {
        const num = parseFloat(v);
        return sum + (isNaN(num) ? 0 : num);
      }, 0) / values.length;

      if (!isNaN(avgValue)) {
        predictions.push({
          parameter: param,
          suggestedValue: avgValue.toFixed(2),
          reason: `Your typical ${sessionType} setup uses this value`,
          confidence: 0.75
        });
      }
    }

    return predictions;
  }

  /**
   * Generate proactive recommendation message
   */
  static generateProactiveMessage(predictions) {
    if (!predictions.hasPredictions) {
      return null;
    }

    const messages = [];

    if (predictions.predictions.cornerSpecific.length > 0) {
      const corner = predictions.predictions.cornerSpecific[0];
      messages.push(
        `💡 Oracle Insight: At ${corner.corner}, you typically ${corner.prediction}`
      );
    }

    if (predictions.predictions.parameterSuggestions.length > 0) {
      const suggestion = predictions.predictions.parameterSuggestions[0];
      messages.push(
        `💡 Oracle Insight: Consider setting ${suggestion.parameter} to ${suggestion.suggestedValue} (${suggestion.reason})`
      );
    }

    return messages.length > 0 ? messages : null;
  }
}

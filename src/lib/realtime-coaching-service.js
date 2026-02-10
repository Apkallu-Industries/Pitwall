/**
 * Real-Time Coaching Service (Phase 7.1)
 * Integrates Chronicle + Oracle + Live Telemetry for contextual coaching
 */

import { CathedralOracle } from './cathedral-oracle.js';
import { AutonomousDNAService } from './autonomous-dna-service.js';

export class RealTimeCoachingService {
  constructor() {
    this.sessionContext = null;
    this.timeline = [];
    this.patterns = null;
    this.bestLapData = null;
    this.currentLapData = [];
  }

  /**
   * Initialize coaching session with Chronicle data
   */
  async initialize(sessionId, steamId) {
    // Load timeline and patterns from Chronicle
    if (window.electronAPI) {
      const timelineResult = await window.electronAPI.setupTimeline.getSessionTimeline(sessionId);
      const patternsResult = await window.electronAPI.setupTimeline.analyzePatterns(sessionId);
      
      if (timelineResult.success) {
        this.timeline = timelineResult.data;
      }
      
      if (patternsResult.success) {
        this.patterns = patternsResult.data;
      }
    }
  }

  /**
   * Analyze live telemetry frame with historical context
   */
  async analyzeFrame(telemetryFrame, context) {
    const insights = {
      warnings: [],
      suggestions: [],
      predictions: [],
      comparisons: []
    };

    // 1. Pure AI Coaching Source (Sovereign Context)
    // We delegate real-time pattern matching to the Sovereign AI Bridge in the backend.
    // This frontend service now focuses on historical comparisons and Oracle predictions.

    // 2. Historical comparison (Chronicle-powered)
    if (this.bestLapData) {
      const comparison = this._compareToPersonalBest(telemetryFrame, this.bestLapData);
      if (comparison) {
        insights.comparisons.push(comparison);
      }
    }

    return insights;
  }

  /**
   * Compare current performance to personal best (Chronicle-powered)
   */
  _compareToPersonalBest(currentFrame, bestLapFrame) {
    if (!currentFrame.distance || !bestLapFrame.distance) return null;

    // Find closest point in best lap
    const closestPoint = this._findClosestPoint(currentFrame.distance, bestLapFrame);
    if (!closestPoint) return null;

    const speedDelta = currentFrame.speed - closestPoint.speed;
    const brakeDelta = (currentFrame.brake || 0) - (closestPoint.brake || 0);

    if (Math.abs(speedDelta) > 5) {
      return {
        type: 'speed_comparison',
        delta: speedDelta,
        message: speedDelta > 0 
          ? `📈 ${speedDelta.toFixed(0)} km/h faster than your best here`
          : `📉 ${Math.abs(speedDelta).toFixed(0)} km/h slower than your best here`,
        action: speedDelta < 0 ? 'Review braking point and corner entry' : null
      };
    }

    if (brakeDelta > 20) {
      return {
        type: 'braking_comparison',
        message: 'Braking earlier than your best lap',
        action: 'Try braking 5-10m later if confident'
      };
    }

    return null;
  }

  /**
   * Predict corner behavior based on Oracle patterns
   */
  async _predictCornerBehavior(corner, telemetryFrame) {
    if (!this.patterns || !this.patterns.cornerSpecific) return null;

    const cornerPattern = this.patterns.cornerSpecific.find(p => p.corner === corner);
    if (!cornerPattern) return null;

    return {
      type: 'oracle_prediction',
      corner,
      message: `🔮 Oracle: ${cornerPattern.prediction}`,
      confidence: cornerPattern.confidence,
      action: cornerPattern.message
    };
  }

  /**
   * Provide DNA-specific coaching
   */
  _provideDNACoaching(telemetryFrame, driverDNA) {
    const suggestions = [];

    // Braking style coaching
    if (driverDNA.brakingStyle < 0.4 && telemetryFrame.brake > 80) {
      suggestions.push({
        type: 'dna_coaching',
        trait: 'braking',
        message: 'Your DNA shows you prefer trail-braking',
        action: 'Try releasing brake earlier and carrying more speed'
      });
    }

    // Rotation preference coaching
    if (driverDNA.rotationPreference > 0.7 && telemetryFrame.steering && Math.abs(telemetryFrame.steering) > 50) {
      suggestions.push({
        type: 'dna_coaching',
        trait: 'rotation',
        message: 'Your DNA shows aggressive rotation preference',
        action: 'Use throttle to rotate the car mid-corner'
      });
    }

    return suggestions.length > 0 ? suggestions[0] : null;
  }

  /**
   * Find closest telemetry point by distance
   */
  _findClosestPoint(targetDistance, lapData) {
    if (!lapData || lapData.length === 0) return null;

    let closest = lapData[0];
    let minDiff = Math.abs(lapData[0].distance - targetDistance);

    for (const point of lapData) {
      const diff = Math.abs(point.distance - targetDistance);
      if (diff < minDiff) {
        minDiff = diff;
        closest = point;
      }
    }

    return closest;
  }

  /**
   * Set best lap reference data
   */
  setBestLapData(lapData) {
    this.bestLapData = lapData;
  }

  /**
   * Generate proactive coaching message before session
   */
  async generatePreSessionCoaching(context, timeline, patterns) {
    const messages = [];

    // Oracle predictions
    const oraclePredictions = await CathedralOracle.predict(context, timeline, patterns);
    if (oraclePredictions.hasPredictions) {
      const proactiveMessages = CathedralOracle.generateProactiveMessage(oraclePredictions);
      if (proactiveMessages) {
        messages.push(...proactiveMessages);
      }
    }

    // DNA drift warnings
    if (context.driverDNA && timeline.length > 5) {
      const dnaAnalysis = await AutonomousDNAService.inferDNAFromPatterns(timeline, context.driverDNA);
      if (dnaAnalysis.hasUpdates) {
        messages.push(
          `⚠️ DNA Drift Detected: ${dnaAnalysis.recommendation}`
        );
      }
    }

    return messages;
  }
}

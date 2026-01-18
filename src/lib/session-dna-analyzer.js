/**
 * Session DNA Analyzer
 * Generates DNA snapshot for a single session based on telemetry
 */

export class SessionDNAAnalyzer {
  /**
   * Analyze session telemetry and generate DNA snapshot
   * @param {Array} telemetryFrames - Array of telemetry data points
   * @param {Object} sessionContext - Session metadata (track, car, etc.)
   * @returns {Object} - DNA snapshot for this session
   */
  static analyzeSession(telemetryFrames, sessionContext = {}) {
    if (!telemetryFrames || telemetryFrames.length < 100) {
      return {
        hasSnapshot: false,
        message: 'Insufficient telemetry data (minimum 100 frames required)'
      };
    }

    const dnaSnapshot = {
      sessionId: sessionContext.sessionId,
      timestamp: new Date().toISOString(),
      track: sessionContext.track,
      car: sessionContext.car,
      sampleSize: telemetryFrames.length,
      
      // Core DNA traits
      brakingStyle: this._analyzeBrakingStyle(telemetryFrames),
      rotationPreference: this._analyzeRotationPreference(telemetryFrames),
      curbAggression: this._analyzeCurbAggression(telemetryFrames),
      
      // Additional metrics
      throttleControl: this._analyzeThrottleControl(telemetryFrames),
      consistencyScore: this._analyzeConsistency(telemetryFrames),
      
      // Session-specific context
      conditions: sessionContext.conditions || 'dry',
      sessionType: sessionContext.sessionType || 'practice'
    };

    return {
      hasSnapshot: true,
      snapshot: dnaSnapshot
    };
  }

  /**
   * Analyze braking style
   * High value = late, aggressive braking
   * Low value = early, progressive trail-braking
   */
  static _analyzeBrakingStyle(frames) {
    const brakingEvents = [];
    let inBraking = false;
    let brakingStart = null;

    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      const brake = frame.brake || 0;

      if (brake > 10 && !inBraking) {
        // Braking started
        inBraking = true;
        brakingStart = i;
      } else if (brake < 10 && inBraking && brakingStart !== null) {
        // Braking ended
        const duration = i - brakingStart;
        const peakBrake = Math.max(...frames.slice(brakingStart, i).map(f => f.brake || 0));
        const avgBrake = frames.slice(brakingStart, i).reduce((sum, f) => sum + (f.brake || 0), 0) / duration;

        brakingEvents.push({
          duration,
          peakBrake,
          avgBrake,
          aggression: peakBrake / duration // Higher = more aggressive
        });

        inBraking = false;
        brakingStart = null;
      }
    }

    if (brakingEvents.length === 0) return 0.5;

    // Calculate average aggression
    const avgAggression = brakingEvents.reduce((sum, e) => sum + e.aggression, 0) / brakingEvents.length;
    
    // Normalize to 0-1 scale (higher = more aggressive/late braking)
    return Math.min(1, avgAggression / 10);
  }

  /**
   * Analyze rotation preference
   * High value = seeks oversteer, aggressive turn-in
   * Low value = prefers stability, gradual rotation
   */
  static _analyzeRotationPreference(frames) {
    const corneringEvents = [];
    
    for (let i = 1; i < frames.length; i++) {
      const frame = frames[i];
      const prevFrame = frames[i - 1];
      
      const steering = Math.abs(frame.steering || 0);
      const throttle = frame.throttle || 0;
      const speed = frame.speed || 0;
      
      // Detect mid-corner (high steering, partial throttle)
      if (steering > 30 && throttle > 20 && throttle < 80 && speed > 50) {
        const steeringRate = Math.abs(steering - Math.abs(prevFrame.steering || 0));
        const throttleApplication = throttle - (prevFrame.throttle || 0);
        
        corneringEvents.push({
          steering,
          throttle,
          steeringRate,
          throttleApplication,
          rotationIndex: (steeringRate * throttleApplication) / 100
        });
      }
    }

    if (corneringEvents.length === 0) return 0.5;

    const avgRotationIndex = corneringEvents.reduce((sum, e) => sum + e.rotationIndex, 0) / corneringEvents.length;
    
    // Normalize to 0-1 (higher = more rotation-seeking)
    return Math.min(1, Math.max(0, (avgRotationIndex + 5) / 10));
  }

  /**
   * Analyze curb aggression
   * High value = aggressive curb usage
   * Low value = smooth, conservative lines
   */
  static _analyzeCurbAggression(frames) {
    // Detect curb usage via suspension travel or vertical G-force spikes
    const curbEvents = [];
    
    for (let i = 1; i < frames.length; i++) {
      const frame = frames[i];
      const prevFrame = frames[i - 1];
      
      const gForceZ = frame.gForceZ || 0;
      const prevGForceZ = prevFrame.gForceZ || 0;
      const zDelta = Math.abs(gForceZ - prevGForceZ);
      
      // Detect sharp vertical G changes (curb hits)
      if (zDelta > 0.5) {
        const speed = frame.speed || 0;
        curbEvents.push({
          zDelta,
          speed,
          aggression: zDelta * (speed / 100)
        });
      }
    }

    if (curbEvents.length === 0) return 0.5;

    const avgAggression = curbEvents.reduce((sum, e) => sum + e.aggression, 0) / curbEvents.length;
    
    // Normalize to 0-1
    return Math.min(1, avgAggression / 5);
  }

  /**
   * Analyze throttle control smoothness
   */
  static _analyzeThrottleControl(frames) {
    let throttleChanges = 0;
    let totalChange = 0;

    for (let i = 1; i < frames.length; i++) {
      const delta = Math.abs((frames[i].throttle || 0) - (frames[i - 1].throttle || 0));
      if (delta > 5) {
        throttleChanges++;
        totalChange += delta;
      }
    }

    if (throttleChanges === 0) return 1.0;

    const avgChange = totalChange / throttleChanges;
    
    // Lower average change = smoother control (higher score)
    return Math.max(0, 1 - (avgChange / 50));
  }

  /**
   * Analyze lap-to-lap consistency
   */
  static _analyzeConsistency(frames) {
    // This would ideally analyze lap time variance
    // For now, return a placeholder
    return 0.75;
  }

  /**
   * Aggregate multiple session snapshots into total DNA profile
   * @param {Array} sessionSnapshots - Array of session DNA snapshots
   * @param {Object} options - Aggregation options (e.g., recency weighting)
   * @returns {Object} - Aggregated DNA profile
   */
  static aggregateSessionDNA(sessionSnapshots, options = {}) {
    if (!sessionSnapshots || sessionSnapshots.length === 0) {
      return {
        hasProfile: false,
        message: 'No session data available'
      };
    }

    const recencyWeight = options.recencyWeight !== undefined ? options.recencyWeight : 0.3;
    const minSessions = options.minSessions || 3;

    if (sessionSnapshots.length < minSessions) {
      return {
        hasProfile: false,
        message: `Minimum ${minSessions} sessions required for DNA profile`
      };
    }

    // Sort by timestamp (most recent first)
    const sorted = [...sessionSnapshots].sort((a, b) => 
      new Date(b.timestamp) - new Date(a.timestamp)
    );

    // Calculate weighted averages
    let totalWeight = 0;
    const weighted = {
      brakingStyle: 0,
      rotationPreference: 0,
      curbAggression: 0,
      throttleControl: 0,
      consistencyScore: 0
    };

    sorted.forEach((snapshot, index) => {
      // More recent sessions get higher weight
      const weight = Math.pow(1 - recencyWeight, index);
      totalWeight += weight;

      weighted.brakingStyle += snapshot.brakingStyle * weight;
      weighted.rotationPreference += snapshot.rotationPreference * weight;
      weighted.curbAggression += snapshot.curbAggression * weight;
      weighted.throttleControl += (snapshot.throttleControl || 0.5) * weight;
      weighted.consistencyScore += (snapshot.consistencyScore || 0.5) * weight;
    });

    // Normalize
    const aggregatedDNA = {
      brakingStyle: weighted.brakingStyle / totalWeight,
      rotationPreference: weighted.rotationPreference / totalWeight,
      curbAggression: weighted.curbAggression / totalWeight,
      throttleControl: weighted.throttleControl / totalWeight,
      consistencyScore: weighted.consistencyScore / totalWeight,
      
      // Metadata
      sessionCount: sessionSnapshots.length,
      lastUpdated: sorted[0].timestamp,
      dataQuality: this._assessDataQuality(sessionSnapshots)
    };

    return {
      hasProfile: true,
      profile: aggregatedDNA,
      sessions: sessionSnapshots
    };
  }

  /**
   * Assess DNA profile data quality
   */
  static _assessDataQuality(snapshots) {
    const sessionCount = snapshots.length;
    const avgSampleSize = snapshots.reduce((sum, s) => sum + s.sampleSize, 0) / sessionCount;

    if (sessionCount >= 10 && avgSampleSize >= 500) return 'excellent';
    if (sessionCount >= 5 && avgSampleSize >= 300) return 'good';
    if (sessionCount >= 3 && avgSampleSize >= 100) return 'fair';
    return 'limited';
  }

  /**
   * Detect DNA drift between recent and historical sessions
   */
  static detectDNADrift(sessionSnapshots, recentCount = 3) {
    if (sessionSnapshots.length < recentCount * 2) {
      return { hasDrift: false, message: 'Insufficient data for drift detection' };
    }

    const sorted = [...sessionSnapshots].sort((a, b) => 
      new Date(b.timestamp) - new Date(a.timestamp)
    );

    const recent = sorted.slice(0, recentCount);
    const historical = sorted.slice(recentCount);

    const recentDNA = this.aggregateSessionDNA(recent, { recencyWeight: 0 });
    const historicalDNA = this.aggregateSessionDNA(historical, { recencyWeight: 0 });

    if (!recentDNA.hasProfile || !historicalDNA.hasProfile) {
      return { hasDrift: false, message: 'Unable to compute drift' };
    }

    const drift = {
      brakingStyle: recentDNA.profile.brakingStyle - historicalDNA.profile.brakingStyle,
      rotationPreference: recentDNA.profile.rotationPreference - historicalDNA.profile.rotationPreference,
      curbAggression: recentDNA.profile.curbAggression - historicalDNA.profile.curbAggression
    };

    const significantDrift = Object.values(drift).some(d => Math.abs(d) > 0.15);

    return {
      hasDrift: significantDrift,
      drift,
      recentProfile: recentDNA.profile,
      historicalProfile: historicalDNA.profile,
      message: significantDrift 
        ? 'Significant DNA drift detected in recent sessions'
        : 'DNA profile is stable'
    };
  }
}

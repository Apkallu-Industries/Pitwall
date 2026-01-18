/**
 * LapScorer - The "Value System" of the Cathedral
 * 
 * Provides deterministic numeric judgment of a lap based on telemetry frames.
 * Scores are on a 0-100 scale where 100 is "perfect" (approaching sim limits).
 */

class LapScorer {
  /**
   * Main entry point to score a lap
   * @param {Array} lapFrames - Full array of TelemetryFrames for the lap
   * @param {Object} context - Snapshot of IRacingSessionContext
   * @param {Object} rigProfile - The driver's hardware snapshot (pcTier/gearTier)
   */
  scoreLap(lapFrames, context, rigProfile = null) {
    const gearTier = rigProfile?.gearTier || 1;
    const bias = 1.0 + (5 - gearTier) * 0.1; // ResolutionBias: Higher for lower gear (softens score)

    if (!lapFrames || lapFrames.length === 0) {
      const empty = this._getEmptyScore();
      return {
        ...empty,
        rigId: rigProfile?.rigId || null,
        gearTier: gearTier,
        scoringExplanation: this._getScoringExplanation(gearTier, empty)
      };
    }

    const braking = this._scoreBraking(lapFrames, context, gearTier);
    const entry = this._scoreEntry(lapFrames, context, gearTier);
    const rotation = this._scoreRotation(lapFrames, context, gearTier);
    const exit = this._scoreExit(lapFrames, context, gearTier);
    const consistency = this._scoreConsistency(lapFrames, context, bias);
    const incidentPenalty = this._calculateIncidentPenalty(lapFrames, context);

    const rawOverall = this._weightedOverall({
      braking,
      entry,
      rotation,
      exit,
      consistency,
    });

    const overall = Math.max(0, Math.min(100, Math.round(rawOverall + incidentPenalty)));

    const results = {
      overall,
      braking: Math.round(braking),
      entry: Math.round(entry),
      rotation: Math.round(rotation),
      exit: Math.round(exit),
      consistency: Math.round(consistency),
      incidentPenalty,
    };

    return {
      ...results,
      rigId: rigProfile?.rigId || null,
      gearTier: gearTier,
      scoringExplanation: this._getScoringExplanation(gearTier, results)
    };
  }

  // --- Scoring Vectors ---

  _scoreBraking(frames, context, gearTier) {
    let scores = [];
    let isBraking = false;
    let jitterCount = 0;

    for (let i = 1; i < frames.length; i++) {
        const { signals: s } = frames[i];
        const { signals: prevS } = frames[i-1];
        
        if (!s || !s.braking) continue;

        const brake = s.braking.pedal || 0;
        const speedKph = (s.dynamics?.speed || 0) * 3.6;

        // Jitter Detection: If gearTier >= 4 (Loadcell), penalize high-frequency pressure fluctuation
        if (gearTier >= 4 && prevS && prevS.braking) {
            const delta = Math.abs(brake - prevS.braking.pedal);
            if (delta > 0.05 && brake > 0.2) { // Non-smooth pressure change while heavy braking
                jitterCount++;
            }
        }

        // Detect coasting
        if (speedKph > 50 && brake < 0.05 && (!s.throttle || s.throttle.pedal < 0.05)) {
            scores.push(40);
        }

        if (brake > 0.1 && !isBraking) {
            isBraking = true;
        } else if (brake < 0.05 && isBraking) {
            isBraking = false;
            if (prevS && prevS.braking) {
                const releaseGradient = prevS.braking.pedal - brake;
                if (releaseGradient < 0.1) scores.push(95); // High reward for smooth trail release
            }
        }

        if (brake > 0.8) scores.push(90);
        if (s.braking.lockup) scores.push(30);
    }

    // Apply Jitter Penalty for elite gear
    const jitterPenalty = gearTier >= 4 ? Math.max(0, jitterCount * 2) : 0;

    return Math.max(0, this._avg(scores, 75) - jitterPenalty);
  }

  _scoreEntry(frames, context) {
    // Reward: High speed carry into apex radius
    // Currently using a simplified baseline
    return 80; 
  }

  _scoreRotation(frames, context) {
    // Reward: Yaw rate relative to steering (car "points" without scrubbing)
    // Penalize: Understeer (high steering, low yaw)
    let efficiencySum = 0;
    let count = 0;

    for (const f of frames) {
        const { signals: s } = f;
        if (!s || !s.dynamics || !s.steering) continue;

        const speedKph = s.dynamics.speed * 3.6;
        const steer = s.steering.angle || 0;
        const yawRate = s.dynamics.yawRate || 0;

        if (speedKph > 40 && Math.abs(steer) > 0.1) {
            // Simplified yaw/steering efficiency: 
            // In a slide or understeer, yawRate doesn't match steer intent
            const efficiency = Math.min(1.0, Math.abs(yawRate) / (Math.abs(steer) * 0.5 + 0.1));
            efficiencySum += efficiency;
            count++;
        }
    }

    return count > 0 ? (efficiencySum / count) * 100 : 85;
  }

  _scoreExit(frames, context, gearTier) {
    // Reward: Early and smooth throttle application
    let scores = [];
    for (let i = 1; i < frames.length; i++) {
        const { signals: s } = frames[i];
        const { signals: prevS } = frames[i-1];
        
        if (!s || !s.throttle || !prevS || !prevS.throttle) continue;
        
        if (s.throttle.pedal > 0.1 && prevS.throttle.pedal <= 0.1) {
            scores.push(70); 
        }
        
        if (s.throttle.pedal > 0.8) {
            // Higher reward if the rig can handle the torque (High gearTier)
            scores.push(gearTier >= 4 ? 100 : 90); 
        }
    }
    return this._avg(scores, 80);
  }

  _scoreConsistency(frames, context, bias = 1.0) {
    if (!context.lap.bestLap || context.lap.lastNLaps.length === 0) return 100;

    const lastLap = context.lap.lastCompletedLap;
    if (!lastLap) return 100;

    const delta = Math.abs(lastLap.lapTime - context.lap.bestLap.lapTime);
    let score = 60;
    if (delta < 100) score = 98;
    else if (delta < 500) score = 90;
    else if (delta < 1000) score = 80;

    // Apply Resolution Bias: Softens the score for lower gearTier
    return Math.min(100, score * bias);
  }

  _getScoringExplanation(gearTier, results) {
    if (gearTier >= 4) {
        return "Loadcell precision active: strictly judged for pressure stability.";
    }
    if (gearTier < 3) {
        return "Resolution bias applied: consistency checks softened for sensor noise.";
    }
    return "Standard evaluation: balanced for mid-range hardware.";
  }

  _calculateIncidentPenalty(frames, context) {
    let penalty = 0;
    const incidents = context.session?.incidents || context.flags?.incidentsThisLap || 0;
    
    // Off-tracks are heavy penalties
    penalty -= (incidents * 15);
    
    return Math.max(-100, penalty);
  }

  // --- Helpers ---

  _weightedOverall(s) {
    // Quali mode: favor speed/entry
    // Race mode: favor consistency/exit
    return (
      s.braking * 0.20 +
      s.entry * 0.20 +
      s.rotation * 0.20 +
      s.exit * 0.25 +
      s.consistency * 0.15
    );
  }

  _avg(arr, fallback) {
    if (!arr || arr.length === 0) return fallback;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  _getEmptyScore() {
    return {
      overall: 0,
      braking: 0,
      entry: 0,
      rotation: 0,
      exit: 0,
      consistency: 0,
      incidentPenalty: 0,
    };
  }
}

module.exports = new LapScorer();

/**
 * DNALearningService (Backend)
 * Analyzes telemetry streams to detect "Style Markers" for Driver DNA.
 * Cathedral-V1 Adaptive Intelligence Layer.
 * Ported to CommonJS
 */
class DNALearningService {
  constructor() {
    this.buffer = [];
    this.MAX_BUFFER_SIZE = 500; // ~10 seconds at 50Hz
  }

  /**
   * Processes a telemetry frame and returns detected style markers if a pattern is found.
   */
  processFrame(frame) {
    if (!frame) return null;
    
    // Normalize frame for analysis
    const normalizedFrame = {
      throttle: frame.throttle,
      brake: frame.brake,
      steering: frame.steering,
      speed: frame.speed,
      yawRate: frame.g?.lat || 0, // Using lat G as proxy for yaw rate if not explicitly present
      accelZ: frame.g?.vert || 0
    };

    this.buffer.push(normalizedFrame);
    if (this.buffer.length > this.MAX_BUFFER_SIZE) {
      this.buffer.shift();
    }

    // Only run expensive analysis every ~100 frames
    if (this.buffer.length === this.MAX_BUFFER_SIZE && this.buffer.length % 100 === 0) {
      return this._analyzeBuffer();
    }
    return null;
  }

  _analyzeBuffer() {
    const markers = {
      rotation_preference: this._detectRotationPreference(),
      braking_style: this._detectBrakingStyle(),
      curb_aggression: this._detectCurbAggression()
    };

    return markers;
  }

  /**
   * Detects Trail Braking vs Linear Braking
   */
  _detectBrakingStyle() {
    let trailMarkers = 0;
    for (let i = 1; i < this.buffer.length; i++) {
      const prev = this.buffer[i-1];
      const curr = this.buffer[i];

      if (curr.brake < prev.brake && Math.abs(curr.steering) > Math.abs(prev.steering) && curr.brake > 0.1) {
        trailMarkers++;
      }
    }

    const ratio = trailMarkers / this.buffer.length;
    return ratio > 0.15 ? 'late_trail' : 'early_linear';
  }

  /**
   * Detects preference for loose rear vs tight front
   */
  _detectRotationPreference() {
    let looseCount = 0;
    for (const frame of this.buffer) {
      if (Math.abs(frame.yawRate) > Math.abs(frame.steering) * 1.5 && frame.speed > 50) {
        looseCount++;
      }
    }

    const ratio = looseCount / this.buffer.length;
    if (ratio > 0.2) return 'rotate';
    if (ratio < 0.05) return 'stable';
    return 'balanced';
  }

  /**
   * Detects vertical G-force spikes consistent with curb strikes
   */
  _detectCurbAggression() {
    let spikes = 0;
    const G_THRESHOLD = 2.5;

    for (const frame of this.buffer) {
      if (Math.abs(frame.accelZ) > G_THRESHOLD) {
        spikes++;
      }
    }

    if (spikes > 10) return 'aggressive';
    if (spikes > 2) return 'moderate';
    return 'avoid';
  }
}

module.exports = new DNALearningService();

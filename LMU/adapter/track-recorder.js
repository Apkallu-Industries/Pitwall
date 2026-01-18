// adapters/lmu/track-recorder.js
// Records car positions during a lap to generate circuit layouts
// Stores track maps in MongoDB for reuse

class TrackRecorder {
  constructor(lmuRestUrl = 'http://localhost:6397') {
    this.lmuRestUrl = lmuRestUrl;
    this.recording = false;
    this.currentRecording = null;
    this.recordings = new Map(); // trackName → { points[], bounds, metadata }
    this.sampleInterval = 100; // ms between samples
    this.minDistanceBetweenPoints = 5; // meters - deduplicate close points
  }

  /**
   * Start recording track layout
   * @param {string} trackName - Name of track being recorded
   */
  startRecording(trackName) {
    if (this.recording) {
      console.warn('[Track Recorder] ⚠️ Already recording');
      return false;
    }

    console.log(`[Track Recorder] 🔴 Recording started: ${trackName}`);
    this.recording = true;
    this.currentRecording = {
      trackName,
      startTime: Date.now(),
      points: [],
      lastPoint: null,
      bounds: {
        minX: Infinity,
        maxX: -Infinity,
        minZ: Infinity,
        maxZ: -Infinity
      }
    };

    return true;
  }

  /**
   * Record a position sample
   * @param {object} positionData - { x, y, z, lapDistance, velocity }
   */
  recordSample(positionData) {
    if (!this.recording || !this.currentRecording) return;

    const { x, y, z } = positionData.carPosition;
    const { lapDistance, carVelocity } = positionData;

    // Deduplicate - skip if too close to last point
    if (this.currentRecording.lastPoint) {
      const dx = x - this.currentRecording.lastPoint.x;
      const dz = z - this.currentRecording.lastPoint.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      
      if (distance < this.minDistanceBetweenPoints) {
        return; // Too close, skip
      }
    }

    // Record point
    const point = {
      x,
      y,
      z,
      lapDistance,
      velocity: carVelocity.velocity,
      timestamp: Date.now() - this.currentRecording.startTime
    };

    this.currentRecording.points.push(point);
    this.currentRecording.lastPoint = point;

    // Update bounds
    const bounds = this.currentRecording.bounds;
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.minZ = Math.min(bounds.minZ, z);
    bounds.maxZ = Math.max(bounds.maxZ, z);
  }

  /**
   * Stop recording and save track layout
   * @returns {object} Recorded track data
   */
  stopRecording() {
    if (!this.recording || !this.currentRecording) {
      console.warn('[Track Recorder] ⚠️ No recording in progress');
      return null;
    }

    console.log(`[Track Recorder] ⏹️ Recording stopped: ${this.currentRecording.trackName}`);
    console.log(`[Track Recorder] 📊 Captured ${this.currentRecording.points.length} points`);

    // Finalize recording
    const recording = {
      ...this.currentRecording,
      endTime: Date.now(),
      duration: Date.now() - this.currentRecording.startTime,
      pointCount: this.currentRecording.points.length
    };

    // Store in memory
    this.recordings.set(recording.trackName, recording);

    // Clean up
    this.recording = false;
    const result = this.currentRecording;
    this.currentRecording = null;

    return result;
  }

  /**
   * Generate SVG path from recorded points
   * @param {string} trackName - Track name
   * @returns {string} SVG path string
   */
  generateSVGPath(trackName) {
    const recording = this.recordings.get(trackName);
    if (!recording) {
      console.warn(`[Track Recorder] ⚠️ No recording found for ${trackName}`);
      return null;
    }

    const { points, bounds } = recording;
    if (points.length < 10) {
      console.warn('[Track Recorder] ⚠️ Not enough points to generate path');
      return null;
    }

    // Normalize coordinates to 0-1000 range
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxZ - bounds.minZ;
    const scale = Math.min(1000 / width, 1000 / height);

    const normalize = (x, z) => ({
      x: (x - bounds.minX) * scale,
      y: (z - bounds.minZ) * scale
    });

    // Generate SVG path
    const firstPoint = normalize(points[0].x, points[0].z);
    let path = `M ${firstPoint.x.toFixed(2)} ${firstPoint.y.toFixed(2)}`;

    for (let i = 1; i < points.length; i++) {
      const point = normalize(points[i].x, points[i].z);
      path += ` L ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    }

    // Close path
    path += ' Z';

    return {
      path,
      viewBox: `0 0 ${(bounds.maxX - bounds.minX) * scale} ${(bounds.maxZ - bounds.minZ) * scale}`,
      width: width * scale,
      height: height * scale,
      bounds
    };
  }

  /**
   * Export track layout as JSON
   * @param {string} trackName - Track name
   * @returns {object} Track layout data
   */
  exportLayout(trackName) {
    const recording = this.recordings.get(trackName);
    if (!recording) return null;

    const svg = this.generateSVGPath(trackName);

    return {
      trackName: recording.trackName,
      recordedAt: new Date(recording.startTime).toISOString(),
      duration: recording.duration,
      pointCount: recording.pointCount,
      bounds: recording.bounds,
      points: recording.points,
      svg: svg ? svg.path : null,
      viewBox: svg ? svg.viewBox : null,
      metadata: {
        version: '1.0',
        source: 'DDRE Track Recorder',
        game: 'Le Mans Ultimate'
      }
    };
  }

  /**
   * Get recorder status
   */
  getStatus() {
    return {
      recording: this.recording,
      currentTrack: this.currentRecording?.trackName || null,
      pointsRecorded: this.currentRecording?.points.length || 0,
      availableLayouts: Array.from(this.recordings.keys())
    };
  }
}

module.exports = TrackRecorder;

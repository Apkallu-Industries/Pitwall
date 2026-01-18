// adapters/lmu/lap-capture.js
// Automatic lap detection and persistence system for LMU telemetry
// Detects lap completion, calculates metrics, stores in MongoDB
// Supports multi-driver tracking for entire field

const EventEmitter = require('events');

/**
 * Lap capture engine - auto-detects and saves completed laps for ALL drivers
 */
class LapCapture extends EventEmitter {
  constructor() {
    super();
    
    // Map of driver ID -> lap state
    this.driverLaps = new Map();
    
    this.trackLength = 0;
    this.isCapturing = false;
    this.sessionInfo = null;
    this.personalBests = new Map(); // "track_car_driver" -> best lap time
  }
  
  /**
   * Initialize capture for a session
   * @param {Object} sessionInfo - Session metadata (track, car, etc.)
   */
  startSession(sessionInfo) {
    this.sessionInfo = sessionInfo;
    this.trackLength = sessionInfo.trackLength || 5000; // Default 5km
    this.isCapturing = true;
    this.driverLaps.clear();
    console.log('[Lap Capture] Session started:', sessionInfo.trackName);
  }
  
  /**
   * Stop capturing laps
   */
  stopSession() {
    this.isCapturing = false;
    this.driverLaps.clear();
    console.log('[Lap Capture] Session stopped');
  }
  
  /**
   * Get or create lap state for a driver
   */
  getDriverLap(driverId) {
    if (!this.driverLaps.has(driverId)) {
      this.driverLaps.set(driverId, {
        driverId,
        lapNumber: null,
        startTime: null,
        startDistance: null,
        previousLapDistance: 0,
        telemetryBuffer: [],
        sectorTimes: [],
        maxSpeed: 0,
        totalSpeed: 0,
        speedSamples: 0,
        fuelStart: null
      });
    }
    return this.driverLaps.get(driverId);
  }
  
  /**
   * Process telemetry sample for a specific driver
   * @param {Object} telemetry - Live telemetry data
   * @param {Object} driverInfo - Driver metadata (driverName, carName, carClass, position, etc.)
   * @returns {Object|null} Completed lap data or null
   */
  processSample(telemetry, driverInfo = {}) {
    if (!this.isCapturing) return null;
    
    const driverId = driverInfo.driverId || driverInfo.driverName || 'Unknown';
    const driverLap = this.getDriverLap(driverId);
    
    const lapDistance = telemetry.lapDistance || 0;
    const lapNumber = telemetry.lapsCompleted || 0;
    const speed = telemetry.speed || 0;
    
    // Detect lap start
    if (driverLap.lapNumber === null) {
      this.startLap(driverLap, telemetry, lapNumber, driverInfo);
      return null;
    }
    
    // Detect lap completion (distance wrapped around)
    const lapCompleted = this.detectLapCompletion(driverLap, lapDistance, lapNumber);
    
    if (lapCompleted) {
      const completedLap = this.finalizeLap(driverLap, telemetry, driverInfo);
      this.startLap(driverLap, telemetry, lapNumber, driverInfo);
      // CRITICAL: Update previousLapDistance after starting new lap to prevent false detection
      driverLap.previousLapDistance = lapDistance;
      return completedLap;
    }
    
    // Buffer telemetry point
    driverLap.telemetryBuffer.push({
      timestamp: new Date(telemetry.timestamp || Date.now()),
      lapDistance: lapDistance,
      carPosition: telemetry.carPosition || { x: 0, y: 0, z: 0 },
      carVelocity: telemetry.carVelocity || { x: 0, y: 0, z: 0 },
      speed: speed,
      sector: telemetry.sector || 0
    });
    
    // Track max speed
    if (speed > driverLap.maxSpeed) {
      driverLap.maxSpeed = speed;
    }
    
    // Track average speed
    driverLap.totalSpeed += speed;
    driverLap.speedSamples++;
    
    // Update previous distance
    driverLap.previousLapDistance = lapDistance;
    
    return null;
  }
  
  /**
   * Start tracking a new lap for a driver
   * @param {Object} driverLap - Driver's lap state
   * @param {Object} telemetry - Current telemetry
   * @param {number} lapNumber - Lap number
   * @param {Object} driverInfo - Driver metadata
   */
  startLap(driverLap, telemetry, lapNumber, driverInfo) {
    this.resetDriverLap(driverLap);
    driverLap.lapNumber = lapNumber;
    driverLap.startTime = Date.now();
    driverLap.startDistance = telemetry.lapDistance || 0;
    driverLap.fuelStart = telemetry.fuel || 100;
    driverLap.driverInfo = driverInfo; // Store for finalization
    
    this.emit('lapStarted', { 
      lapNumber, 
      driverId: driverLap.driverId,
      driverName: driverInfo.driverName 
    });
  }
  
  /**
   * Detect lap completion for a driver
   * @param {Object} driverLap - Driver's lap state
   * @param {number} currentDistance - Current lap distance
   * @param {number} lapNumber - Current lap number
   * @returns {boolean} True if lap completed
   */
  detectLapCompletion(driverLap, currentDistance, lapNumber) {
    // Method 1: Distance wrapped around (crossed finish line)
    const distanceWrapped = currentDistance < driverLap.previousLapDistance && 
                           (driverLap.previousLapDistance - currentDistance) > (this.trackLength * 0.5);
    
    // Method 2: Lap number incremented
    const lapIncremented = lapNumber > driverLap.lapNumber;
    
    return distanceWrapped || lapIncremented;
  }
  
  /**
   * Finalize completed lap for a driver
   * @param {Object} driverLap - Driver's lap state
   * @param {Object} telemetry - Final telemetry sample
   * @param {Object} driverInfo - Driver metadata
   * @returns {Object} Completed lap data
   */
  finalizeLap(driverLap, telemetry, driverInfo) {
    const endTime = Date.now();
    const lapTime = (endTime - driverLap.startTime) / 1000; // seconds
    const avgSpeed = driverLap.speedSamples > 0 
      ? driverLap.totalSpeed / driverLap.speedSamples 
      : 0;
    const fuelUsed = driverLap.fuelStart - (telemetry.fuel || 0);
    
    // Extract sector times (if available)
    const sectors = this.extractSectorTimes(telemetry);
    
    // Check if valid lap (no cuts, penalties)
    const isValid = this.checkLapValidity(telemetry, lapTime);
    
    // Check if personal best
    const trackCarDriverKey = `${this.sessionInfo?.trackName}_${driverInfo.carName}_${driverInfo.driverName}`;
    const currentBest = this.personalBests.get(trackCarDriverKey);
    const isPersonalBest = isValid && (!currentBest || lapTime < currentBest);
    
    if (isPersonalBest) {
      this.personalBests.set(trackCarDriverKey, lapTime);
    }
    
    // Calculate data quality score
    const dataQuality = this.calculateDataQuality(driverLap, lapTime, isValid);
    
    const completedLap = {
      session_id: this.sessionInfo?.sessionId || 'unknown',
      lap_number: driverLap.lapNumber,
      track_name: this.sessionInfo?.trackName || 'Unknown',
      car_name: driverInfo.carName || 'Unknown',
      car_class: driverInfo.carClass || 'Unknown',
      driver_name: driverInfo.driverName || driverLap.driverId,
      car_number: driverInfo.carNumber || null,
      position: driverInfo.position || null,
      lap_time: lapTime,
      is_valid: isValid,
      is_personal_best: isPersonalBest,
      data_quality: dataQuality, // NEW: quality score for AI training
      sectors: sectors,
      telemetry_points: driverLap.telemetryBuffer,
      max_speed: driverLap.maxSpeed,
      avg_speed: avgSpeed,
      fuel_used: fuelUsed,
      created_at: new Date(endTime),
      metadata: {
        telemetry_samples: driverLap.telemetryBuffer.length,
        track_length: this.trackLength,
        is_player: driverInfo.isPlayer || false
      }
    };
    
    this.emit('lapCompleted', completedLap);
    
    const driverLabel = driverInfo.isPlayer ? '👤 Player' : `🤖 ${driverInfo.driverName}`;
    console.log(`[Lap Capture] ${driverLabel} Lap ${driverLap.lapNumber}: ${lapTime.toFixed(3)}s ${isPersonalBest ? '🏆 PB!' : ''}`);
    
    return completedLap;
  }
  
  /**
   * Extract sector times from telemetry
   * @param {Object} telemetry - Current telemetry
   * @returns {Array} Sector times
   */
  extractSectorTimes(telemetry) {
    // Try to extract from telemetry data
    const sectors = [];
    
    if (telemetry.lastSectorTime1 !== undefined && telemetry.lastSectorTime1 > 0) {
      sectors.push(telemetry.lastSectorTime1);
    }
    if (telemetry.lastSectorTime2 !== undefined && telemetry.lastSectorTime2 > 0) {
      sectors.push(telemetry.lastSectorTime2);
    }
    if (telemetry.lastSectorTime3 !== undefined && telemetry.lastSectorTime3 > 0) {
      sectors.push(telemetry.lastSectorTime3);
    }
    
    return sectors;
  }
  
  /**
   * Check if lap is valid (no cuts/penalties)
   * @param {Object} telemetry - Current telemetry
   * @param {number} lapTime - Lap time in seconds
   * @returns {boolean} True if valid
   */
  checkLapValidity(telemetry, lapTime) {
    // Check for penalties
    if (telemetry.penalties && telemetry.penalties > 0) {
      return false;
    }
    
    // Check for cuts (if available in telemetry)
    if (telemetry.cuts && telemetry.cuts > 0) {
      return false;
    }
    
    // Sanity check: Lap times must be realistic
    // Minimum: 30s (prevents formation laps, false starts, data corruption)
    // Maximum: 600s / 10 minutes (prevents outliers, paused sessions)
    if (lapTime < 30 || lapTime > 600) {
      console.warn(`[Lap Validation] ⚠️ Rejected lap: ${lapTime.toFixed(3)}s (out of valid range 30-600s)`);
      return false;
    }
    
    // Track-specific validation (optional enhancement)
    const trackName = this.sessionInfo?.trackName?.toLowerCase() || '';
    
    // Circuit de la Sarthe (Le Mans) - expect 180-300s for GT3/LMP2
    if (trackName.includes('sarthe') || trackName.includes('le mans')) {
      if (lapTime < 180 || lapTime > 300) {
        console.warn(`[Lap Validation] ⚠️ Rejected Le Mans lap: ${lapTime.toFixed(3)}s (expected 180-300s)`);
        return false;
      }
    }
    
    // Spa-Francorchamps - expect 120-180s for GT3
    if (trackName.includes('spa') || trackName.includes('francorchamps')) {
      if (lapTime < 120 || lapTime > 180) {
        console.warn(`[Lap Validation] ⚠️ Rejected Spa lap: ${lapTime.toFixed(3)}s (expected 120-180s)`);
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * Calculate data quality score for AI training suitability
   * @param {Object} driverLap - Driver's lap state
   * @param {number} lapTime - Lap time in seconds
   * @param {boolean} isValid - Lap validity
   * @returns {string} Quality rating: 'excellent', 'good', 'fair', 'poor', 'corrupted'
   */
  calculateDataQuality(driverLap, lapTime, isValid) {
    if (!isValid) return 'poor';
    
    // Check telemetry density (samples per lap)
    const samples = driverLap.telemetryBuffer.length;
    const expectedSamples = Math.round(lapTime * 30); // 30 Hz ideal
    const samplingRatio = samples / expectedSamples;
    
    // Excellent: >80% of expected samples, realistic lap time
    if (samplingRatio >= 0.8 && lapTime >= 30 && lapTime <= 600) {
      return 'excellent';
    }
    
    // Good: >50% of expected samples
    if (samplingRatio >= 0.5) {
      return 'good';
    }
    
    // Fair: >20% of expected samples
    if (samplingRatio >= 0.2) {
      return 'fair';
    }
    
    // Poor: Very low sampling or suspicious timing
    if (samplingRatio < 0.2 || lapTime < 30 || lapTime > 600) {
      return 'poor';
    }
    
    // Corrupted: Obvious data issues
    if (lapTime < 1 || lapTime > 1000 || samples < 5) {
      return 'corrupted';
    }
    
    return 'fair';
  }
  
  /**
   * Reset lap state for a driver
   */
  resetDriverLap(driverLap) {
    driverLap.lapNumber = null;
    driverLap.startTime = null;
    driverLap.startDistance = null;
    driverLap.telemetryBuffer = [];
    driverLap.sectorTimes = [];
    driverLap.maxSpeed = 0;
    driverLap.totalSpeed = 0;
    driverLap.speedSamples = 0;
    driverLap.fuelStart = null;
  }
  
  /**
   * Get current lap statistics for all drivers
   * @returns {Array} Array of lap stats per driver
   */
  getCurrentLapStats() {
    if (!this.isCapturing) {
      return [];
    }
    
    const stats = [];
    for (const [driverId, driverLap] of this.driverLaps.entries()) {
      if (driverLap.lapNumber !== null) {
        const elapsed = (Date.now() - driverLap.startTime) / 1000;
        const avgSpeed = driverLap.speedSamples > 0
          ? driverLap.totalSpeed / driverLap.speedSamples
          : 0;
        
        stats.push({
          driverId,
          driverName: driverLap.driverInfo?.driverName || driverId,
          lapNumber: driverLap.lapNumber,
          elapsedTime: elapsed,
          telemetrySamples: driverLap.telemetryBuffer.length,
          maxSpeed: driverLap.maxSpeed,
          avgSpeed: avgSpeed
        });
      }
    }
    
    return stats;
  }
}

module.exports = LapCapture;

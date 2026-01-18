/**
 * LMU Track Geometry Generator
 * 
 * Generates rich track visualization data from raw telemetry:
 * - Centerline spline (track path)
 * - Racing line (optimal path from traces)
 * - Track width (boundaries detection)
 * - Corner zones (speed/steering analysis)
 * - Pit lane detection
 * - Sector markers
 * 
 * NO dependencies on iRacing or legacy systems.
 * Pure DDRE telemetry-driven geometry generation.
 */

class TrackGeometryGenerator {
  constructor() {
    this.sessions = new Map(); // trackName -> session data
    this.debugMode = false;
  }

  /**
   * Start collecting telemetry for a new track
   * @param {string} trackName - Track identifier
   */
  startSession(trackName) {
    console.log(`[TrackGeometry] 🎯 Starting geometry collection for ${trackName} (ALL CARS)`);
    
    this.sessions.set(trackName, {
      trackName,
      startTime: Date.now(),
      carData: new Map(), // carId -> { samples, lastLapDistance, completedLaps }
      completedLaps: [], // All completed laps from all cars
      targetLaps: 3, // Need 3 clean laps total (from any car)
      status: 'collecting',
      sampleCount: 0
    });
  }

  /**
   * Add telemetry sample to current session (from ANY car)
   * @param {string} trackName - Track identifier
   * @param {object} telemetry - Telemetry data point
   * @param {string} carId - Unique car identifier (driverName + vehicleClass)
   */
  addSample(trackName, telemetry, carId = 'unknown') {
    const session = this.sessions.get(trackName);
    if (!session || session.status !== 'collecting') return;

    const { carPosition, carVelocity, lapDistance, lapsCompleted, steering, throttle, brake, gear, pitState } = telemetry;
    
    // Skip invalid data
    if (!carPosition || !carVelocity) return;
    if (pitState && pitState !== 'None') return; // Skip pit lane samples

    const sample = {
      x: carPosition.x,
      z: -carPosition.z, // INVERT Z-axis for correct 2D map direction
      speed: carVelocity.velocity,
      steering: steering || 0,
      throttle: throttle || 0,
      brake: brake || 0,
      gear: gear || 1,
      lapDistance: lapDistance || 0,
      timestamp: Date.now()
    };

    // Get or create car tracking entry
    if (!session.carData.has(carId)) {
      session.carData.set(carId, {
        samples: [],
        lastLapDistance: lapDistance,
        lastLapNumber: lapsCompleted || 0,
        completedLaps: 0,
        lapStartTime: Date.now()
      });
      console.log(`[TrackGeometry] 🚗 Tracking new car: ${carId} (starting at lap ${lapsCompleted || 0})`);
    }

    const carEntry = session.carData.get(carId);

    // RELIABLE lap completion detection using lap number increment
    const currentLapNumber = lapsCompleted || 0;
    const lapNumberIncreased = currentLapNumber > carEntry.lastLapNumber;
    const hasMinimumSamples = carEntry.samples.length >= 50; // Require good coverage (50 samples at 1Hz = 50s minimum)
    const lapDurationMs = Date.now() - carEntry.lapStartTime;
    const hasReasonableDuration = lapDurationMs > 30000; // At least 30 seconds

    // DEBUG: Log every lap increment attempt
    if (this.debugMode && lapNumberIncreased) {
      console.log(`[TrackGeometry DEBUG] ${carId}: LAP INCREMENT detected! lapNum=${currentLapNumber}, lastLapNum=${carEntry.lastLapNumber}, samples=${carEntry.samples.length}, duration=${(lapDurationMs/1000).toFixed(1)}s, hasMinSamples=${hasMinimumSamples}, hasMinDuration=${hasReasonableDuration}`);
    }
    
    if (this.debugMode && session.sampleCount % 500 === 0) {
      console.log(`[TrackGeometry DEBUG] ${carId}: lapNum=${currentLapNumber}, lastLapNum=${carEntry.lastLapNumber}, samples=${carEntry.samples.length}, duration=${(lapDurationMs/1000).toFixed(1)}s`);
    }

    if (lapNumberIncreased && hasMinimumSamples && hasReasonableDuration) {
      this.completeLap(trackName, carId, carEntry.samples, lapDurationMs);
      carEntry.samples = []; // Reset for new lap
      carEntry.completedLaps++;
      carEntry.lapStartTime = Date.now();
      carEntry.lastLapNumber = currentLapNumber;
    }

    carEntry.samples.push(sample);
    carEntry.lastLapDistance = lapDistance;
    session.sampleCount++;

    // Log progress every 1000 samples
    if (session.sampleCount % 1000 === 0) {
      console.log(`[TrackGeometry] 📊 Collected ${session.sampleCount} samples from ${session.carData.size} cars (${session.completedLaps.length}/${session.targetLaps} laps)`);
    }
  }

  /**
   * Complete current lap and add to session's completed laps
   * @param {string} trackName - Track identifier
   * @param {string} carId - Car identifier
   * @param {Array} samples - Lap samples
   * @param {number} lapDurationMs - Lap duration in milliseconds
   */
  completeLap(trackName, carId, samples, lapDurationMs) {
    const session = this.sessions.get(trackName);
    if (!session || samples.length < 50) return; // Need minimum samples (50 at 1Hz = 50 seconds)

    const lap = {
      carId,
      samples: [...samples],
      lapNumber: session.completedLaps.length + 1,
      duration: lapDurationMs,
      avgSpeed: samples.reduce((sum, s) => sum + s.speed, 0) / samples.length
    };

    session.completedLaps.push(lap);

    console.log(`[TrackGeometry] ✅ Lap ${lap.lapNumber} completed by ${carId} (${lap.samples.length} samples, ${(lap.duration / 1000).toFixed(1)}s, ${(lap.avgSpeed * 3.6).toFixed(1)} km/h avg)`);

    // Check if we have enough laps to generate geometry
    if (session.completedLaps.length >= session.targetLaps) {
      this.generateGeometry(trackName);
    }
  }

  /**
   * Generate track geometry from collected laps
   * @param {string} trackName - Track identifier
   * @returns {object} TrackMapData structure
   */
  generateGeometry(trackName) {
    const session = this.sessions.get(trackName);
    if (!session || session.completedLaps.length < 1) {
      console.warn(`[TrackGeometry] ⚠️ Not enough laps for ${trackName}`);
      return null;
    }

    console.log(`[TrackGeometry] 🔨 Generating geometry from ${session.completedLaps.length} laps (${session.carData.size} cars)...`);

    // Step 1: Normalize all lap traces
    const normalizedLaps = session.completedLaps.map(lap => this.normalizeLap(lap.samples));

    // Step 2: Align laps to same origin/scale
    const alignedLaps = this.alignLaps(normalizedLaps);

    // Step 3: Generate centerline from aligned laps
    const centerline = this.generateCenterline(alignedLaps);

    // Step 4: Detect racing line (most consistent path)
    const racingLine = this.generateRacingLine(alignedLaps);

    // Step 5: Calculate track width at each point
    const trackWidth = this.calculateTrackWidth(centerline, alignedLaps);

    // Step 6: Detect corner zones
    const corners = this.detectCorners(centerline, session.completedLaps[0].samples);

    // Step 7: Calculate sectors (simple thirds for now)
    const sectors = this.calculateSectors(centerline);

    const geometry = {
      trackName,
      generatedAt: new Date().toISOString(),
      lapCount: session.completedLaps.length,
      carCount: session.carData.size,
      sampleCount: session.sampleCount,
      centerline,
      racingLine,
      trackWidth,
      corners,
      sectors,
      bounds: this.calculateBounds(centerline),
      metadata: {
        totalSamples: session.completedLaps.reduce((sum, lap) => sum + lap.samples.length, 0),
        avgLapTime: session.completedLaps.reduce((sum, lap) => sum + lap.duration, 0) / session.completedLaps.length,
        trackLength: this.estimateTrackLength(centerline),
        carsContributed: session.carData.size
      }
    };

    console.log(`[TrackGeometry] ✨ Geometry generated for ${trackName}:`, {
      centerlinePoints: centerline.length,
      racingLinePoints: racingLine.length,
      corners: corners.length,
      trackLength: geometry.metadata.trackLength.toFixed(0) + 'm',
      carsUsed: session.carData.size
    });

    session.status = 'ready';
    session.geometry = geometry;

    return geometry;
  }

  /**
   * Normalize lap coordinates to 0-1000 range
   * @param {array} samples - Raw telemetry samples
   * @returns {array} Normalized samples
   */
  normalizeLap(samples) {
    // Find bounds
    const bounds = samples.reduce((acc, s) => ({
      minX: Math.min(acc.minX, s.x),
      maxX: Math.max(acc.maxX, s.x),
      minZ: Math.min(acc.minZ, s.z),
      maxZ: Math.max(acc.maxZ, s.z)
    }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });

    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxZ - bounds.minZ;
    const scale = Math.min(1000 / width, 1000 / height);

    return samples.map(s => ({
      ...s,
      x: (s.x - bounds.minX) * scale,
      z: (s.z - bounds.minZ) * scale,
      lapDistPct: s.lapDistance / Math.max(...samples.map(s => s.lapDistance))
    }));
  }

  /**
   * Align multiple laps to same coordinate system
   * @param {array} laps - Array of normalized lap traces
   * @returns {array} Aligned laps
   */
  alignLaps(laps) {
    if (laps.length === 0) return [];

    // Use first lap as reference
    const reference = laps[0];
    
    // For now, simple alignment - could add rotation/translation optimization
    return laps.map(lap => {
      // Resample to same number of points for easier comparison
      return this.resampleLap(lap, reference.length);
    });
  }

  /**
   * Resample lap to specific number of points
   * @param {array} samples - Input samples
   * @param {number} targetCount - Desired sample count
   * @returns {array} Resampled points
   */
  resampleLap(samples, targetCount) {
    if (samples.length === 0) return [];
    
    const resampled = [];
    const step = (samples.length - 1) / (targetCount - 1);

    for (let i = 0; i < targetCount; i++) {
      const idx = Math.min(Math.floor(i * step), samples.length - 1);
      resampled.push(samples[idx]);
    }

    return resampled;
  }

  /**
   * Generate centerline from multiple aligned laps
   * @param {array} alignedLaps - Aligned lap traces
   * @returns {array} Centerline points
   */
  generateCenterline(alignedLaps) {
    if (alignedLaps.length === 0) return [];

    const pointCount = alignedLaps[0].length;
    const centerline = [];

    // Average position at each point across all laps
    for (let i = 0; i < pointCount; i++) {
      const points = alignedLaps.map(lap => lap[i]);
      
      const avgX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
      const avgZ = points.reduce((sum, p) => sum + p.z, 0) / points.length;
      const avgSpeed = points.reduce((sum, p) => sum + p.speed, 0) / points.length;
      const lapDistPct = points[0].lapDistPct || i / pointCount;

      centerline.push({
        x: avgX,
        y: avgZ, // Use z as y for 2D rendering
        speed: avgSpeed,
        lapDistPct
      });
    }

    // Simplify centerline (Ramer-Douglas-Peucker)
    return this.simplifyPath(centerline, 2.0); // 2 unit epsilon
  }

  /**
   * Generate racing line (optimal path from fastest laps)
   * @param {array} alignedLaps - Aligned lap traces
   * @returns {array} Racing line points
   */
  generateRacingLine(alignedLaps) {
    if (alignedLaps.length === 0) return [];

    // For now, racing line = centerline
    // TODO: Weight towards faster lap traces
    return this.generateCenterline(alignedLaps);
  }

  /**
   * Calculate track width at each centerline point
   * @param {array} centerline - Centerline points
   * @param {array} alignedLaps - All lap traces
   * @returns {array} Width values
   */
  calculateTrackWidth(centerline, alignedLaps) {
    if (centerline.length === 0 || alignedLaps.length === 0) return [];

    const widths = centerline.map((center, idx) => {
      // Get all lap points at this index
      const lapPoints = alignedLaps.map(lap => lap[idx]);

      // Calculate lateral deviation from center
      const deviations = lapPoints.map(p => {
        const dx = p.x - center.x;
        const dz = p.z - center.y;
        return Math.sqrt(dx * dx + dz * dz);
      });

      // Use 95th percentile to exclude outliers
      deviations.sort((a, b) => a - b);
      const p95Index = Math.floor(deviations.length * 0.95);
      
      return deviations[p95Index] * 2; // Width = deviation * 2
    });

    return widths;
  }

  /**
   * Detect corner zones from speed and steering analysis
   * @param {array} centerline - Centerline points
   * @param {array} referenceLap - Sample lap for analysis
   * @returns {array} Corner zones
   */
  detectCorners(centerline, referenceLap) {
    const corners = [];
    const minCornerSpeed = 50; // m/s threshold (180 km/h)
    const windowSize = 10;

    for (let i = windowSize; i < referenceLap.length - windowSize; i++) {
      const point = referenceLap[i];
      
      // Look for speed minima
      const isMinimum = referenceLap
        .slice(i - windowSize, i + windowSize)
        .every(p => point.speed <= p.speed);

      if (isMinimum && point.speed < minCornerSpeed) {
        // Avoid duplicate corners too close together
        const tooClose = corners.some(c => Math.abs(c.apexIndex - i) < windowSize * 3);
        if (tooClose) continue;

        // Find entry point (braking starts)
        let entryIndex = i;
        for (let j = i - 1; j >= Math.max(0, i - 50); j--) {
          if (referenceLap[j].speed - referenceLap[j + 1].speed > 5) {
            entryIndex = j;
            break;
          }
        }

        // Find exit point (acceleration resumes)
        let exitIndex = i;
        for (let j = i + 1; j < Math.min(referenceLap.length, i + 50); j++) {
          if (referenceLap[j].speed - referenceLap[j - 1].speed > 5) {
            exitIndex = j;
            break;
          }
        }

        const corner = {
          name: `T${corners.length + 1}`,
          entryIndex,
          apexIndex: i,
          exitIndex,
          entrySpeed: referenceLap[entryIndex].speed,
          apexSpeed: point.speed,
          exitSpeed: referenceLap[exitIndex].speed,
          lapDistPct: point.lapDistance / Math.max(...referenceLap.map(s => s.lapDistance))
        };

        corners.push(corner);
      }
    }

    console.log(`[TrackGeometry] 🏁 Detected ${corners.length} corners`);
    return corners;
  }

  /**
   * Calculate sector boundaries (simple thirds)
   * @param {array} _centerline - Centerline points (unused for now)
   * @returns {array} Sector definitions
   */
  calculateSectors(_centerline) {
    return [
      { number: 1, startPct: 0.0, endPct: 0.333, name: 'Sector 1' },
      { number: 2, startPct: 0.333, endPct: 0.666, name: 'Sector 2' },
      { number: 3, startPct: 0.666, endPct: 1.0, name: 'Sector 3' }
    ];
  }

  /**
   * Calculate bounds for viewport
   * @param {array} points - Track points
   * @returns {object} Bounding box
   */
  calculateBounds(points) {
    if (points.length === 0) return { minX: 0, maxX: 1000, minY: 0, maxY: 1000 };

    return points.reduce((acc, p) => ({
      minX: Math.min(acc.minX, p.x),
      maxX: Math.max(acc.maxX, p.x),
      minY: Math.min(acc.minY, p.y),
      maxY: Math.max(acc.maxY, p.y)
    }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
  }

  /**
   * Estimate track length from centerline
   * @param {array} centerline - Centerline points
   * @returns {number} Length in meters
   */
  estimateTrackLength(centerline) {
    let length = 0;
    for (let i = 1; i < centerline.length; i++) {
      const dx = centerline[i].x - centerline[i - 1].x;
      const dy = centerline[i].y - centerline[i - 1].y;
      length += Math.sqrt(dx * dx + dy * dy);
    }
    return length;
  }

  /**
   * Simplify path using Ramer-Douglas-Peucker algorithm
   * @param {array} points - Input points
   * @param {number} epsilon - Simplification tolerance
   * @returns {array} Simplified points
   */
  simplifyPath(points, epsilon) {
    if (points.length <= 2) return points;

    // Find point with maximum distance from line
    let maxDistance = 0;
    let maxIndex = 0;

    const start = points[0];
    const end = points[points.length - 1];

    for (let i = 1; i < points.length - 1; i++) {
      const distance = this.perpendicularDistance(points[i], start, end);
      if (distance > maxDistance) {
        maxDistance = distance;
        maxIndex = i;
      }
    }

    // If max distance > epsilon, recursively simplify
    if (maxDistance > epsilon) {
      const left = this.simplifyPath(points.slice(0, maxIndex + 1), epsilon);
      const right = this.simplifyPath(points.slice(maxIndex), epsilon);
      return [...left.slice(0, -1), ...right];
    } else {
      return [start, end];
    }
  }

  /**
   * Calculate perpendicular distance from point to line
   * @param {object} point - Point to test
   * @param {object} lineStart - Line start
   * @param {object} lineEnd - Line end
   * @returns {number} Distance
   */
  perpendicularDistance(point, lineStart, lineEnd) {
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;

    const norm = Math.sqrt(dx * dx + dy * dy);
    if (norm === 0) return 0;

    return Math.abs(
      (dy * point.x - dx * point.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / norm
    );
  }

  /**
   * Get geometry for a track
   * @param {string} trackName - Track identifier
   * @returns {object|null} Generated geometry or null
   */
  getGeometry(trackName) {
    const session = this.sessions.get(trackName);
    return session?.geometry || null;
  }

  /**
   * Get generation status for track
   * @param {string} trackName - Track identifier
   * @returns {object} Status information
   */
  getStatus(trackName) {
    const session = this.sessions.get(trackName);
    if (!session) {
      return { status: 'not-started', lapsCollected: 0, lapsNeeded: 3, carsTracked: 0 };
    }

    return {
      status: session.status,
      lapsCollected: session.completedLaps.length,
      lapsNeeded: session.targetLaps,
      carsTracked: session.carData.size,
      totalSamples: session.sampleCount,
      progress: session.completedLaps.length / session.targetLaps
    };
  }

  /**
   * Enable debug output
   */
  enableDebug() {
    this.debugMode = true;
    console.log('[TrackGeometry] 🐛 Debug mode enabled');
  }
}

module.exports = { TrackGeometryGenerator };

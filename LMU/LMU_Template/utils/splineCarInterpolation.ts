/**
 * Spline-Based Car Interpolation System
 * 
 * Attaches moving cars to the track geometry generator's spline (centerline/racing line)
 * for smooth, physics-accurate positioning. Eliminates jitter from raw telemetry coordinates.
 * 
 * Key Features:
 * - Catmull-Rom spline interpolation for smooth curves
 * - Lap distance percentage mapping to spline points
 * - Velocity-based heading calculation for car orientation
 * - Support for both centerline and racing line splines
 * 
 * Usage:
 *   const spline = new TrackSpline(geometryData.centerline);
 *   const carPos = spline.getPositionAtLapDist(0.523); // 52.3% through lap
 */

export interface SplinePoint {
  x: number;
  y: number;
  lapDistPct?: number;
  speed?: number;
}

export interface CarSplinePosition {
  x: number;
  y: number;
  heading: number; // Radians, direction of travel
  speed?: number;
  lapDistPct: number;
}

/**
 * Catmull-Rom spline implementation for smooth interpolation
 * Provides C1 continuity (smooth first derivative) for natural-looking car motion
 */
export class TrackSpline {
  private points: SplinePoint[];
  private isClosed: boolean; // True for circuit tracks (closed loop)

  constructor(points: SplinePoint[], closed = true) {
    if (!points || points.length < 2) {
      throw new Error('TrackSpline requires at least 2 points');
    }
    
    this.points = [...points];
    this.isClosed = closed;
    
    // Ensure lapDistPct is set on all points
    this.normalizeDistances();
  }

  /**
   * Normalize lap distance percentages if not present
   */
  private normalizeDistances(): void {
    // If points already have lapDistPct, ensure they're sorted
    if (this.points.every(p => p.lapDistPct !== undefined)) {
      this.points.sort((a, b) => (a.lapDistPct || 0) - (b.lapDistPct || 0));
      return;
    }

    // Calculate cumulative distance and assign percentages
    let totalDistance = 0;
    const distances: number[] = [0];

    for (let i = 1; i < this.points.length; i++) {
      const dx = this.points[i].x - this.points[i - 1].x;
      const dy = this.points[i].y - this.points[i - 1].y;
      totalDistance += Math.sqrt(dx * dx + dy * dy);
      distances.push(totalDistance);
    }

    // Handle closed loop - add distance back to start
    if (this.isClosed && this.points.length > 2) {
      const dx = this.points[0].x - this.points[this.points.length - 1].x;
      const dy = this.points[0].y - this.points[this.points.length - 1].y;
      totalDistance += Math.sqrt(dx * dx + dy * dy);
    }

    // Assign percentages
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].lapDistPct = totalDistance > 0 ? distances[i] / totalDistance : 0;
    }
  }

  /**
   * Get interpolated position at specific lap distance percentage
   * @param lapDistPct - Lap distance as percentage (0.0 to 1.0)
   * @param _useRacingLine - If true, prefer racing line optimization (future feature)
   * @returns Position, heading, and speed at that point
   */
  getPositionAtLapDist(lapDistPct: number, _useRacingLine = false): CarSplinePosition {
    // Normalize to 0-1 range (handle wrap-around)
    const normalizedPct = ((lapDistPct % 1) + 1) % 1;

    // Find the segment containing this percentage
    const { segmentIndex, localT } = this.findSegment(normalizedPct);

    // Get the 4 control points for Catmull-Rom interpolation
    const p0 = this.getControlPoint(segmentIndex - 1);
    const p1 = this.getControlPoint(segmentIndex);
    const p2 = this.getControlPoint(segmentIndex + 1);
    const p3 = this.getControlPoint(segmentIndex + 2);

    // Interpolate position using Catmull-Rom
    const position = this.catmullRomInterpolate(p0, p1, p2, p3, localT);

    // Calculate heading (direction of travel) from tangent
    const tangent = this.catmullRomTangent(p0, p1, p2, p3, localT);
    const heading = Math.atan2(tangent.y, tangent.x);

    // Interpolate speed if available
    let speed: number | undefined;
    if (p1.speed !== undefined && p2.speed !== undefined) {
      speed = p1.speed + (p2.speed - p1.speed) * localT;
    }

    return {
      x: position.x,
      y: position.y,
      heading,
      speed,
      lapDistPct: normalizedPct
    };
  }

  /**
   * Find which segment contains the target lap distance percentage
   */
  private findSegment(targetPct: number): { segmentIndex: number; localT: number } {
    // Binary search would be faster for large point counts, but linear is fine for typical track data
    for (let i = 0; i < this.points.length - 1; i++) {
      const p1Pct = this.points[i].lapDistPct || 0;
      const p2Pct = this.points[i + 1].lapDistPct || 0;

      if (targetPct >= p1Pct && targetPct <= p2Pct) {
        const segmentRange = p2Pct - p1Pct;
        const localT = segmentRange > 0 ? (targetPct - p1Pct) / segmentRange : 0;
        return { segmentIndex: i, localT };
      }
    }

    // Handle wrap-around for closed tracks
    if (this.isClosed) {
      const lastPct = this.points[this.points.length - 1].lapDistPct || 1;
      if (targetPct >= lastPct) {
        const segmentRange = 1.0 - lastPct;
        const localT = segmentRange > 0 ? (targetPct - lastPct) / segmentRange : 0;
        return { segmentIndex: this.points.length - 1, localT };
      }
    }

    // Fallback: clamp to last segment
    return { segmentIndex: this.points.length - 2, localT: 1.0 };
  }

  /**
   * Get control point with wrap-around for closed tracks
   */
  private getControlPoint(index: number): SplinePoint {
    const len = this.points.length;
    
    if (this.isClosed) {
      // Wrap around for closed loop
      const wrappedIndex = ((index % len) + len) % len;
      return this.points[wrappedIndex];
    } else {
      // Clamp for open path
      const clampedIndex = Math.max(0, Math.min(len - 1, index));
      return this.points[clampedIndex];
    }
  }

  /**
   * Catmull-Rom spline interpolation
   * Provides smooth curves through control points with C1 continuity
   */
  private catmullRomInterpolate(
    p0: SplinePoint,
    p1: SplinePoint,
    p2: SplinePoint,
    p3: SplinePoint,
    t: number
  ): { x: number; y: number } {
    const t2 = t * t;
    const t3 = t2 * t;

    // Catmull-Rom basis matrix coefficients
    const x = 0.5 * (
      (2 * p1.x) +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3
    );

    const y = 0.5 * (
      (2 * p1.y) +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
    );

    return { x, y };
  }

  /**
   * Calculate tangent (derivative) for heading calculation
   */
  private catmullRomTangent(
    p0: SplinePoint,
    p1: SplinePoint,
    p2: SplinePoint,
    p3: SplinePoint,
    t: number
  ): { x: number; y: number } {
    const t2 = t * t;

    // First derivative of Catmull-Rom
    const x = 0.5 * (
      (-p0.x + p2.x) +
      2 * (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t +
      3 * (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t2
    );

    const y = 0.5 * (
      (-p0.y + p2.y) +
      2 * (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t +
      3 * (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t2
    );

    return { x, y };
  }

  /**
   * Get total point count
   */
  getPointCount(): number {
    return this.points.length;
  }

  /**
   * Get all raw spline points (for debugging/visualization)
   */
  getRawPoints(): SplinePoint[] {
    return [...this.points];
  }
}

/**
 * Factory function to create TrackSpline from geometry generator output
 * @param geometryData - Output from TrackGeometryGenerator
 * @param preferRacingLine - Use racing line instead of centerline (default: true)
 */
export function createSplineFromGeometry(
  geometryData: {
    centerline?: SplinePoint[];
    racingLine?: SplinePoint[];
  },
  preferRacingLine = true
): TrackSpline | null {
  const points = preferRacingLine
    ? geometryData.racingLine || geometryData.centerline
    : geometryData.centerline || geometryData.racingLine;

  if (!points || points.length < 2) {
    console.warn('[TrackSpline] No valid geometry data available');
    return null;
  }

  return new TrackSpline(points, true); // Assume closed circuit
}

/**
 * Batch process multiple cars for efficient spline positioning
 * Useful when rendering 20+ cars on track
 */
export function batchInterpolateCarPositions(
  spline: TrackSpline,
  cars: Array<{ lapDistance: number; carClass?: string }>
): Array<CarSplinePosition & { carClass?: string }> {
  return cars.map(car => {
    // Normalize lap distance to percentage (assuming max distance is normalized)
    const lapDistPct = car.lapDistance; // Already normalized in telemetry
    const position = spline.getPositionAtLapDist(lapDistPct);
    
    return {
      ...position,
      carClass: car.carClass
    };
  });
}

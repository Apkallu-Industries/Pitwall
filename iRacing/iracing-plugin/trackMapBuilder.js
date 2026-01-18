// iracing-plugin/trackMapBuilder.js
import { db } from './db.js';

const MIN_CAPTURE_DISTANCE_M_SQ = 2 * 2;
const VALID_TRACK_SURFACES = new Set([3, 4, 5, 6, 7, "asphalt", "OnTrack", "on_track"]);

export class TrackMapBuilder {
  constructor(trackName, sectors, onSegmentComplete) {
    this.trackName = trackName;
    this.sectors = sectors || []; // Can be empty for non-sectored tracks
    this.onSegmentComplete = onSegmentComplete;
    this.isSectored = this.sectors.length > 0;
    
    this.segments = new Map();
    this.resetCaptureState();
    this.loadExistingSegments();
  }

  resetCaptureState() {
    this.isCapturing = false;
    this.currentPoints = [];
    this.lastPoint = null;
    this.lastLapDist = -1;
    this.currentSectorIndex = -1;
  }

  loadExistingSegments() {
    try {
      const rows = db.prepare('SELECT segment_id, segment_json FROM track_segments WHERE track_name = ?').all(this.trackName);
      rows.forEach(row => {
        this.segments.set(row.segment_id, JSON.parse(row.segment_json));
      });
      console.log(`[TrackMapBuilder] Loaded ${this.segments.size} existing segments for ${this.trackName}.`);
    } catch (e) {
      console.error(`[TrackMapBuilder] Failed to load existing segments:`, e.message);
    }
  }

  addPoint(telemetry, playerCarIdx) {
    if (!telemetry || playerCarIdx < 0) return;

    const lapDist = telemetry.LapDist;
    const posX = telemetry.CarIdxPosX?.[playerCarIdx];
    const posZ = telemetry.CarIdxPosZ?.[playerCarIdx];
    const onPitRoad = telemetry.OnPitRoad;
    const trackSurface = telemetry.CarIdxTrackSurface?.[playerCarIdx];
    const speed = telemetry.Speed;
    const isOnTrack = telemetry.IsOnTrack;

    if (typeof lapDist !== 'number' || typeof posX !== 'number' || typeof posZ !== 'number') return;
    
    // --- Fallback for non-sectored tracks (old behavior) ---
    if (!this.isSectored) {
        if (!this.isCapturing && this.lastLapDist > 100 && lapDist < 100 && !onPitRoad) {
            this.isCapturing = true;
            this.currentPoints = [];
            console.log('[TrackMapBuilder] Non-sectored track: Lap start detected, starting capture.');
        }
        if (this.isCapturing && this.lastLapDist > lapDist + 1000) { // Wrapped around
            console.log(`[TrackMapBuilder] Non-sectored track: Lap end detected. Captured ${this.currentPoints.length} points.`);
            const segmentId = 'full_lap';
            this.segments.set(segmentId, this.currentPoints);
            this.onSegmentComplete(segmentId, this.currentPoints);
            this.resetCaptureState(); // Ready for another lap if needed, though usually one is enough
        }
        if (this.isCapturing && (onPitRoad || (!VALID_TRACK_SURFACES.has(trackSurface) && !isOnTrack))) {
            console.log('[TrackMapBuilder] Non-sectored track: Invalid lap, resetting capture.');
            this.resetCaptureState();
        }
    }
    // --- Logic for sectored tracks ---
    else {
        let sectorIdx = -1;
        for (let i = 0; i < this.sectors.length; i++) {
            if (lapDist >= this.sectors[i].startMeter && lapDist < this.sectors[i].endMeter) {
                sectorIdx = i;
                break;
            }
        }

        if (sectorIdx !== -1 && this.currentSectorIndex !== sectorIdx && !onPitRoad) {
            // We just entered a new sector. Finalize the previous one if we were capturing.
            if (this.isCapturing && this.currentPoints.length > 5) {
                const completedSector = this.sectors[this.currentSectorIndex];
                if (!this.segments.has(completedSector.id)) {
                    console.log(`[TrackMapBuilder] Completed sector: ${completedSector.name}. Captured ${this.currentPoints.length} points.`);
                    this.segments.set(completedSector.id, this.currentPoints);
                    this.onSegmentComplete(completedSector.id, this.currentPoints);
                }
            }
            // Start capturing for the new sector
            this.isCapturing = true;
            this.currentSectorIndex = sectorIdx;
            this.currentPoints = [];
            this.lastPoint = null;
        }

        if (this.isCapturing && (onPitRoad || (!VALID_TRACK_SURFACES.has(trackSurface) && !isOnTrack))) {
             this.resetCaptureState(); // Invalidate current capture
        }
    }
    
    this.lastLapDist = lapDist;
    
    // --- Common point capture logic ---
    if (!this.isCapturing || onPitRoad) return;

    if (this.lastPoint) {
      const distSq = (posX - this.lastPoint.x) ** 2 + (posZ - this.lastPoint.z) ** 2;
      if (distSq < MIN_CAPTURE_DISTANCE_M_SQ) return;
    }

    this.currentPoints.push({ x: posX, y: posZ, lapDist, speed });
    this.lastPoint = { x: posX, z: posZ };
  }

  getStitchedMap() {
    const allPoints = Array.from(this.segments.values()).flat();
    if (allPoints.length === 0) return null;
    
    // Sort points by lap distance to ensure correct order
    allPoints.sort((a, b) => a.lapDist - b.lapDist);

    return this.normalize(allPoints);
  }

  normalize(points) {
    if (points.length === 0) return [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y;
    }
    const width = maxX - minX; const height = maxY - minY;
    const scale = 1000 / Math.max(width, height); 
    const centerX = (minX + maxX) / 2; const centerY = (minY + maxY) / 2;

    return points.map(p => ({
      x: (p.x - centerX) * scale,
      y: (p.y - centerY) * scale,
      lapDistPct: this.isSectored ? p.lapDist / (sectoredTrackData[this.trackName]?.totalLengthMeters || 20000) : p.lapDistPct,
      speed: p.speed,
    }));
  }
}

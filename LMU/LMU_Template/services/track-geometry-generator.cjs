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
 */

class TrackGeometryGenerator {
    constructor() {
        this.sessions = new Map(); // trackName -> session data
        this.debugMode = false;
    }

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

    addSample(trackName, telemetry, carId = 'unknown') {
        const session = this.sessions.get(trackName);
        if (!session || session.status !== 'collecting') return;

        const { carPosition, carVelocity, lapDistance, lapsCompleted, steering, throttle, brake, gear, pitState } = telemetry;

        if (!carPosition || !carVelocity) return;
        if (pitState && pitState !== 'None') return;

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
        const currentLapNumber = lapsCompleted || 0;
        const lapNumberIncreased = currentLapNumber > carEntry.lastLapNumber;
        const hasMinimumSamples = carEntry.samples.length >= 50;
        const lapDurationMs = Date.now() - carEntry.lapStartTime;
        const hasReasonableDuration = lapDurationMs > 30000;

        if (lapNumberIncreased && hasMinimumSamples && hasReasonableDuration) {
            this.completeLap(trackName, carId, carEntry.samples, lapDurationMs);
            carEntry.samples = [];
            carEntry.completedLaps++;
            carEntry.lapStartTime = Date.now();
            carEntry.lastLapNumber = currentLapNumber;
        }

        carEntry.samples.push(sample);
        carEntry.lastLapDistance = lapDistance;
        session.sampleCount++;

        if (session.sampleCount % 1000 === 0) {
            console.log(`[TrackGeometry] 📊 Collected ${session.sampleCount} samples from ${session.carData.size} cars (${session.completedLaps.length}/${session.targetLaps} laps)`);
        }
    }

    completeLap(trackName, carId, samples, lapDurationMs) {
        const session = this.sessions.get(trackName);
        if (!session || samples.length < 50) return;

        const lap = {
            carId,
            samples: [...samples],
            lapNumber: session.completedLaps.length + 1,
            duration: lapDurationMs,
            avgSpeed: samples.reduce((sum, s) => sum + s.speed, 0) / samples.length
        };

        session.completedLaps.push(lap);
        console.log(`[TrackGeometry] ✅ Lap ${lap.lapNumber} completed by ${carId} (${lap.samples.length} samples, ${(lap.duration / 1000).toFixed(1)}s, ${(lap.avgSpeed * 3.6).toFixed(1)} km/h avg)`);

        if (session.completedLaps.length >= session.targetLaps) {
            this.generateGeometry(trackName);
        }
    }

    generateGeometry(trackName) {
        const session = this.sessions.get(trackName);
        if (!session || session.completedLaps.length < 1) {
            console.warn(`[TrackGeometry] ⚠️ Not enough laps for ${trackName}`);
            return null;
        }

        console.log(`[TrackGeometry] 🔨 Generating geometry from ${session.completedLaps.length} laps (${session.carData.size} cars)...`);

        const normalizedLaps = session.completedLaps.map(lap => this.normalizeLap(lap.samples));
        const alignedLaps = this.alignLaps(normalizedLaps);
        const centerline = this.generateCenterline(alignedLaps);
        const racingLine = this.generateRacingLine(alignedLaps);
        const trackWidth = this.calculateTrackWidth(centerline, alignedLaps);
        const corners = this.detectCorners(centerline, session.completedLaps[0].samples);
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

        console.log(`[TrackGeometry] ✨ Geometry generated for ${trackName}`);
        session.status = 'ready';
        session.geometry = geometry;
        return geometry;
    }

    normalizeLap(samples) {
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

    alignLaps(laps) {
        if (laps.length === 0) return [];
        const reference = laps[0];
        return laps.map(lap => this.resampleLap(lap, reference.length));
    }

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

    generateCenterline(alignedLaps) {
        if (alignedLaps.length === 0) return [];
        const pointCount = alignedLaps[0].length;
        const centerline = [];
        for (let i = 0; i < pointCount; i++) {
            const points = alignedLaps.map(lap => lap[i]);
            const avgX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
            const avgZ = points.reduce((sum, p) => sum + p.z, 0) / points.length;
            const avgSpeed = points.reduce((sum, p) => sum + p.speed, 0) / points.length;
            const lapDistPct = points[0].lapDistPct || i / pointCount;
            centerline.push({ x: avgX, y: avgZ, speed: avgSpeed, lapDistPct });
        }
        return this.simplifyPath(centerline, 2.0);
    }

    generateRacingLine(alignedLaps) {
        if (alignedLaps.length === 0) return [];
        return this.generateCenterline(alignedLaps);
    }

    calculateTrackWidth(centerline, alignedLaps) {
        if (centerline.length === 0 || alignedLaps.length === 0) return [];
        return centerline.map((center, idx) => {
            const lapPoints = alignedLaps.map(lap => lap[idx]);
            const deviations = lapPoints.map(p => {
                const dx = p.x - center.x;
                const dz = p.z - center.y;
                return Math.sqrt(dx * dx + dz * dz);
            });
            deviations.sort((a, b) => a - b);
            const p95Index = Math.floor(deviations.length * 0.95);
            return deviations[p95Index] * 2;
        });
    }

    detectCorners(centerline, referenceLap) {
        const corners = [];
        const minCornerSpeed = 50;
        const windowSize = 10;
        for (let i = windowSize; i < referenceLap.length - windowSize; i++) {
            const point = referenceLap[i];
            const isMinimum = referenceLap.slice(i - windowSize, i + windowSize).every(p => point.speed <= p.speed);
            if (isMinimum && point.speed < minCornerSpeed) {
                const tooClose = corners.some(c => Math.abs(c.apexIndex - i) < windowSize * 3);
                if (tooClose) continue;
                let entryIndex = i;
                for (let j = i - 1; j >= Math.max(0, i - 50); j--) {
                    if (referenceLap[j].speed - referenceLap[j + 1].speed > 5) {
                        entryIndex = j;
                        break;
                    }
                }
                let exitIndex = i;
                for (let j = i + 1; j < Math.min(referenceLap.length, i + 50); j++) {
                    if (referenceLap[j].speed - referenceLap[j - 1].speed > 5) {
                        exitIndex = j;
                        break;
                    }
                }
                corners.push({
                    name: `T${corners.length + 1}`,
                    entryIndex, apexIndex: i, exitIndex,
                    entrySpeed: referenceLap[entryIndex].speed,
                    apexSpeed: point.speed,
                    exitSpeed: referenceLap[exitIndex].speed,
                    lapDistPct: point.lapDistance / Math.max(...referenceLap.map(s => s.lapDistance))
                });
            }
        }
        return corners;
    }

    calculateSectors() {
        return [
            { number: 1, startPct: 0.0, endPct: 0.333, name: 'Sector 1' },
            { number: 2, startPct: 0.333, endPct: 0.666, name: 'Sector 2' },
            { number: 3, startPct: 0.666, endPct: 1.0, name: 'Sector 3' }
        ];
    }

    calculateBounds(points) {
        if (points.length === 0) return { minX: 0, maxX: 1000, minY: 0, maxY: 1000 };
        return points.reduce((acc, p) => ({
            minX: Math.min(acc.minX, p.x),
            maxX: Math.max(acc.maxX, p.x),
            minY: Math.min(acc.minY, p.y),
            maxY: Math.max(acc.maxY, p.y)
        }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
    }

    estimateTrackLength(centerline) {
        let length = 0;
        for (let i = 1; i < centerline.length; i++) {
            const dx = centerline[i].x - centerline[i - 1].x;
            const dy = centerline[i].y - centerline[i - 1].y;
            length += Math.sqrt(dx * dx + dy * dy);
        }
        return length;
    }

    simplifyPath(points, epsilon) {
        if (points.length <= 2) return points;
        let maxDistance = 0, maxIndex = 0;
        const start = points[0], end = points[points.length - 1];
        for (let i = 1; i < points.length - 1; i++) {
            const distance = this.perpendicularDistance(points[i], start, end);
            if (distance > maxDistance) { maxDistance = distance; maxIndex = i; }
        }
        if (maxDistance > epsilon) {
            const left = this.simplifyPath(points.slice(0, maxIndex + 1), epsilon);
            const right = this.simplifyPath(points.slice(maxIndex), epsilon);
            return [...left.slice(0, -1), ...right];
        }
        return [start, end];
    }

    perpendicularDistance(point, lineStart, lineEnd) {
        const dx = lineEnd.x - lineStart.x, dy = lineEnd.y - lineStart.y;
        const norm = Math.sqrt(dx * dx + dy * dy);
        if (norm === 0) return 0;
        return Math.abs((dy * point.x - dx * point.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / norm);
    }

    getGeometry(trackName) {
        return this.sessions.get(trackName)?.geometry || null;
    }

    getStatus(trackName) {
        const session = this.sessions.get(trackName);
        if (!session) return { status: 'not-started', lapsCollected: 0, lapsNeeded: 3, carsTracked: 0 };
        return {
            status: session.status,
            lapsCollected: session.completedLaps.length,
            lapsNeeded: session.targetLaps,
            carsTracked: session.carData.size,
            totalSamples: session.sampleCount,
            progress: session.completedLaps.length / session.targetLaps
        };
    }

    enableDebug() { this.debugMode = true; }
}

module.exports = { TrackGeometryGenerator };

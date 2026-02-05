/**
 * BenchmarkService - The Cathedral's Hall of Records
 * 
 * Manages dynamic reference lap benchmarks that evolve as faster drivers appear.
 * Benchmarks are track/car specific and versioned (never overwritten).
 * 
 * CATHEDRAL LAW:
 * - Benchmarks are never deleted, only superseded
 * - Only validated laps can become benchmarks
 * - Provenance is always recorded
 * - Developer baselines are preserved
 */

const EventEmitter = require('events');

// Static fallback maps (developer baselines)
const monzaMap = require('./corner-maps/monza.cjs');
const monzaCombinedMap = require('./corner-maps/monza_combined.cjs');

class BenchmarkService extends EventEmitter {
    constructor() {
        super();
        this.db = null;
        this.cache = new Map(); // trackId:carId -> benchmark
        
        // Validation thresholds
        this.validationRules = {
            minStabilityScore: 0.80,      // Corner stability must be >= 80%
            minCornerCompleteness: 0.90,  // Must have 90% of corners recorded
            maxOffTrackEvents: 2,         // No more than 2 minor off-tracks
            requireCleanLap: true,        // No invalid lap flags
            minQualityScore: 0.85         // Overall quality threshold
        };
        
        // Static developer baselines (fallback when DB unavailable)
        this.developerBaselines = {
            'monza': {
                'porsche_911_gt3r_992': this._extractBenchmarkFromMap(monzaMap, 'monza'),
                'porsche_911_gt3_r': this._extractBenchmarkFromMap(monzaMap, 'monza'), // Alias
            },
            'monza combined': {
                'porsche_911_gt3r_992': this._extractBenchmarkFromMap(monzaCombinedMap, 'monza combined'),
                'porsche_911_gt3_r': this._extractBenchmarkFromMap(monzaCombinedMap, 'monza combined'), // Alias
            }
        };
    }

    /**
     * Initialize with MongoDB connection
     */
    async initialize(mongoService) {
        this.db = mongoService?.getDb?.();
        if (this.db) {
            await this._ensureIndexes();
            console.log('[BenchmarkService] ✅ Initialized with MongoDB');
        } else {
            console.log('[BenchmarkService] ⚠️ Running in static mode (no DB)');
        }
    }

    /**
     * Create indexes for efficient queries
     */
    async _ensureIndexes() {
        if (!this.db) return;
        
        const collection = this.db.collection('reference_laps');
        await collection.createIndex({ trackId: 1, carId: 1, isActive: 1 });
        await collection.createIndex({ trackId: 1, carId: 1, lapTimeMs: 1 });
        await collection.createIndex({ createdAt: -1 });
    }

    /**
     * Extract benchmark data from static corner map
     */
    _extractBenchmarkFromMap(cornerMap, trackId = 'monza') {
        const corners = Array.isArray(cornerMap) ? cornerMap : cornerMap.corners || [];
        const apexSpeeds = {};
        const exitSpeeds = {};
        const gears = {};
        
        corners.forEach(c => {
            if (c.benchmark) {
                apexSpeeds[c.id] = c.benchmark.minSpeed || 0;
                exitSpeeds[c.id] = c.benchmark.exitSpeed || 0;
                gears[c.id] = c.benchmark.gear || 0;
            }
        });
        
        // Adjust lap time for combined layout (longer track)
        const isCombined = trackId.toLowerCase().includes('combined');
        const lapTimeMs = isCombined ? 181000 : 105298; // ~3:01 for combined, ~1:45 for GP
        
        return {
            trackId: trackId,
            carId: 'porsche_911_gt3r_992',
            lapTimeMs, 
            apexSpeeds,
            exitSpeeds,
            gears,
            source: 'developer',
            sourceName: isCombined ? 'Estimated Combined Baseline' : 'Track Titan Coaching Lap',
            isActive: true,
            createdAt: new Date('2026-01-01')
        };
    }

    /**
     * Get the active benchmark for a track/car combo
     * Falls back to developer baseline if no DB or no user benchmark
     */
    async getBenchmark(trackId, carId) {
        const cacheKey = `${trackId}:${carId}`;
        
        // Check cache first
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }
        
        // Try MongoDB
        if (this.db) {
            try {
                const benchmark = await this.db.collection('reference_laps').findOne({
                    trackId: trackId.toLowerCase(),
                    carId: this._normalizeCarId(carId),
                    isActive: true
                });
                
                if (benchmark) {
                    this.cache.set(cacheKey, benchmark);
                    return benchmark;
                }
            } catch (err) {
                console.error('[BenchmarkService] DB query failed:', err.message);
            }
        }
        
        // Fall back to developer baseline
        // Check for Monza Combined specifically
        let baselineKey = trackId.toLowerCase();
        if (baselineKey.includes('monza') && baselineKey.includes('combined')) {
            baselineKey = 'monza combined';
        } else if (baselineKey.includes('monza')) {
            baselineKey = 'monza';
        }
        
        const trackBaselines = this.developerBaselines[baselineKey];
        if (trackBaselines) {
            const normalizedCarId = this._normalizeCarId(carId);
            const baseline = trackBaselines[normalizedCarId] || Object.values(trackBaselines)[0];
            if (baseline) {
                this.cache.set(cacheKey, baseline);
                return baseline;
            }
        }
        
        return null;
    }

    /**
     * Normalize car ID for consistent matching
     */
    _normalizeCarId(carId) {
        if (!carId) return 'unknown';
        return carId.toLowerCase()
            .replace(/\s+/g, '_')
            .replace(/-/g, '_')
            .replace(/[()]/g, '');
    }

    /**
     * Evaluate if a completed lap should become the new benchmark
     * Returns { shouldAdopt, reason, qualityScore }
     */
    async evaluateLapForBenchmark(lapData, cornerScores, sessionContext) {
        const { trackId, carId, lapTimeMs, lapNumber } = lapData;
        
        // Get current benchmark
        const currentBenchmark = await this.getBenchmark(trackId, carId);
        
        // Build evaluation result
        const evaluation = {
            shouldAdopt: false,
            reason: '',
            qualityScore: 0,
            checks: {}
        };
        
        // CHECK 1: Is lap time faster?
        if (currentBenchmark && lapTimeMs >= currentBenchmark.lapTimeMs) {
            evaluation.reason = `Lap time ${lapTimeMs}ms not faster than benchmark ${currentBenchmark.lapTimeMs}ms`;
            evaluation.checks.fasterLap = false;
            return evaluation;
        }
        evaluation.checks.fasterLap = true;
        
        // CHECK 2: Is lap valid (no flags)?
        if (lapData.isInvalid || lapData.offTrack > this.validationRules.maxOffTrackEvents) {
            evaluation.reason = 'Lap flagged as invalid or too many off-track events';
            evaluation.checks.validLap = false;
            return evaluation;
        }
        evaluation.checks.validLap = true;
        
        // CHECK 3: Corner completeness
        const expectedCorners = currentBenchmark ? Object.keys(currentBenchmark.apexSpeeds).length : 11;
        const recordedCorners = cornerScores ? cornerScores.length : 0;
        const completeness = recordedCorners / expectedCorners;
        
        if (completeness < this.validationRules.minCornerCompleteness) {
            evaluation.reason = `Only ${Math.round(completeness * 100)}% of corners recorded`;
            evaluation.checks.cornerCompleteness = false;
            return evaluation;
        }
        evaluation.checks.cornerCompleteness = true;
        
        // CHECK 4: Stability score
        const avgStability = cornerScores 
            ? cornerScores.reduce((sum, c) => sum + (c.score?.stability || 85), 0) / cornerScores.length / 100
            : 0.85;
        
        if (avgStability < this.validationRules.minStabilityScore) {
            evaluation.reason = `Stability ${Math.round(avgStability * 100)}% below threshold`;
            evaluation.checks.stability = false;
            return evaluation;
        }
        evaluation.checks.stability = true;
        
        // CHECK 5: Session conditions (no wet, no abnormal grip)
        if (sessionContext?.isWet || sessionContext?.gripMultiplier < 0.95) {
            evaluation.reason = 'Abnormal track conditions detected';
            evaluation.checks.conditions = false;
            return evaluation;
        }
        evaluation.checks.conditions = true;
        
        // CHECK 6: Not on out-lap or in-lap
        if (lapNumber <= 1) {
            evaluation.reason = 'Out-lap cannot be benchmark';
            evaluation.checks.lapType = false;
            return evaluation;
        }
        evaluation.checks.lapType = true;
        
        // Calculate quality score
        evaluation.qualityScore = this._calculateQualityScore(lapData, cornerScores, evaluation.checks);
        
        if (evaluation.qualityScore < this.validationRules.minQualityScore) {
            evaluation.reason = `Quality score ${Math.round(evaluation.qualityScore * 100)}% below threshold`;
            evaluation.checks.quality = false;
            return evaluation;
        }
        evaluation.checks.quality = true;
        
        // ALL CHECKS PASSED
        evaluation.shouldAdopt = true;
        evaluation.reason = `New benchmark! ${lapTimeMs}ms beats ${currentBenchmark?.lapTimeMs || 'no'} previous benchmark`;
        
        return evaluation;
    }

    /**
     * Calculate overall quality score for a lap
     */
    _calculateQualityScore(lapData, cornerScores, checks) {
        let score = 0;
        let factors = 0;
        
        // Factor 1: Lap validity (30%)
        if (checks.validLap) {
            score += 0.30;
        }
        factors++;
        
        // Factor 2: Corner completeness (20%)
        if (checks.cornerCompleteness) {
            score += 0.20;
        }
        factors++;
        
        // Factor 3: Stability (25%)
        if (cornerScores && cornerScores.length > 0) {
            const avgStability = cornerScores.reduce((sum, c) => sum + (c.score?.stability || 85), 0) / cornerScores.length / 100;
            score += avgStability * 0.25;
        } else {
            score += 0.20; // Default
        }
        factors++;
        
        // Factor 4: Consistency (no huge outliers) (25%)
        if (cornerScores && cornerScores.length > 0) {
            const overallScores = cornerScores.map(c => c.score?.overall || 85);
            const avg = overallScores.reduce((a, b) => a + b, 0) / overallScores.length;
            const variance = overallScores.reduce((sum, s) => sum + Math.pow(s - avg, 2), 0) / overallScores.length;
            const stdDev = Math.sqrt(variance);
            // Low variance = high consistency
            const consistencyScore = Math.max(0, 1 - (stdDev / 30));
            score += consistencyScore * 0.25;
        } else {
            score += 0.20;
        }
        
        return score;
    }

    /**
     * Adopt a new benchmark (version the old one, insert new as active)
     */
    async adoptNewBenchmark(lapData, cornerScores, driverId, sessionId) {
        if (!this.db) {
            console.warn('[BenchmarkService] Cannot adopt benchmark: no DB connection');
            return { success: false, error: 'No database connection' };
        }
        
        const { trackId, carId, lapTimeMs } = lapData;
        const normalizedTrackId = trackId.toLowerCase();
        const normalizedCarId = this._normalizeCarId(carId);
        
        try {
            // 1. Deactivate current benchmark (don't delete!)
            await this.db.collection('reference_laps').updateMany(
                { trackId: normalizedTrackId, carId: normalizedCarId, isActive: true },
                { $set: { isActive: false, supersededAt: new Date() } }
            );
            
            // 2. Extract apex/exit speeds from corner scores
            const apexSpeeds = {};
            const exitSpeeds = {};
            const gears = {};
            
            cornerScores.forEach(c => {
                apexSpeeds[c.cornerId] = Math.round(c.metrics?.minSpeed || 0);
                exitSpeeds[c.cornerId] = Math.round(c.metrics?.exitSpeed || 0);
                gears[c.cornerId] = c.metrics?.gear || 0;
            });
            
            // 3. Insert new benchmark
            const newBenchmark = {
                trackId: normalizedTrackId,
                carId: normalizedCarId,
                lapTimeMs: lapTimeMs,
                apexSpeeds,
                exitSpeeds,
                gears,
                source: 'user',
                driverId: driverId || 'anonymous',
                sessionId: sessionId,
                isActive: true,
                createdAt: new Date(),
                metadata: {
                    cornerCount: cornerScores.length,
                    avgOverallScore: cornerScores.reduce((sum, c) => sum + (c.score?.overall || 0), 0) / cornerScores.length
                }
            };
            
            await this.db.collection('reference_laps').insertOne(newBenchmark);
            
            // 4. Invalidate cache
            const cacheKey = `${normalizedTrackId}:${normalizedCarId}`;
            this.cache.delete(cacheKey);
            
            // 5. Emit event
            this.emit('benchmark:updated', {
                trackId: normalizedTrackId,
                carId: normalizedCarId,
                lapTimeMs,
                previousLapTimeMs: lapData.previousBenchmarkMs || null
            });
            
            console.log(`[BenchmarkService] 🏆 NEW BENCHMARK: ${normalizedTrackId}/${normalizedCarId} @ ${lapTimeMs}ms`);
            
            return { success: true, benchmark: newBenchmark };
            
        } catch (err) {
            console.error('[BenchmarkService] Failed to adopt benchmark:', err);
            return { success: false, error: err.message };
        }
    }

    /**
     * Get benchmark history for a track/car
     */
    async getBenchmarkHistory(trackId, carId, limit = 20) {
        if (!this.db) return [];
        
        try {
            return await this.db.collection('reference_laps')
                .find({
                    trackId: trackId.toLowerCase(),
                    carId: this._normalizeCarId(carId)
                })
                .sort({ createdAt: -1 })
                .limit(limit)
                .toArray();
        } catch (err) {
            console.error('[BenchmarkService] Failed to get history:', err);
            return [];
        }
    }

    /**
     * Rollback to a previous benchmark (by ID)
     */
    async rollbackBenchmark(benchmarkId) {
        if (!this.db) return { success: false, error: 'No DB connection' };
        
        try {
            const target = await this.db.collection('reference_laps').findOne({ _id: benchmarkId });
            if (!target) {
                return { success: false, error: 'Benchmark not found' };
            }
            
            // Deactivate all for this track/car
            await this.db.collection('reference_laps').updateMany(
                { trackId: target.trackId, carId: target.carId },
                { $set: { isActive: false } }
            );
            
            // Reactivate target
            await this.db.collection('reference_laps').updateOne(
                { _id: benchmarkId },
                { $set: { isActive: true, restoredAt: new Date() } }
            );
            
            // Invalidate cache
            this.cache.delete(`${target.trackId}:${target.carId}`);
            
            console.log(`[BenchmarkService] Rolled back to benchmark ${benchmarkId}`);
            return { success: true };
            
        } catch (err) {
            console.error('[BenchmarkService] Rollback failed:', err);
            return { success: false, error: err.message };
        }
    }

    /**
     * Get corner benchmarks in the format CornerPerformanceService expects
     * Returns array compatible with static corner maps
     */
    async getCornerBenchmarks(trackId, carId) {
        const benchmark = await this.getBenchmark(trackId, carId);
        if (!benchmark) return null;
        
        // Convert flat benchmark to corner array format
        const corners = [];
        Object.keys(benchmark.apexSpeeds || {}).forEach(cornerId => {
            corners.push({
                id: cornerId,
                benchmark: {
                    minSpeed: benchmark.apexSpeeds[cornerId] || 0,
                    exitSpeed: benchmark.exitSpeeds?.[cornerId] || 0,
                    gear: benchmark.gears?.[cornerId] || 0
                }
            });
        });
        
        return {
            corners,
            lapTimeMs: benchmark.lapTimeMs,
            source: benchmark.source,
            sourceName: benchmark.sourceName || (benchmark.source === 'user' ? 'Community Benchmark' : 'Developer Baseline')
        };
    }
}

module.exports = new BenchmarkService();

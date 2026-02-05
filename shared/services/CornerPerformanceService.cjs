const EventEmitter = require('events');
const monzaMap = require('./corner-maps/monza.cjs');
const monzaCombinedMap = require('./corner-maps/monza_combined.cjs');

/**
 * CornerPerformanceService
 * 
 * The Sovereign 3-Stage Engine for turning raw telemetry into corner mastery.
 * 
 * Stage 1: Window Resolver ("Which corner am I in?")
 * Stage 2: Physics Extractor ("What happened?")
 * Stage 3: Performance Scorer ("How well was it driven?")
 * 
 * REFERENCE LAP MODEL:
 * Scoring uses tiered benchmark speeds from Track Titan data:
 * - Elite (1:45.2): For top-split drivers
 * - Fast (1:47.2): Top 5%, podium contenders  
 * - Intermediate (1:49.5): Solid fundamentals
 * 
 * The tier scales benchmark speeds so scores correlate with actual pace.
 * 
 * DYNAMIC BENCHMARKS:
 * When BenchmarkService is available, benchmarks evolve as faster drivers appear.
 * Falls back to static corner maps when DB unavailable.
 */
class CornerPerformanceService extends EventEmitter {
    constructor() {
        super();
        this.activeCorner = null;
        this.frameBuffer = [];
        this.sessionBests = new Map(); // cornerId -> { minSpeed, maxLateralG, etc }
        
        // Reference tier for scoring: 'elite' | 'fast' | 'intermediate'
        // Elite uses raw benchmark (platinum pace) - THE ACTUAL TRACK TITAN TARGET
        // Fast scales down to ~96% of elite
        // Intermediate scales down to ~90% of elite
        this.scoringTier = 'elite'; // Score against actual Track Titan benchmark (1:45.298)
        
        // Tier multipliers (applied to benchmark speeds)
        this.tierMultipliers = {
            elite: 1.0,        // 1:45.2 pace
            fast: 0.96,        // 1:47.2 pace
            intermediate: 0.90 // 1:49.5 pace
        };
        
        // Debug mode for verbose scoring logs (shows benchmark vs actual speeds)
        this.debugMode = true;
        
        // Opportunity tracking for lap - reset each lap
        // Tracks time loss per corner for ranking
        this.lapOpportunities = new Map();
        this.currentLapNumber = 0;
        
        // Dynamic benchmark support
        this.benchmarkService = null;
        this.dynamicBenchmarks = null; // Loaded from BenchmarkService
        this.currentTrackId = null;
        this.currentCarId = null;
        
        // Static map cache (fallback)
        this.maps = {
            'monza': monzaMap,
            'monza combined': monzaCombinedMap,
            'autodromo nazionale monza': monzaMap,
            'autodromo nazionale monza - combined': monzaCombinedMap
        };
    }

    /**
     * Initialize with BenchmarkService for dynamic benchmarks
     */
    async initializeBenchmarks(benchmarkService, trackId, carId) {
        this.benchmarkService = benchmarkService;
        this.currentTrackId = trackId;
        this.currentCarId = carId;
        
        if (benchmarkService) {
            try {
                const benchmarkData = await benchmarkService.getCornerBenchmarks(trackId, carId);
                if (benchmarkData) {
                    this.dynamicBenchmarks = benchmarkData;
                    console.log(`[CornerPerformance] 📊 Loaded dynamic benchmark: ${benchmarkData.sourceName} (${benchmarkData.lapTimeMs}ms)`);
                    return true;
                }
            } catch (err) {
                console.warn('[CornerPerformance] Failed to load dynamic benchmarks:', err.message);
            }
        }
        
        console.log('[CornerPerformance] Using static corner maps');
        this.dynamicBenchmarks = null;
        return false;
    }

    /**
     * Get benchmark for a specific corner
     * Prefers dynamic benchmark, falls back to static map
     */
    _getCornerBenchmark(cornerId, staticCornerDef) {
        // Try dynamic benchmark first
        if (this.dynamicBenchmarks?.corners) {
            const dynCorner = this.dynamicBenchmarks.corners.find(c => c.id === cornerId);
            if (dynCorner?.benchmark) {
                return dynCorner.benchmark;
            }
        }
        
        // Fall back to static definition
        return staticCornerDef?.benchmark || null;
    }

    /**
     * Set the scoring tier based on driver's target pace
     * @param {'elite'|'fast'|'intermediate'} tier 
     */
    setScoringTier(tier) {
        if (this.tierMultipliers[tier]) {
            this.scoringTier = tier;
            console.log(`[CornerPerformance] 🎯 Scoring tier set to: ${tier}`);
        }
    }

    /**
     * Auto-select tier based on lap time
     * @param {number} lapTimeSeconds 
     */
    autoSelectTier(lapTimeSeconds) {
        if (lapTimeSeconds <= 106) {
            this.scoringTier = 'elite';
        } else if (lapTimeSeconds <= 108.5) {
            this.scoringTier = 'fast';
        } else {
            this.scoringTier = 'intermediate';
        }
        console.log(`[CornerPerformance] 🎯 Auto-selected tier: ${this.scoringTier} (lap: ${lapTimeSeconds.toFixed(1)}s)`);
    }

    /**
     * Main Entry Point: Consumes a Sovereign Frame
     * @param {Object} frame The full 335-var N-API frame
     * @param {string} trackName 
     * @param {number} lapNumber 
     */
    processFrame(frame, trackName, lapNumber) {
        if (!frame || !trackName) return;

        // Generic Map Selection
        const name = trackName.toLowerCase();
        let map = null;
        
        // Check for Monza Combined first (more specific match)
        if (name.includes('monza') && name.includes('combined')) {
            map = this.maps['monza combined'];
        } else if (name.includes('monza')) {
            map = this.maps['monza'];
        }
        
        // Disable for unknown tracks to avoid noise
        if (!map) return; 

        // Extract critical navigation metrics
        // Support both flat (UI) and nested (SessionEngine) structures if needed, 
        // but prefer the canonical SessionEngine structure if available.
        const lapDistPct = frame.position?.lapDistPct ?? frame.LapDistPct; 

        if (lapDistPct === undefined || lapDistPct === null) return;

        // Stage 1: Corner Window Resolver
        const currentCorner = this._resolveCorner(lapDistPct, map);

        // State Machine: Corner Entry / Exit
        if (currentCorner) {
            // We are IN a corner
            if (!this.activeCorner) {
                // START of a new corner
                this.activeCorner = currentCorner;
                this.frameBuffer = []; // Reset buffer
                // console.log(`[CornerPerformance] Entered ${currentCorner.id} (${currentCorner.name})`);
            } else if (this.activeCorner.id !== currentCorner.id) {
                // TRANSITION directly between corners (rare, but possible in complexes)
                this._finalizeCorner(this.activeCorner, lapNumber);
                this.activeCorner = currentCorner;
                this.frameBuffer = [];
            }
            
            // Accumulate frame for Stage 2
            this.frameBuffer.push(frame);

        } else {
            // We are NOT in a corner (Straight)
            if (this.activeCorner) {
                // EXIT from a corner
                this._finalizeCorner(this.activeCorner, lapNumber);
                this.activeCorner = null;
                this.frameBuffer = [];
                // console.log(`[CornerPerformance] Exited corner.`);
            }
        }
    }

    /**
     * Process the accumulated data for a completed corner
     */
    _finalizeCorner(cornerDef, lapNumber) {
        if (this.frameBuffer.length < 5) return; // Too few frames (noise/teleport)

        // Stage 2: Physics Extractor
        const physics = this._extractPhysics(this.frameBuffer);

        // Stage 3: Performance Scorer
        const result = this._scoreCorner(cornerDef, physics, lapNumber);

        // Emit for SessionEngine / UI / DB
        this.emit('corner_performance', result);
    }

    // =========================================================================
    // STAGE 1: CORNER WINDOW RESOLVER
    // =========================================================================
    _resolveCorner(pct, map) {
        // Find which corner definition matches the current pct
        return map.find(c => {
            if (c.wrap) {
                // Wrap-around case (e.g. Monza T1 starts at 0.98, ends at 0.06)
                return pct >= c.startPct || pct <= c.endPct;
            } else {
                // Standard case
                return pct >= c.startPct && pct <= c.endPct;
            }
        });
    }

    // =========================================================================
    // STAGE 2: PHYSICS EXTRACTOR
    // =========================================================================
    _extractPhysics(frames) {
        // We iterate the buffer to find APEX (Min Speed? Max Lat G?)
        // For now, let's use Min Speed as the primary proxy for the Apex in a basic corner.
        
        let minSpeed = Infinity;
        let maxEntrySpeed = -Infinity; // Speed at start of window
        let maxExitSpeed = -Infinity;  // Speed at end of window
        
        let apexFrame = null;
        let apexIndex = 0;

        // Entry Speed (First 10% of frames)
        const entryCount = Math.ceil(frames.length * 0.1);
        for(let i=0; i<entryCount; i++) {
            const s = this._getSpeed(frames[i]);
            if(s > maxEntrySpeed) maxEntrySpeed = s;
        }

        // Exit Speed (Last 10% of frames)
        const exitStart = frames.length - entryCount;
        for(let i=exitStart; i<frames.length; i++) {
             const s = this._getSpeed(frames[i]);
             if(s > maxExitSpeed) maxExitSpeed = s;
        }

        // Find Apex (Min Speed)
        frames.forEach((f, idx) => {
            const s = this._getSpeed(f);
            if (s < minSpeed) {
                minSpeed = s;
                apexFrame = f;
                apexIndex = idx;
            }
        });

        // If no valid speed found (weird), fallback
        if (!apexFrame) apexFrame = frames[Math.floor(frames.length/2)];

        // Extract standard Telemetry keys (Sovereign format preferred, fallback to Legacy)
        const latG = apexFrame.carState?.gForceLat ?? apexFrame.LatAccel ?? 0;
        const steer = apexFrame.steering?.angle ?? apexFrame.SteeringWheelAngle ?? 0;
        
        // Tyre Temps (Array or individual keys)
        // Sovereign: carState.tires.LF.tempSurface OR similar. 
        // Need to adapt based on exact structure.
        // Assuming the flattened N-API structure verified earlier:
        // LFtempCL, RFtempCL etc OR tireTemps object.
        const tireTemps = this._extractTires(apexFrame);

        return {
            entrySpeed: maxEntrySpeed,
            minSpeed: minSpeed, // Apex Speed
            exitSpeed: maxExitSpeed,
            lateralG: latG,
            steeringAngleApex: steer,
            tireTemps: tireTemps,
            timestamp: apexFrame.timestamp || new Date(),
            frameCount: frames.length
        };
    }

    // =========================================================================
    // STAGE 3: PERFORMANCE SCORER
    // =========================================================================
    _scoreCorner(cornerDef, physics, lapNumber) {
        const { id, name, type } = cornerDef;
        
        // Get benchmark (prefers dynamic, falls back to static)
        const benchmark = this._getCornerBenchmark(id, cornerDef);

        // =====================================================================
        // TIERED BENCHMARK SCORING (Cathedral Law)
        // =====================================================================
        // Benchmark data is at ELITE pace (Track Titan platinum ~1:45.2).
        // We scale the target based on driver tier:
        //   - Elite (1.00x): World-class, ~1:45.2 pace
        //   - Fast (0.96x): Club racer, ~1:47.2 pace  
        //   - Intermediate (0.90x): Learning driver, ~1:49.5 pace
        // 
        // This gives meaningful scores to all skill levels while maintaining
        // the elite benchmark as the ceiling.
        // =====================================================================

        let optimizationScore = 0;
        const tierMultiplier = this.tierMultipliers[this.scoringTier] || 0.90;
        
        if (benchmark && benchmark.minSpeed > 0) {
            // TIERED BENCHMARK MODE: Scale elite benchmark by tier multiplier
            // Lower tier = lower target speed = more achievable 100% score
            const adjustedBenchmark = benchmark.minSpeed * tierMultiplier;
            const ratio = physics.minSpeed / adjustedBenchmark;
            
            if (ratio >= 1.0) {
                optimizationScore = 100; // At or above tier-adjusted target
            } else if (ratio >= 0.70) {
                // Linear interpolation: 70% of adjusted benchmark = 0 score, 100% = 100 score
                optimizationScore = ((ratio - 0.70) / 0.30) * 100;
            } else {
                optimizationScore = 0; // Below 70% of adjusted benchmark
            }
            
            // Diagnostic: Show tier-adjusted scoring
            if (this.debugMode) {
                console.log(`[CornerScore] ${id} [${this.scoringTier}]: ${physics.minSpeed.toFixed(1)} kph vs ${adjustedBenchmark.toFixed(1)} kph (elite: ${benchmark.minSpeed}) = ${optimizationScore.toFixed(0)}%`);
            }
        } else {
            // FALLBACK: Session-relative scoring (no benchmark available)
            let best = this.sessionBests.get(id);
            if (!best) {
                best = { minSpeed: 0 };
                this.sessionBests.set(id, best);
            }

            if (physics.minSpeed > best.minSpeed) {
                best.minSpeed = physics.minSpeed;
                optimizationScore = 85; // New session best, but no benchmark = capped at 85%
            } else {
                const ratio = best.minSpeed > 0 ? (physics.minSpeed / best.minSpeed) : 0;
                optimizationScore = Math.min(85, Math.max(0, ratio * 85)); // Cap at 85% without benchmark
            }
        }

        // Also update session bests for tracking improvement
        let best = this.sessionBests.get(id);
        if (!best) {
            best = { minSpeed: 0, exitSpeed: 0 };
            this.sessionBests.set(id, best);
        }
        if (physics.minSpeed > best.minSpeed) {
            best.minSpeed = physics.minSpeed;
        }
        if (physics.exitSpeed > best.exitSpeed) {
            best.exitSpeed = physics.exitSpeed;
        }

        // Stability Score - based on steering smoothness? 
        // Placeholder simple logic:
        const stabilityScore = 85; // TODO: Implement std dev of yaw rate

        // =====================================================================
        // EXIT SPEED SCORING (The Lap-Time Generator)
        // =====================================================================
        // Exit speed is where lap time is won or lost.
        // A poor apex with great exit > great apex with poor exit.
        // Score against tiered benchmark exit speed.
        // =====================================================================
        let exitScore = 0;
        let exitDeltaKph = 0; // For opportunity tracking
        
        if (benchmark && benchmark.exitSpeed > 0) {
            // BENCHMARK MODE: Score against tier-adjusted exit speed
            const adjustedExitBenchmark = benchmark.exitSpeed * tierMultiplier;
            const exitRatio = physics.exitSpeed / adjustedExitBenchmark;
            exitDeltaKph = physics.exitSpeed - adjustedExitBenchmark;
            
            if (exitRatio >= 1.0) {
                exitScore = 100; // At or above tier target
            } else if (exitRatio >= 0.70) {
                exitScore = ((exitRatio - 0.70) / 0.30) * 100;
            } else {
                exitScore = 0;
            }
            
            if (this.debugMode) {
                console.log(`[CornerScore] ${id} EXIT [${this.scoringTier}]: ${physics.exitSpeed.toFixed(1)} kph vs ${adjustedExitBenchmark.toFixed(1)} kph = ${exitScore.toFixed(0)}%`);
            }
        } else {
            // FALLBACK: Session-relative exit scoring
            if (physics.exitSpeed > best.exitSpeed) {
                exitScore = 85;
            } else {
                const exitRatio = best.exitSpeed > 0 ? (physics.exitSpeed / best.exitSpeed) : 0;
                exitScore = Math.min(85, Math.max(0, exitRatio * 85));
            }
        }

        // =====================================================================
        // OPPORTUNITY TRACKING (Time Loss Estimation)
        // =====================================================================
        // Calculate estimated time loss based on exit speed deficit and straight length.
        // Formula: timeLoss ≈ (deltaV / avgSpeed) * straightLength
        // Simplified: each 1 kph lost at exit ≈ 0.02s per 100m of straight
        // =====================================================================
        let opportunityMs = 0;
        const straightLength = benchmark?.straightLength || 200; // Default 200m if not specified
        
        if (exitDeltaKph < 0) {
            // Losing time: negative delta means below benchmark
            // Rough estimate: 1 kph deficit × straight factor
            const straightFactor = straightLength / 100; // More straight = more penalty
            opportunityMs = Math.abs(exitDeltaKph) * 0.02 * straightFactor * 1000; // Convert to ms
        }

        // Track opportunity for this lap
        if (lapNumber !== this.currentLapNumber) {
            // New lap - reset opportunities
            this.lapOpportunities.clear();
            this.currentLapNumber = lapNumber;
        }
        
        this.lapOpportunities.set(id, {
            cornerId: id,
            cornerName: name,
            apexScore: Math.round(optimizationScore),
            exitScore: Math.round(exitScore),
            apexSpeed: physics.minSpeed,      // Raw apex speed for benchmark extraction
            exitSpeed: physics.exitSpeed,      // Raw exit speed for benchmark extraction
            exitDeltaKph: exitDeltaKph,
            timeLossMs: Math.round(opportunityMs),
            straightLength: straightLength
        });

        // =====================================================================
        // OVERALL WEIGHTED SCORE
        // =====================================================================
        // Exit speed is weighted MORE than apex because it directly affects lap time.
        // Apex (40%) + Stability (20%) + Exit (40%)
        // =====================================================================
        const overall = (optimizationScore * 0.40) + (stabilityScore * 0.20) + (exitScore * 0.40);

        return {
            ts: physics.timestamp,
            lapNumber: lapNumber,
            cornerId: id,
            cornerName: name,
            type: type,
            metrics: {
                entrySpeed: physics.entrySpeed,
                minSpeed: physics.minSpeed,
                exitSpeed: physics.exitSpeed,
                lateralG: physics.lateralG,
                steeringAngleApex: physics.steeringAngleApex,
                tireTemps: physics.tireTemps
            },
            score: {
                optimization: Math.round(optimizationScore),
                stability: Math.round(stabilityScore),
                exit: Math.round(exitScore),
                overall: Math.round(overall)
            },
            opportunity: {
                exitDeltaKph: Math.round(exitDeltaKph * 10) / 10,
                timeLossMs: Math.round(opportunityMs),
                straightLength: straightLength
            }
        };
    }

    // =========================================================================
    // OPPORTUNITY RANKING - Sort corners by time loss potential
    // =========================================================================
    /**
     * Get corners ranked by time loss (biggest opportunity first)
     * Call this at end of lap to get coaching priorities
     * @returns {Array} Corners sorted by timeLossMs descending
     */
    getOpportunityRanking() {
        const opportunities = Array.from(this.lapOpportunities.values());
        
        // Sort by time loss (descending) - biggest opportunities first
        opportunities.sort((a, b) => b.timeLossMs - a.timeLossMs);
        
        // Add rank
        return opportunities.map((opp, idx) => ({
            ...opp,
            rank: idx + 1,
            priority: this._getPriority(opp.timeLossMs)
        }));
    }

    /**
     * Get a coaching-friendly priority label based on time loss
     */
    _getPriority(timeLossMs) {
        if (timeLossMs > 200) return 'critical';  // > 0.2s loss
        if (timeLossMs > 100) return 'high';      // > 0.1s loss
        if (timeLossMs > 50) return 'medium';     // > 0.05s loss
        return 'low';
    }

    /**
     * Get total time loss for the lap
     */
    getTotalTimeLoss() {
        let total = 0;
        this.lapOpportunities.forEach(opp => {
            total += opp.timeLossMs;
        });
        return Math.round(total);
    }

    /**
     * Get the top N opportunities for focused coaching
     * @param {number} n Number of opportunities to return
     */
    getTopOpportunities(n = 3) {
        return this.getOpportunityRanking().slice(0, n);
    }

    /**
     * Get all corner scores for the current lap (for benchmark evaluation)
     */
    getLapCornerScores() {
        return Array.from(this.lapOpportunities.values()).map(opp => ({
            cornerId: opp.cornerId,
            cornerName: opp.cornerName,
            metrics: {
                minSpeed: opp.apexSpeed || 0,
                exitSpeed: opp.exitSpeed || 0
            },
            score: {
                optimization: opp.apexScore,
                exit: opp.exitScore,
                stability: 85, // TODO: Track actual stability
                overall: Math.round((opp.apexScore * 0.4) + (opp.exitScore * 0.4) + (85 * 0.2))
            }
        }));
    }

    /**
     * Get current benchmark source info
     */
    getBenchmarkInfo() {
        if (this.dynamicBenchmarks) {
            return {
                source: this.dynamicBenchmarks.source,
                sourceName: this.dynamicBenchmarks.sourceName,
                lapTimeMs: this.dynamicBenchmarks.lapTimeMs,
                isDynamic: true
            };
        }
        return {
            source: 'static',
            sourceName: 'Developer Baseline (Track Titan)',
            lapTimeMs: null,
            isDynamic: false
        };
    }

    // --- Helpers ---

    _getSpeed(frame) {
        // Support nested 'carState.speedKph' (Sovereign/Hybrid) - ALREADY CONVERTED
        if (typeof frame.carState?.speedKph === 'number') {
            return frame.carState.speedKph; 
        }
        
        // Support root 'Speed' (Legacy/N-API Raw) - iRacing sets this in m/s
        if (typeof frame.Speed === 'number') {
            return frame.Speed * 3.6; 
        }
        
        return 0;
    }

    _extractTires(frame) {
        // Try to get surface temps
        // Check for Sovereign structure first
        if (frame.tires?.LF?.tempSurface) {
            return {
                LF: frame.tires.LF.tempSurface,
                RF: frame.tires.RF.tempSurface,
                LR: frame.tires.LR.tempSurface,
                RR: frame.tires.RR.tempSurface
            };
        }
        // Legacy/Direct
        if (frame.LFtempCL) {
            return {
                LF: frame.LFtempCL,
                RF: frame.RFtempCL,
                LR: frame.LRtempCL,
                RR: frame.RRtempCL
            };
        }
        return { LF: 0, RF: 0, LR: 0, RR: 0 };
    }
}

module.exports = new CornerPerformanceService();
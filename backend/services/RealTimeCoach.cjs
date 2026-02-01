/**
 * RealTimeCoach.cjs
 * 
 * The Track Whisper - Physics-driven dynamic coaching engine.
 * 
 * This is NOT scripted phrases. This is LOGIC that detects what happened
 * in a corner and feeds context to the LLM to generate human coaching.
 * 
 * Detection Layers:
 * 1. Understeer/Oversteer from physics (LatAccel vs SteeringAngle vs YawRate)
 * 2. Apex Quality from speed comparison (actual vs benchmark)
 * 3. Rotation Quality from YawRate timing
 * 4. Performance Delta from sector/corner times
 * 
 * Rally Co-Pilot Mode:
 * For corner COMPLEXES (chicanes, linked corners), the coach calls out
 * the ENTIRE sequence BEFORE the braking point of the first corner.
 * "Right tight, second, then left, keep it tight" - like a rally co-driver.
 * 
 * The LLM generates the words. We generate the truth.
 */

const backendEmitter = require('../../shared/services/backendEmitter.cjs');
const voiceCoach = require('./voice-coach.cjs');

// Configuration
const COACHING_COOLDOWN_MS = 12000; // Min 12s between coaching calls (to avoid spam)
const UNDERSTEER_THRESHOLD = 0.25; // Steering angle / LatAccel ratio threshold
const OVERSTEER_YAW_THRESHOLD = 0.8; // YawRate threshold for snap detection
const APPROACH_ANNOUNCE_COOLDOWN_MS = 5000; // Min 5s between approach announcements

// State
let lastCoachingTime = 0;
let lastApproachAnnounceTime = 0;
let announcedComplexes = new Set(); // Track which complexes were announced this lap
let currentLapNum = 0;
let isEnabled = false;
let coachingMode = 'post-session'; // 'minimal', 'full', 'post-session'

// Corner map state
let cornerMap = null;
let complexLookup = {};
let benchmarkLookup = {};
let approachZones = []; // Sorted by approachPct for quick lookup

/**
 * Configure the real-time coach
 */
function configure(config = {}) {
    if (typeof config.enabled === 'boolean') isEnabled = config.enabled;
    if (config.coachingMode) coachingMode = config.coachingMode;
    console.log(`[RealTimeCoach] Configured: enabled=${isEnabled}, mode=${coachingMode}`);
}

/**
 * Load corner map for a track
 * Sets up benchmarks, complexes, and approach zones
 */
function loadCornerMap(trackId) {
    try {
        // Try to load track-specific corner map
        cornerMap = require(`../../shared/services/corner-maps/${trackId}.cjs`);
        
        // Handle both old format (array) and new format (with complexes export)
        const corners = cornerMap.corners || cornerMap;
        const complexes = cornerMap.complexes || {};

        // Build benchmark lookup
        benchmarkLookup = {};
        corners.forEach(c => {
            benchmarkLookup[c.id] = c.benchmark;
        });

        // Build complex lookup  
        complexLookup = complexes;

        // Build approach zones (for rally co-pilot)
        approachZones = [];
        corners.forEach(c => {
            if (c.approachPct !== undefined) {
                // Only add if this is the first corner of a complex, or a standalone
                if (!c.complex || c.callOrder === 1) {
                    approachZones.push({
                        pct: c.approachPct,
                        cornerId: c.id,
                        complexId: c.complex,
                        isComplex: !!c.complex
                    });
                }
            }
        });

        // Sort by pct for quick detection
        approachZones.sort((a, b) => a.pct - b.pct);

        console.log(`[RealTimeCoach] Loaded corner map for ${trackId}: ${corners.length} corners, ${Object.keys(complexLookup).length} complexes, ${approachZones.length} approach zones`);
        return true;
    } catch (e) {
        console.warn(`[RealTimeCoach] No corner map for ${trackId}: ${e.message}`);
        cornerMap = null;
        complexLookup = {};
        benchmarkLookup = {};
        approachZones = [];
        return false;
    }
}

/**
 * Rally Co-Pilot: Check if we're approaching a corner/complex and announce
 * @param {number} lapDistPct - Current track position (0-1)
 * @param {number} lapNum - Current lap number
 * @returns {string|null} - Pacenote to speak, or null
 */
function checkApproachZone(lapDistPct, lapNum) {
    // Reset announced complexes on new lap
    if (lapNum !== currentLapNum) {
        currentLapNum = lapNum;
        announcedComplexes.clear();
        console.log(`[RallyCoach] New lap ${lapNum}, reset announced complexes`);
    }

    // Find if we're in an approach zone
    for (const zone of approachZones) {
        // Check if we're in the approach window (within 2% of approach point)
        const inZone = Math.abs(lapDistPct - zone.pct) < 0.02 || 
                       (zone.pct > 0.95 && lapDistPct < 0.05 && zone.pct - 1 + lapDistPct < 0.02); // Handle wrap at start/finish

        if (!inZone) continue;

        // Check if already announced this lap
        const announceKey = zone.complexId || zone.cornerId;
        if (announcedComplexes.has(announceKey)) continue;

        // Cooldown check
        const now = Date.now();
        if (now - lastApproachAnnounceTime < APPROACH_ANNOUNCE_COOLDOWN_MS) continue;

        // Mark as announced
        announcedComplexes.add(announceKey);
        lastApproachAnnounceTime = now;

        // Build pacenote
        if (zone.isComplex && complexLookup[zone.complexId]) {
            const complex = complexLookup[zone.complexId];
            console.log(`[RallyCoach] Approaching complex: ${zone.complexId} - "${complex.fullPacenote}"`);
            return complex.fullPacenote;
        } else {
            // Single corner
            const corner = (cornerMap.corners || cornerMap).find(c => c.id === zone.cornerId);
            if (corner?.pacenote) {
                console.log(`[RallyCoach] Approaching corner: ${zone.cornerId} - "${corner.pacenote}"`);
                return corner.pacenote;
            }
        }
    }

    return null;
}

/**
 * Analyze corner physics and detect driving issues
 * @param {Object} cornerResult - Output from CornerPerformanceService
 * @param {Object} benchmark - Corner benchmark data (minSpeed, gear)
 * @returns {Object} Diagnosis with detected issues and coaching context
 */
function analyzeCornerPhysics(cornerResult, benchmark) {
    const { metrics, score } = cornerResult;
    const diagnosis = {
        issues: [],
        strengths: [],
        delta: null,
        coachingContext: {}
    };

    // 1. APEX SPEED ANALYSIS
    if (benchmark && benchmark.minSpeed > 0) {
        const speedDelta = metrics.minSpeed - benchmark.minSpeed;
        const speedRatio = metrics.minSpeed / benchmark.minSpeed;

        if (speedRatio < 0.92) {
            // More than 8% slow - significant issue
            diagnosis.issues.push({
                type: 'slow_apex',
                severity: 'high',
                detail: `${Math.abs(speedDelta).toFixed(0)} kph below benchmark`,
                value: metrics.minSpeed,
                benchmark: benchmark.minSpeed
            });
        } else if (speedRatio < 0.97) {
            // 3-8% slow - minor issue
            diagnosis.issues.push({
                type: 'slow_apex',
                severity: 'medium',
                detail: `${Math.abs(speedDelta).toFixed(0)} kph below benchmark`,
                value: metrics.minSpeed,
                benchmark: benchmark.minSpeed
            });
        } else if (speedRatio >= 1.0) {
            // At or above benchmark - strength!
            diagnosis.strengths.push({
                type: 'good_apex',
                detail: `Matched benchmark apex speed`
            });
        }

        diagnosis.coachingContext.apexSpeedDelta = speedDelta;
        diagnosis.coachingContext.apexSpeedRatio = speedRatio;
    }

    // 2. UNDERSTEER DETECTION
    // High steering angle + Low lateral G = understeer (front pushing)
    if (metrics.steeringAngleApex && metrics.lateralG) {
        const steerMagnitude = Math.abs(metrics.steeringAngleApex);
        const latGMagnitude = Math.abs(metrics.lateralG);
        
        // Normalized ratio: high steering with low G = understeer
        // Typical fast corner: 0.3 rad steering, 2.0 G = ratio 0.15
        // Understeer: 0.5 rad steering, 1.5 G = ratio 0.33
        if (steerMagnitude > 0.2 && latGMagnitude > 0.5) {
            const understeerRatio = steerMagnitude / latGMagnitude;
            
            if (understeerRatio > UNDERSTEER_THRESHOLD) {
                diagnosis.issues.push({
                    type: 'understeer',
                    severity: understeerRatio > 0.4 ? 'high' : 'medium',
                    detail: 'Front pushing - too much steering input for available grip',
                    steeringAngle: steerMagnitude,
                    lateralG: latGMagnitude
                });
                diagnosis.coachingContext.understeer = true;
                diagnosis.coachingContext.understeerSeverity = understeerRatio > 0.4 ? 'significant' : 'mild';
            }
        }
    }

    // 3. EXIT SPEED ANALYSIS
    if (metrics.exitSpeed && metrics.minSpeed) {
        const exitRatio = metrics.exitSpeed / metrics.minSpeed;
        
        // Good exit: exit speed should be significantly higher than apex
        // For most corners, exit should be 1.2-1.5x apex speed
        if (exitRatio < 1.1) {
            diagnosis.issues.push({
                type: 'poor_exit',
                severity: 'medium',
                detail: 'Slow exit - compromised by apex or throttle application',
                exitSpeed: metrics.exitSpeed,
                apexSpeed: metrics.minSpeed
            });
            diagnosis.coachingContext.poorExit = true;
        } else if (exitRatio > 1.3) {
            diagnosis.strengths.push({
                type: 'strong_exit',
                detail: 'Good throttle application on exit'
            });
        }
    }

    // 4. ENTRY SPEED ANALYSIS
    if (metrics.entrySpeed && benchmark?.minSpeed) {
        // Entry should be higher than apex by a margin
        // If entry is too close to apex speed, they may be over-slowing
        const entryToApexRatio = metrics.entrySpeed / metrics.minSpeed;
        
        if (entryToApexRatio < 1.15 && metrics.minSpeed < benchmark.minSpeed * 0.95) {
            diagnosis.issues.push({
                type: 'over_slowing',
                severity: 'low',
                detail: 'Braking too early or too hard - losing time before the corner',
                entrySpeed: metrics.entrySpeed,
                apexSpeed: metrics.minSpeed
            });
            diagnosis.coachingContext.overSlowing = true;
        }
    }

    // 5. OVERALL SCORE CHECK
    if (score.overall < 50) {
        diagnosis.coachingContext.needsWork = true;
        diagnosis.coachingContext.overallScore = score.overall;
    } else if (score.overall >= 85) {
        diagnosis.coachingContext.excellent = true;
    }

    return diagnosis;
}

/**
 * Build coaching context for LLM
 * This is the "truth packet" that tells the LLM what happened
 */
function buildCoachingPrompt(cornerResult, diagnosis, trackContext) {
    const { cornerId, cornerName, type, metrics, score } = cornerResult;
    
    // Build issue summary
    let issuesSummary = '';
    if (diagnosis.issues.length > 0) {
        issuesSummary = diagnosis.issues.map(i => 
            `- ${i.type.toUpperCase()}: ${i.detail}`
        ).join('\n');
    }

    // Build strengths summary
    let strengthsSummary = '';
    if (diagnosis.strengths.length > 0) {
        strengthsSummary = diagnosis.strengths.map(s => 
            `- ${s.type.toUpperCase()}: ${s.detail}`
        ).join('\n');
    }

    const prompt = `CORNER JUST COMPLETED: ${cornerName} (${cornerId})
Corner Type: ${type}

PHYSICS DATA:
- Entry Speed: ${metrics.entrySpeed?.toFixed(0) || '?'} kph
- Apex Speed: ${metrics.minSpeed?.toFixed(0) || '?'} kph
- Exit Speed: ${metrics.exitSpeed?.toFixed(0) || '?'} kph
- Lateral G at Apex: ${metrics.lateralG?.toFixed(2) || '?'} G
- Steering at Apex: ${(metrics.steeringAngleApex * (180/Math.PI))?.toFixed(0) || '?'}°

SCORE: ${score.overall}/100

${issuesSummary ? `ISSUES DETECTED:\n${issuesSummary}` : 'NO MAJOR ISSUES DETECTED'}

${strengthsSummary ? `STRENGTHS:\n${strengthsSummary}` : ''}

${diagnosis.coachingContext.understeer ? 'UNDERSTEER DETECTED: Front is pushing. Less steering input needed.' : ''}
${diagnosis.coachingContext.poorExit ? 'EXIT COMPROMISED: Throttle application was late or weak.' : ''}
${diagnosis.coachingContext.overSlowing ? 'OVER-SLOWING: Braking too early or too hard.' : ''}

Task: Give ONE short coaching instruction based on this corner. 
Be specific to what happened. Reference the corner name.
Spoken radio style. No narration.`;

    return prompt;
}

/**
 * Request coaching from LLM for a specific corner
 */
async function requestCornerCoaching(cornerResult, diagnosis) {
    const now = Date.now();
    
    // Cooldown check
    if (now - lastCoachingTime < COACHING_COOLDOWN_MS) {
        console.log(`[RealTimeCoach] Skipping - cooldown active (${((COACHING_COOLDOWN_MS - (now - lastCoachingTime)) / 1000).toFixed(1)}s remaining)`);
        return null;
    }

    // Only coach if there's something meaningful to say
    if (diagnosis.issues.length === 0 && diagnosis.strengths.length === 0) {
        console.log(`[RealTimeCoach] Skipping - nothing notable to coach`);
        return null;
    }

    // Skip coaching for excellent corners (unless we want encouragement)
    if (diagnosis.coachingContext.excellent && diagnosis.issues.length === 0) {
        // Occasionally praise good work (20% chance)
        if (Math.random() > 0.2) {
            console.log(`[RealTimeCoach] Skipping - corner was excellent, staying quiet`);
            return null;
        }
    }

    lastCoachingTime = now;

    const prompt = buildCoachingPrompt(cornerResult, diagnosis, {});

    // Call the AI advisor for coaching
    const aiAdvisor = require('./ai-local-advisor.cjs');
    
    const systemPrompt = `You are the Track Whisper - an expert racing instructor speaking on the radio.
RULES:
- ONE short sentence maximum
- Reference the specific corner by name
- Be actionable and specific
- No narration, no *actions*, no roleplay
- Speak directly to the driver using "you"
- Sound like a calm, experienced instructor`;

    try {
        // Use the callLMStudio function indirectly through a coaching-specific call
        const result = await aiAdvisor.getCornerCoachingLine(prompt, systemPrompt);
        
        if (result) {
            console.log(`[RealTimeCoach] Generated: "${result}"`);
            return result;
        }
    } catch (e) {
        console.error(`[RealTimeCoach] LLM error: ${e.message}`);
    }

    return null;
}

/**
 * Initialize the real-time coach
 * Listens to corner_performance events from CornerPerformanceService
 * AND telemetry events for rally co-pilot approach announcements
 */
function init() {
    const CornerPerformanceService = require('../../shared/services/CornerPerformanceService.cjs');
    
    // Default to Monza, will switch based on session
    loadCornerMap('monza');

    // === RALLY CO-PILOT: Listen for track position to announce approaching corners ===
    backendEmitter.on('telemetry:frame', (frame) => {
        if (!isEnabled || coachingMode !== 'full') return;
        if (!frame?.lapDistPct || frame.lapDistPct < 0) return;

        const lapNum = frame.currentLap || frame.anchor_lap || 0;
        const lapDistPct = frame.lapDistPct || frame.anchor_pct || 0;

        // Check if approaching a corner/complex
        const pacenote = checkApproachZone(lapDistPct, lapNum);
        
        if (pacenote) {
            // Queue the rally pacenote with HIGH priority (before corner coaching)
            voiceCoach.queueCoaching(pacenote, 'high');
            
            backendEmitter.emit('coach:approach_announce', {
                pacenote,
                lapDistPct,
                lapNum,
                timestamp: Date.now()
            });
        }
    });

    // === POST-CORNER COACHING: Listen for corner completions ===
    CornerPerformanceService.on('corner_performance', async (cornerResult) => {
        // Check if coaching is enabled and in the right mode
        if (!isEnabled) return;
        if (coachingMode === 'post-session') return; // Don't coach during driving in post-session mode
        if (coachingMode === 'minimal') return; // Minimal mode = no corner coaching

        const benchmark = benchmarkLookup[cornerResult.cornerId];
        
        // Analyze the corner
        const diagnosis = analyzeCornerPhysics(cornerResult, benchmark);

        console.log(`[RealTimeCoach] ${cornerResult.cornerId} analyzed:`, {
            issues: diagnosis.issues.length,
            strengths: diagnosis.strengths.length,
            score: cornerResult.score.overall
        });

        // Request coaching if in full mode
        if (coachingMode === 'full') {
            const coachingLine = await requestCornerCoaching(cornerResult, diagnosis);
            
            if (coachingLine) {
                // Queue for voice (normal priority - after rally pacenotes)
                voiceCoach.queueCoaching(coachingLine, 'normal');
            }
        }

        // Emit for UI/logging regardless of mode
        backendEmitter.emit('coach:corner_analysis', {
            cornerId: cornerResult.cornerId,
            cornerName: cornerResult.cornerName,
            diagnosis,
            timestamp: Date.now()
        });
    });

    // === SESSION/TRACK CHANGE: Reload corner map ===
    backendEmitter.on('session:track_changed', (data) => {
        if (data?.trackId) {
            loadCornerMap(data.trackId);
        }
    });

    console.log('[RealTimeCoach] Initialized - The Track Whisper is listening.');
    console.log('[RealTimeCoach] Rally Co-Pilot mode: approach announcements enabled for corner complexes.');
}

module.exports = {
    configure,
    init,
    loadCornerMap,
    checkApproachZone,
    analyzeCornerPhysics,
    buildCoachingPrompt
};

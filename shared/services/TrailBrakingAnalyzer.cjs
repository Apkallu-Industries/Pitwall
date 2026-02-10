/**
 * ═══════════════════════════════════════════════════════════════════════════
 * TrailBrakingAnalyzer — The Art of Corner Entry
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Analyzes per-corner frame buffers to produce trail braking quality metrics.
 *
 * Trail braking is the blending of braking and steering at corner entry.
 * A perfect trail brake shows:
 *   - Brake pressure smoothly decaying as steering angle increases
 *   - Continuous overlap between brake > 0 and |steering| > threshold
 *   - No abrupt brake release (causes front unload → understeer)
 *   - Release completes before or at the apex (min-speed point)
 *
 * Key metrics produced per corner:
 *   - trailBrakeScore        (0-100)  Overall quality
 *   - overlapRatio           (0-1)    Fraction of corner-entry frames with brake+steer
 *   - brakeDecayRate         (0-1)    Smoothness of brake release (1 = perfectly linear)
 *   - brakeReleasePoint      (0-1)    Where in the corner brake reaches 0 (0=entry, 1=exit)
 *   - rotationEfficiency     (0-1)    How well yaw builds as brake decays
 *   - entryPhaseScore        (0-100)  Entry technique quality
 *   - midPhaseScore          (0-100)  Rotation/balance quality
 *   - exitPhaseScore         (0-100)  Acceleration transition quality
 *   - diagnosis              text     What the driver did wrong/right
 *   - coaching               text     What to do differently
 *
 * ═══════════════════════════════════════════════════════════════════════════
 */

'use strict';

// Minimum frames to analyze (at 60Hz, ~30 frames = 0.5s — smallest fast corner)
const MIN_FRAMES = 15;

// Thresholds
const BRAKE_ACTIVE_THRESHOLD = 0.03;    // Brake considered "on" above this
const STEER_ACTIVE_THRESHOLD = 0.05;    // Steering considered active (radians)
const THROTTLE_ON_THRESHOLD = 0.10;     // Throttle considered "on"

/**
 * Extract speed from a frame (handles multiple data formats)
 */
function getSpeed(f) {
  if (f.carState?.speedKph) return f.carState.speedKph;
  if (typeof f.Speed === 'number') return f.Speed * 3.6;
  return 0;
}

/**
 * Extract brake from a frame (0-1)
 */
function getBrake(f) {
  return f.carState?.brake ?? f.Brake ?? 0;
}

/**
 * Extract throttle from a frame (0-1)
 */
function getThrottle(f) {
  return f.carState?.throttle ?? f.Throttle ?? 0;
}

/**
 * Extract steering angle from a frame (radians, unsigned)
 */
function getSteering(f) {
  const raw = f.carState?.steeringAngle ?? f.steering?.angle ?? f.SteeringWheelAngle ?? 0;
  return Math.abs(raw);
}

/**
 * Extract lateral acceleration from a frame
 */
function getLatAccel(f) {
  return Math.abs(f.carState?.gForceLat ?? f.LatAccel ?? f.raw?.latAccel ?? 0);
}

/**
 * Extract longitudinal acceleration from a frame
 */
function getLongAccel(f) {
  return f.carState?.gForceLong ?? f.LongAccel ?? f.raw?.longAccel ?? 0;
}

/**
 * Compute the R² (coefficient of determination) of a decay curve.
 * Perfect linear decay = 1.0.  Choppy/stepped = low.
 */
function computeDecaySmoothness(values) {
  if (values.length < 3) return 0;

  const n = values.length;
  // Expected perfect linear decay from first to last value
  const start = values[0];
  const end = values[n - 1];

  if (start <= end) return 0; // Not actually decaying

  let ssRes = 0;
  let ssTot = 0;
  const mean = values.reduce((a, b) => a + b, 0) / n;

  for (let i = 0; i < n; i++) {
    const expected = start + (end - start) * (i / (n - 1));
    ssRes += (values[i] - expected) ** 2;
    ssTot += (values[i] - mean) ** 2;
  }

  if (ssTot === 0) return 1;
  return Math.max(0, 1 - ssRes / ssTot);
}


// ═══════════════════════════════════════════════════════════════════════════
// MAIN ANALYSIS FUNCTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Analyze trail braking quality for a single corner from its frame buffer.
 *
 * @param {Array} frames       - Raw telemetry frames for this corner window
 * @param {Object} cornerDef   - Corner definition from the corner map
 * @returns {Object|null}      - Trail braking metrics, or null if insufficient data
 */
function analyzeTrailBraking(frames, cornerDef = {}) {
  if (!frames || frames.length < MIN_FRAMES) return null;

  // ─── Phase detection ─────────────────────────────────────────────────
  // Find apex (min-speed frame)
  let apexIdx = 0;
  let minSpeed = Infinity;
  for (let i = 0; i < frames.length; i++) {
    const s = getSpeed(frames[i]);
    if (s < minSpeed && s > 0) {
      minSpeed = s;
      apexIdx = i;
    }
  }

  // Split corner into Entry (start → apex) and Exit (apex → end)
  const entryFrames = frames.slice(0, apexIdx + 1);
  const exitFrames = frames.slice(apexIdx);

  if (entryFrames.length < 5) return null; // Not enough entry data

  // ─── Brake trace analysis ────────────────────────────────────────────
  // Extract brake values across entry phase
  const entryBrakes = entryFrames.map(getBrake);
  const entrySteering = entryFrames.map(getSteering);
  const entryLatG = entryFrames.map(getLatAccel);

  // Find where braking starts and ends in the entry
  let brakeOnIdx = -1;
  let brakeOffIdx = entryFrames.length - 1;

  for (let i = 0; i < entryBrakes.length; i++) {
    if (entryBrakes[i] > BRAKE_ACTIVE_THRESHOLD) {
      if (brakeOnIdx === -1) brakeOnIdx = i;
      brakeOffIdx = i; // Keep updating to last active brake frame
    }
  }

  // Find where steering becomes active
  let steerOnIdx = -1;
  for (let i = 0; i < entrySteering.length; i++) {
    if (entrySteering[i] > STEER_ACTIVE_THRESHOLD) {
      steerOnIdx = i;
      break;
    }
  }

  // If no braking detected in entry, this corner doesn't involve trail braking
  if (brakeOnIdx === -1) {
    return {
      applicable: false,
      reason: 'flat_corner', // No braking zone (e.g., Curva Grande at Monza)
      trailBrakeScore: null,
      cornerType: cornerDef.type || 'unknown',
    };
  }

  // ─── Overlap analysis ────────────────────────────────────────────────
  // Count frames where both brake AND steering are active simultaneously
  let overlapFrames = 0;
  let totalBrakeFrames = 0;
  const overlapBrakeValues = []; // Brake values during overlap (for decay analysis)

  for (let i = 0; i < entryFrames.length; i++) {
    const braking = entryBrakes[i] > BRAKE_ACTIVE_THRESHOLD;
    const steering = entrySteering[i] > STEER_ACTIVE_THRESHOLD;

    if (braking) totalBrakeFrames++;

    if (braking && steering) {
      overlapFrames++;
      overlapBrakeValues.push(entryBrakes[i]);
    }
  }

  const overlapRatio = totalBrakeFrames > 0 ? overlapFrames / totalBrakeFrames : 0;

  // ─── Brake decay smoothness ──────────────────────────────────────────
  // During the overlap zone, brake should decay smoothly.
  // Extract the brake trace from steer-on to brake-off
  const trailStart = Math.max(steerOnIdx, brakeOnIdx);
  const trailEnd = brakeOffIdx;
  const trailBrakeTrace = entryBrakes.slice(trailStart, trailEnd + 1);

  const brakeDecayRate = trailBrakeTrace.length >= 3
    ? computeDecaySmoothness(trailBrakeTrace)
    : 0;

  // ─── Brake release point ─────────────────────────────────────────────
  // Where in the corner (0=entry, 1=exit) does the brake fully release?
  // Relative to the FULL corner, not just entry
  const brakeReleasePoint = frames.length > 0 ? brakeOffIdx / frames.length : 0;

  // Ideal: release around or before apex (apexIdx / frames.length)
  const apexPoint = apexIdx / frames.length;
  const releaseVsApex = brakeReleasePoint - apexPoint; // negative = before apex (good), positive = after (too deep)

  // ─── Rotation efficiency ─────────────────────────────────────────────
  // How well does lateral G build as brake decays?
  // Perfect: lat G increases monotonically as brake decreases
  let rotationScore = 0;
  if (trailBrakeTrace.length >= 3 && steerOnIdx >= 0) {
    const trailLatG = entryLatG.slice(trailStart, trailEnd + 1);
    let concordantPairs = 0;
    let totalPairs = 0;

    for (let i = 1; i < trailBrakeTrace.length; i++) {
      const brakeDelta = trailBrakeTrace[i] - trailBrakeTrace[i - 1]; // should be negative (decay)
      const latDelta = trailLatG[i] - trailLatG[i - 1]; // should be positive (building)

      if (brakeDelta !== 0 || latDelta !== 0) {
        totalPairs++;
        // We want: brake going down while lat goes up (or both stable)
        if (brakeDelta <= 0 && latDelta >= 0) concordantPairs++;
      }
    }

    rotationScore = totalPairs > 0 ? concordantPairs / totalPairs : 0;
  }

  // ─── Exit analysis ───────────────────────────────────────────────────
  // Check throttle application after apex
  const exitSpeeds = exitFrames.map(getSpeed);
  const exitThrottles = exitFrames.map(getThrottle);

  let throttleOnExitIdx = -1;
  for (let i = 0; i < exitThrottles.length; i++) {
    if (exitThrottles[i] > THROTTLE_ON_THRESHOLD) {
      throttleOnExitIdx = i;
      break;
    }
  }

  // Good exit = throttle applied early and speed builds monotonically
  const throttleResponseRatio = exitFrames.length > 0 && throttleOnExitIdx >= 0
    ? 1 - (throttleOnExitIdx / exitFrames.length)
    : 0;

  // Exit speed build: is the driver accelerating smoothly?
  let exitSpeedBuild = 0;
  if (exitSpeeds.length >= 3) {
    let increasing = 0;
    for (let i = 1; i < exitSpeeds.length; i++) {
      if (exitSpeeds[i] >= exitSpeeds[i - 1] - 1) increasing++; // 1 kph tolerance
    }
    exitSpeedBuild = increasing / (exitSpeeds.length - 1);
  }

  // ─── Phase scores (0-100) ────────────────────────────────────────────
  // Entry: Overlap ratio (40%) + decay smoothness (60%)
  const entryPhaseScore = Math.round(
    (overlapRatio * 40) + (brakeDecayRate * 60)
  );

  // Mid (rotation): Rotation efficiency (60%) + release timing (40%)
  // Release timing: best if release is at or just before apex
  const releaseTiming = releaseVsApex <= 0
    ? Math.max(0, 1 + releaseVsApex * 4)  // before apex: 0 to 1 (best=at apex)
    : Math.max(0, 1 - releaseVsApex * 6); // after apex: penalty (too deep)
  const midPhaseScore = Math.round(
    (rotationScore * 60) + (releaseTiming * 40)
  );

  // Exit: Throttle response (50%) + speed build (50%)
  const exitPhaseScore = Math.round(
    (throttleResponseRatio * 50) + (exitSpeedBuild * 50)
  );

  // ─── Overall trail brake score ────────────────────────────────────
  // Entry 35% + Mid 35% + Exit 30%
  const trailBrakeScore = Math.round(
    (entryPhaseScore * 0.35) + (midPhaseScore * 0.35) + (exitPhaseScore * 0.30)
  );

  // ─── Diagnosis + Coaching ────────────────────────────────────────────
  const { diagnosis, coaching } = generateDiagnosis({
    overlapRatio,
    brakeDecayRate,
    releaseVsApex,
    rotationScore,
    throttleResponseRatio,
    exitSpeedBuild,
    entryPhaseScore,
    midPhaseScore,
    exitPhaseScore,
    trailBrakeScore,
    cornerDef,
    minSpeed,
    entrySpeed: getSpeed(frames[0]),
    exitSpeed: getSpeed(frames[frames.length - 1]),
  });

  return {
    applicable: true,
    trailBrakeScore,
    overlapRatio: Math.round(overlapRatio * 100) / 100,
    brakeDecayRate: Math.round(brakeDecayRate * 100) / 100,
    brakeReleasePoint: Math.round(brakeReleasePoint * 100) / 100,
    releaseVsApex: Math.round(releaseVsApex * 100) / 100,
    rotationEfficiency: Math.round(rotationScore * 100) / 100,
    throttleResponse: Math.round(throttleResponseRatio * 100) / 100,
    entryPhaseScore,
    midPhaseScore,
    exitPhaseScore,
    entrySpeed: Math.round(getSpeed(frames[0])),
    apexSpeed: Math.round(minSpeed),
    exitSpeed: Math.round(getSpeed(frames[frames.length - 1])),
    frameCount: frames.length,
    overlapFrameCount: overlapFrames,
    diagnosis,
    coaching,
    cornerType: cornerDef.type || 'unknown',
    cornerName: cornerDef.name || cornerDef.id || 'Unknown',
  };
}


// ═══════════════════════════════════════════════════════════════════════════
// DIAGNOSIS ENGINE
// ═══════════════════════════════════════════════════════════════════════════

function generateDiagnosis(data) {
  const issues = [];
  const tips = [];

  // --- Entry Phase Issues ---
  if (data.overlapRatio < 0.15) {
    issues.push('Binary braking — you release the brake before turning in');
    tips.push('Keep light brake pressure as you begin to steer. The front needs that weight.');
  } else if (data.overlapRatio < 0.35) {
    issues.push('Minimal trail brake — releasing too early after turn-in');
    tips.push('Hold the brake longer into the corner. Think of the brake as a steering aid.');
  }

  if (data.brakeDecayRate < 0.4) {
    issues.push('Choppy brake release — brake pressure is inconsistent during trail');
    tips.push('Squeeze the brake off like you are slowly lifting your foot off a scale. Smooth and progressive.');
  }

  // --- Mid-Corner Issues ---
  if (data.releaseVsApex > 0.1) {
    issues.push('Brake held too deep past the apex — mid-corner instability');
    tips.push('Release the brake earlier. You should be off the brake by the apex or just before it.');
  } else if (data.releaseVsApex < -0.25) {
    issues.push('Brake released too early — car goes light on the front before the apex');
    tips.push('Carry the brake a little deeper toward the apex. The front tyres need that load to rotate.');
  }

  if (data.rotationScore < 0.4) {
    issues.push('Poor rotation build — the car is not pivoting as brake releases');
    tips.push('As you bleed off the brake, the car should naturally rotate. If not, try a slightly later turn-in with more trail.');
  }

  // --- Exit Phase Issues ---
  if (data.throttleResponse < 0.3) {
    issues.push('Late throttle pickup — wasting time between apex and acceleration');
    tips.push('Get on the throttle earlier. If the car is balanced at the apex, you should start unwinding and applying throttle.');
  }

  if (data.exitSpeedBuild < 0.6) {
    issues.push('Exit speed not building — likely traction issues or hesitant throttle');
    tips.push('Commit to the throttle progressively. Every kph lost at corner exit costs you down the entire following straight.');
  }

  // --- Corner-type specific ---
  if (data.cornerDef?.type === 'chicane' && data.overlapRatio > 0.6) {
    // Chicanes often need more decisive braking
    issues.push('Over-trailing in a chicane — you need a crisper brake release for the direction change');
    tips.push('In chicanes, release the brake more decisively to allow the car to change direction quickly.');
  }

  // --- Positive feedback ---
  if (issues.length === 0) {
    if (data.trailBrakeScore >= 85) {
      return {
        diagnosis: 'Excellent trail braking. Smooth decay, good rotation, strong exit. Textbook.',
        coaching: 'Maintain this technique. You are maximizing the grip circle through the entry phase.',
      };
    }
    return {
      diagnosis: 'Solid trail braking technique. Minor refinements possible.',
      coaching: 'Good overlap, decent decay. Try to feel the front end loading and use that to tighten your line.',
    };
  }

  // Build output
  const primaryIssue = issues[0];
  const primaryTip = tips[0];

  return {
    diagnosis: issues.join('. ') + '.',
    coaching: tips.join(' '),
  };
}


// ═══════════════════════════════════════════════════════════════════════════
// BATCH ANALYSIS (Full lap → all corners)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Analyze trail braking for every corner in a lap.
 *
 * @param {Array} lapFrames    - Full lap frame buffer
 * @param {Array} cornerMap    - Corner definitions (from corner-maps/*.cjs)
 * @returns {Array}            - Trail braking analysis per corner
 */
function analyzeTrailBrakingForLap(lapFrames, cornerMap) {
  if (!lapFrames || !cornerMap || lapFrames.length === 0) return [];

  const results = [];

  for (const corner of cornerMap) {
    const cornerId = corner.id ?? corner.cornerId ?? corner.name;
    if (!cornerId || typeof corner.startPct !== 'number' || typeof corner.endPct !== 'number') continue;

    // Extract frames within this corner's window
    const cornerFrames = lapFrames.filter(f => {
      const pct = f.position?.lapDistPct ?? f.lapDistPct ?? null;
      if (pct === null) return false;
      if (corner.wrap && corner.startPct > corner.endPct) {
        return pct >= corner.startPct || pct <= corner.endPct;
      }
      return pct >= corner.startPct && pct <= corner.endPct;
    });

    const analysis = analyzeTrailBraking(cornerFrames, corner);
    if (analysis) {
      results.push({
        cornerId,
        cornerName: corner.name,
        ...analysis,
      });
    }
  }

  return results;
}


/**
 * Summarize trail braking across all corners for coaching.
 * Returns the worst corners and overall session diagnosis.
 *
 * @param {Array} cornerAnalyses - Output from analyzeTrailBrakingForLap
 * @returns {Object}             - Summary with worst corners, patterns, and overall coaching
 */
function summarizeTrailBraking(cornerAnalyses) {
  const applicable = cornerAnalyses.filter(c => c.applicable);
  if (applicable.length === 0) {
    return { pattern: 'no_data', worstCorners: [], overallScore: null, coaching: '' };
  }

  // Overall average score
  const overallScore = Math.round(
    applicable.reduce((sum, c) => sum + c.trailBrakeScore, 0) / applicable.length
  );

  // Find worst 3 corners (lowest trail brake score)
  const sorted = [...applicable].sort((a, b) => a.trailBrakeScore - b.trailBrakeScore);
  const worstCorners = sorted.slice(0, 3);

  // Detect patterns across all corners
  const avgOverlap = applicable.reduce((s, c) => s + c.overlapRatio, 0) / applicable.length;
  const avgDecay = applicable.reduce((s, c) => s + c.brakeDecayRate, 0) / applicable.length;
  const avgRelease = applicable.reduce((s, c) => s + c.releaseVsApex, 0) / applicable.length;

  let pattern = 'balanced';
  if (avgOverlap < 0.2) pattern = 'binary_braker';
  else if (avgDecay < 0.35) pattern = 'choppy_release';
  else if (avgRelease > 0.08) pattern = 'braking_too_deep';
  else if (avgRelease < -0.2) pattern = 'releasing_too_early';
  else if (overallScore >= 80) pattern = 'strong_trail_braker';

  const patternDescriptions = {
    binary_braker: 'You are brake-then-turn — very little overlap between braking and steering. This costs front grip and rotation.',
    choppy_release: 'Your brake release is inconsistent. The car needs a smooth, linear release to load the front predictably.',
    braking_too_deep: 'You are holding the brake too deep past the apex. This causes mid-corner instability and delays throttle.',
    releasing_too_early: 'You release the brake too early. The front end unloads before the apex, causing understeer.',
    strong_trail_braker: 'Your trail braking is solid. Smooth overlap, good rotation, well-timed releases.',
    balanced: 'Mixed trail braking quality. Some corners are strong, others need work.',
    no_data: 'Not enough data to assess trail braking.',
  };

  return {
    pattern,
    patternDescription: patternDescriptions[pattern],
    overallScore,
    worstCorners,
    avgOverlap: Math.round(avgOverlap * 100),
    avgDecayRate: Math.round(avgDecay * 100),
    avgReleasePoint: Math.round(avgRelease * 100),
    cornerCount: applicable.length,
    coaching: worstCorners.length > 0
      ? `Focus on ${worstCorners[0].cornerName}: ${worstCorners[0].coaching}`
      : patternDescriptions[pattern],
  };
}


module.exports = {
  analyzeTrailBraking,
  analyzeTrailBrakingForLap,
  summarizeTrailBraking,
};

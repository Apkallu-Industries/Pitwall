/**
 * Coaching Hooks — Corner Detection → Driver Coaching API
 * =======================================================
 * Extracts actionable coaching insights from Corner Timeline Contract objects.
 * Outputs simple JSON fields that Pit Chief and voice coach can consume directly.
 *
 * Sprint 1: brakePoint, apexOffset, exitSpeed for top-importance corners.
 * Sprint 2: trailBraking depth, racingLine quality, consistency deltas.
 */

/**
 * @typedef {Object} CoachingHook
 * @property {number} cornerNumber — Corner number on track
 * @property {string} cornerType — Classification (HAIRPIN, HIGH_SPEED, etc.)
 * @property {number} importance — Importance score (higher = more coaching value)
 * @property {BrakePointInsight} brakePoint — Braking analysis
 * @property {ApexInsight} apex — Apex analysis
 * @property {ExitInsight} exit — Exit/acceleration analysis
 * @property {string} quickTip — One-sentence coaching tip for voice delivery
 * @property {number} confidenceScore — How reliable this coaching data is (0-1)
 */

/**
 * Extract coaching hooks from an array of Corner Timeline objects.
 * Returns top-N corners sorted by coaching value (importance × confidence).
 *
 * @param {Array<CornerTimeline>} corners — Validated Corner Timeline array
 * @param {Object} options — Configuration
 * @param {number} [options.topN=5] — Number of corners to return
 * @param {number} [options.minImportance=1.0] — Minimum importance threshold
 * @param {number} [options.minConfidence=0.5] — Minimum phase confidence
 * @returns {Array<CoachingHook>} Sorted coaching hooks
 */
function extractCoachingHooks(corners, options = {}) {
  const {
    topN = 5,
    minImportance = 1.0,
    minConfidence = 0.5
  } = options;

  if (!corners || corners.length === 0) return [];

  const hooks = corners
    .filter(c => {
      const importance = c.metrics?.importanceScore || 0;
      const confidence = c.phases?.confidence || 0;
      return importance >= minImportance && confidence >= minConfidence;
    })
    .map(corner => buildCoachingHook(corner))
    .sort((a, b) => b.coachingValue - a.coachingValue)
    .slice(0, topN);

  return hooks;
}

/**
 * Build a single coaching hook from a Corner Timeline.
 * @param {CornerTimeline} corner
 * @returns {CoachingHook}
 */
function buildCoachingHook(corner) {
  const m = corner.metrics || {};
  const p = corner.phases || {};
  const f = corner.fingerprint || {};

  // ── Brake Point Analysis ──────────────────────────────────────
  const brakePoint = analyzeBrakePoint(corner);

  // ── Apex Analysis ─────────────────────────────────────────────
  const apex = analyzeApex(corner);

  // ── Exit Analysis ─────────────────────────────────────────────
  const exit = analyzeExit(corner);

  // ── Coaching Value Score ──────────────────────────────────────
  // Higher importance + higher confidence + more speed delta = more coaching value
  const importance = m.importanceScore || 0;
  const confidence = p.confidence || 0.5;
  const speedDelta = m.speedLoss || 0;
  const coachingValue = importance * confidence * (1 + speedDelta / 100);

  // ── Generate Quick Tip ────────────────────────────────────────
  const quickTip = generateQuickTip(corner, brakePoint, apex, exit);

  return {
    cornerNumber: corner.cornerNumber,
    cornerType: corner.cornerType || 'UNKNOWN',
    importance: parseFloat(importance.toFixed(1)),
    coachingValue: parseFloat(coachingValue.toFixed(1)),
    confidenceScore: parseFloat(confidence.toFixed(2)),

    brakePoint,
    apex,
    exit,

    quickTip,

    // Raw reference for consumers that need more detail
    _cornerID: corner.cornerID,
    _trackPos: {
      start: p.approach?.startTrackPos || 0,
      end: p.departure?.endTrackPos || 0
    }
  };
}

// ─── Brake Point Analysis ─────────────────────────────────────────

function analyzeBrakePoint(corner) {
  const m = corner.metrics || {};
  const p = corner.phases || {};

  const brakingStartPos = p.braking?.startTrackPos || 0;
  const brakingEndPos = p.braking?.endTrackPos || brakingStartPos;
  const brakingDistance = m.brakingDistance || Math.abs(brakingEndPos - brakingStartPos) * 1000;
  const brakingForce = m.brakingForce || 0;
  const entrySpeed = m.entrySpeed || 0;
  const speedAtTurnIn = m.apexSpeed || 0; // Approximate

  // Classify braking style
  let brakingStyle = 'unknown';
  if (brakingForce > 0.85) brakingStyle = 'aggressive';
  else if (brakingForce > 0.6) brakingStyle = 'moderate';
  else if (brakingForce > 0.3) brakingStyle = 'gentle';
  else brakingStyle = 'minimal';

  // Trail braking detection
  const trailBraking = m.trailBrakingDepth || 0;
  const hasTrailBraking = trailBraking > 0.15;

  return {
    trackPositionKm: parseFloat(brakingStartPos.toFixed(3)),
    distanceM: parseFloat(brakingDistance.toFixed(0)),
    entrySpeedKph: parseFloat(entrySpeed.toFixed(0)),
    targetSpeedKph: parseFloat(speedAtTurnIn.toFixed(0)),
    speedReductionKph: parseFloat((entrySpeed - speedAtTurnIn).toFixed(0)),
    brakingForce: parseFloat(brakingForce.toFixed(2)),
    brakingStyle,
    trailBrakingDepth: parseFloat(trailBraking.toFixed(2)),
    hasTrailBraking,
    efficiency: parseFloat((m.brakingEfficiency || 0).toFixed(2))
  };
}

// ─── Apex Analysis ────────────────────────────────────────────────

function analyzeApex(corner) {
  const m = corner.metrics || {};
  const p = corner.phases || {};
  const f = corner.fingerprint || {};

  const apexPos = p.apex?.startTrackPos || 0;
  const apexSpeed = m.apexSpeed || 0;
  const minSpeed = m.minSpeed || apexSpeed;
  const lateralOffset = m.lineDeviation || 0;
  const lineOptimality = m.lineOptimality || 0;

  // Classify apex type
  let apexType = 'geometric'; // default
  const carrySpeed = f.carrySpeed || 0;
  if (carrySpeed > 0.8) apexType = 'early_apex';     // high carry = early apex
  else if (carrySpeed < 0.4) apexType = 'late_apex';  // low carry = late apex
  else apexType = 'geometric';                          // balanced

  // Offset from ideal line
  const offsetDirection = lateralOffset > 0.5 ? 'wide' : lateralOffset < -0.5 ? 'tight' : 'on_line';

  return {
    trackPositionKm: parseFloat(apexPos.toFixed(3)),
    speedKph: parseFloat(apexSpeed.toFixed(0)),
    minSpeedKph: parseFloat(minSpeed.toFixed(0)),
    lateralOffsetM: parseFloat(lateralOffset.toFixed(2)),
    lineOptimality: parseFloat(lineOptimality.toFixed(2)),
    apexType,
    offsetDirection,
    confidence: parseFloat((p.confidence || 0.5).toFixed(2))
  };
}

// ─── Exit Analysis ────────────────────────────────────────────────

function analyzeExit(corner) {
  const m = corner.metrics || {};
  const p = corner.phases || {};
  const f = corner.fingerprint || {};

  const exitPos = p.exit?.startTrackPos || 0;
  const exitSpeed = m.exitSpeed || 0;
  const entrySpeed = m.entrySpeed || 0;
  const apexSpeed = m.apexSpeed || 0;

  // Speed recovery: how much speed is regained from apex to exit
  const speedRecovery = exitSpeed - apexSpeed;
  const speedRecoveryPct = apexSpeed > 0 ? (speedRecovery / apexSpeed * 100) : 0;

  // Exit priority from fingerprint
  const exitPriority = f.exitPriority || 0;

  // Classify exit behavior
  let exitStyle = 'balanced';
  if (exitPriority > 0.7) exitStyle = 'exit_focused';     // Prioritizes exit speed
  else if (exitPriority < 0.3) exitStyle = 'entry_focused'; // Sacrifices exit for entry
  else exitStyle = 'balanced';

  // Energy efficiency
  const energyLoss = m.energyLoss || 0;

  return {
    trackPositionKm: parseFloat(exitPos.toFixed(3)),
    exitSpeedKph: parseFloat(exitSpeed.toFixed(0)),
    speedRecoveryKph: parseFloat(speedRecovery.toFixed(0)),
    speedRecoveryPct: parseFloat(speedRecoveryPct.toFixed(1)),
    exitPriority: parseFloat(exitPriority.toFixed(2)),
    exitStyle,
    energyLossKJ: parseFloat((energyLoss / 1000).toFixed(1)),
    timeOptimality: parseFloat((m.timeOptimality || 0).toFixed(2))
  };
}

// ─── Quick Tip Generation ─────────────────────────────────────────

function generateQuickTip(corner, brakePoint, apex, exit) {
  const type = corner.cornerType || 'UNKNOWN';
  const num = corner.cornerNumber;

  // Priority: biggest coaching opportunity first
  const m = corner.metrics || {};
  const speedLoss = m.speedLoss || 0;
  const lineOpt = m.lineOptimality || 1;
  const exitSpd = m.exitSpeed || 0;
  const entrySpd = m.entrySpeed || 0;

  // Heavy braking corner → focus on brake point
  if (speedLoss > 50 && brakePoint.brakingForce > 0.7) {
    if (brakePoint.hasTrailBraking) {
      return `Corner ${num}: Good trail braking. Brake ${brakePoint.distanceM}m before turn-in, entry ${brakePoint.entrySpeedKph} km/h.`;
    }
    return `Corner ${num}: Try trail braking deeper into the turn. Currently releasing brakes too early.`;
  }

  // Poor line → focus on apex
  if (lineOpt < 0.7) {
    if (apex.offsetDirection === 'wide') {
      return `Corner ${num}: Running wide at the apex. Tighten your line for better exit speed.`;
    } else if (apex.offsetDirection === 'tight') {
      return `Corner ${num}: Too tight at the apex. Open up the entry to carry more speed.`;
    }
    return `Corner ${num}: Line deviation ${apex.lateralOffsetM.toFixed(1)}m — aim for the geometric line.`;
  }

  // Low exit speed → focus on exit
  if (exitSpd < entrySpd * 0.7 && exit.speedRecoveryPct < 30) {
    return `Corner ${num}: Exit speed is low (${exit.exitSpeedKph} km/h). Focus on smooth throttle application from the apex.`;
  }

  // High speed corner → focus on commitment
  if (type.includes('HIGH_SPEED')) {
    return `Corner ${num}: High-speed corner — maintain smooth steering inputs and trust the grip.`;
  }

  // Default tip
  return `Corner ${num}: ${type.replace(/_/g, ' ').toLowerCase()} — brake at ${brakePoint.trackPositionKm.toFixed(2)}km, apex at ${apex.speedKph} km/h.`;
}

// ─── Batch Processing ─────────────────────────────────────────────

/**
 * Generate a complete coaching summary for a session's corner detection output.
 * @param {Array<CornerTimeline>} corners — All detected corners
 * @param {Object} sessionInfo — Session context
 * @returns {Object} Complete coaching payload
 */
function generateCoachingSummary(corners, sessionInfo = {}) {
  const hooks = extractCoachingHooks(corners, { topN: 5 });

  // Identify weakest corners (biggest improvement potential)
  const weakest = hooks
    .filter(h => h.apex.lineOptimality < 0.8 || h.exit.speedRecoveryPct < 50)
    .slice(0, 3);

  // Identify strengths
  const strengths = hooks
    .filter(h => h.apex.lineOptimality > 0.9 && h.confidenceScore > 0.8)
    .slice(0, 3);

  return {
    version: '1.0.0',
    detectorVersion: '1.0.0-sprint1',
    timestamp: new Date().toISOString(),
    session: {
      track: sessionInfo.track || 'unknown',
      car: sessionInfo.car || 'unknown',
      type: sessionInfo.sessionType || 'practice'
    },
    topCorners: hooks,
    focusAreas: weakest.map(h => ({
      cornerNumber: h.cornerNumber,
      issue: h.quickTip,
      priority: h.importance > 50 ? 'high' : h.importance > 10 ? 'medium' : 'low'
    })),
    strengths: strengths.map(h => ({
      cornerNumber: h.cornerNumber,
      note: `Good execution at corner ${h.cornerNumber} — ${h.apex.apexType} apex, ${h.exit.exitStyle} exit.`
    })),
    summary: {
      cornersAnalyzed: corners.length,
      cornersCoachable: hooks.length,
      avgLineOptimality: parseFloat((corners.reduce((s, c) => s + (c.metrics?.lineOptimality || 0), 0) / (corners.length || 1)).toFixed(2)),
      avgTimeOptimality: parseFloat((corners.reduce((s, c) => s + (c.metrics?.timeOptimality || 0), 0) / (corners.length || 1)).toFixed(2))
    }
  };
}

module.exports = {
  extractCoachingHooks,
  buildCoachingHook,
  generateCoachingSummary,
  analyzeBrakePoint,
  analyzeApex,
  analyzeExit,
  generateQuickTip
};

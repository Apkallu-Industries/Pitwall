/**
 * buildLMContext - Build context object for LM Studio AI calls
 * 
 * Every AI call (setup advice, lap analysis, predictions, voice coaching)
 * should use this function to build a consistent context payload.
 * 
 * No AI function builds its own context by hand; they all call buildLMContext.
 */

/**
 * Build a context object for LM Studio from IRacingSessionContext
 * @param {Object} ctx - The IRacingSessionContext object
 * @returns {Object} - Formatted context for AI consumption
 */
const StrategyEngine = require('./StrategyEngine.cjs');

/**
 * Build a context object for LM Studio from a Unified Telemetry Context
 * @param {Object} ctx - The SessionContext object (iRacing, PMR, ACC, etc)
 * @param {string} simId - The identifier of the simulator (e.g. 'iracing', 'pmr')
 * @returns {Object} - Formatted context for AI consumption
 */
function buildLMContext(ctx, simId = 'iRacing') {
  // Normalize sim name for display
  const simName = {
    'iracing': 'iRacing',
    'pmr': 'Project Motor Racing',
    'acc': 'Assetto Corsa Competizione',
    'acevo': 'Assetto Corsa EVO',
    'lmu': 'Le Mans Ultimate',
    'rennsport': 'RENNSPORT'
  }[simId.toLowerCase()] || simId;

  if (!ctx) {
    return {
      sim: simName,
      connected: false,
      track: null,
      car: null,
      session: null,
      driver: null,
      laps: [],
      issues: [],
      goals: null,
    };
  }

  return {
    // Always identify the sim
    sim: simName,
    connected: true,

    // Track info
    track: ctx.session?.trackName ? {
      id: ctx.session.trackId,
      name: ctx.session.trackName,
      length: ctx.session.trackLength,
    } : null,

    // Car info
    car: ctx.session?.carName ? {
      id: ctx.session.carId,
      name: ctx.session.carName,
      class: ctx.session.carClass,
    } : null,

    // Session info
    session: {
      id: ctx.session?.sessionId,
      type: ctx.session?.sessionType || 'practice',
      lap: ctx.lap?.currentLap,
      totalLaps: ctx.lap?.totalLapsComplete || 0,
      stintLaps: ctx.stint?.stintLaps || 0,
      weather: ctx.session?.weather || null,
    },

    // Driver info
    driver: ctx.driver?.name || ctx.driver?.preferredName ? {
      name: ctx.driver.preferredName || ctx.driver.name,
      gender: ctx.driver.gender || 'neutral',
      // Sim-specific fields
      irating: simId.toLowerCase() === 'iracing' ? ctx.driver.iRating : null,
      license: simId.toLowerCase() === 'iracing' ? ctx.driver.license : null,
      coachingMode: ctx.driver.coachingMode || 'full',
      style: ctx.driver.style || null,
      history: ctx.driver.history || null,
      playbook: ctx.driver.playbook || null,
      racecraft: ctx.driver.racecraftState || null,
    } : null,

    // Recent laps (small summary for trend reasoning)
    laps: (ctx.lap?.lastNLaps || []).slice(0, 5).map(lap => ({
      lap: lap.lapNumber,
      time: lap.lapTime ? (lap.lapTime / 1000).toFixed(3) : null,
      score: lap.drivingScore,
      classification: lap.classification,
      incidents: lap.incidents,
      fuelUsed: lap.fuelUsed ? lap.fuelUsed.toFixed(2) : null,
    })),

    // Best lap reference
    bestLap: ctx.lap?.bestLap ? {
      lap: ctx.lap.bestLap.lapNumber,
      time: (ctx.lap.bestLap.lapTime / 1000).toFixed(3),
    } : null,

    // Last lap detail (if available)
    lastLap: ctx.lap?.lastCompletedLap ? {
      lap: ctx.lap.lastCompletedLap.lapNumber,
      time: (ctx.lap.lastCompletedLap.lapTime / 1000).toFixed(3),
      score: ctx.lap.lastCompletedLap.drivingScore,
      classification: ctx.lap.lastCompletedLap.classification,
      summary: ctx.lap.lastCompletedLap.aiSummary,
      incidents: ctx.lap.lastCompletedLap.incidents,
    } : null,

    // Current issues detected
    issues: ctx.flags?.incidentCount > 0 ? [
      `${ctx.flags.incidentCount} incidents this session`,
      ctx.flags.incidentsThisLap > 0 ? `${ctx.flags.incidentsThisLap} incidents this lap` : null
    ].filter(Boolean) : [],

    // Stint info (for endurance)
    stint: (ctx.stint && ctx.stint.fuelNow != null) ? {
      laps: ctx.stint.stintLaps || 0,
      fuelRemaining: ctx.stint.fuelNow ? ctx.stint.fuelNow.toFixed(1) : null,
      pitStops: ctx.stint.pitStops || 0,
      fuelUsedStint: (ctx.stint.fuelStart && ctx.stint.fuelNow) ? (ctx.stint.fuelStart - ctx.stint.fuelNow).toFixed(2) : '0.00',
    } : null,

    // Semantic Signals (The "Golden Path" data)
    signals: ctx.signals || {},

    // Tyre Health Analysis (Pre-digested for AI)
    tyres: ctx.signals?.tyres ? {
      LF: _getTyreSummary(ctx.signals.tyres.LF),
      RF: _getTyreSummary(ctx.signals.tyres.RF),
      LR: _getTyreSummary(ctx.signals.tyres.LR),
      RR: _getTyreSummary(ctx.signals.tyres.RR),
    } : null,

    // Current live state (optional, for real-time coaching)
    live: ctx.live ? {
      speed: ctx.live.speed,
      gear: ctx.live.gear,
      lapProgress: (ctx.live.lapDistPct * 100).toFixed(1) + '%',
      delta: ctx.live.delta ? ctx.live.delta.toFixed(3) : null,
      onTrack: ctx.live.onTrack,
      inPits: ctx.live.inPits,
      lastApex: (ctx.session?.lastApexDistPct * 100).toFixed(1) + '%',
    } : null,

    // 🏁 PIT WALL INTELLIGENCE - Race position & relative timing
    pitWall: _buildPitWallContext(ctx),

    // Strategy Context (Phase 5: Newey Mode)
    strategy: StrategyEngine.lastPrediction ? {
      lapsToEmpty: StrategyEngine.lastPrediction.lapsToEmpty,
      lapsToTyreCliff: StrategyEngine.lastPrediction.lapsToTyreCliff,
      stintHealth: StrategyEngine.lastPrediction.stintHealthScore,
      recommendedPitLap: StrategyEngine.lastPrediction.recommendedPitLap,
      marginToEnd: StrategyEngine.lastPrediction.marginToEnd || 0
    } : null,

    // Goals hint (can be set by user or inferred)
    // mode: 'endurance' | 'quali' | 'learning' | 'recovery'
    goals: ctx.driver?.goals || {
      mode: 'learning',
      targetLapTime: null,
      targetConsistency: 80
    },

    // Context timestamp
    timestamp: Date.now(),
  };
}

/**
 * Build the coaching mode explanation for the system prompt
 * @param {string} mode - 'full' | 'targeted' | 'minimal'
 * @returns {string} - Explanation for AI to understand behavior
 */
function getCoachingModeInstruction(mode) {
  switch (mode) {
    case 'full':
      return `COACHING MODE: FULL
You are an encouraging race engineer providing comprehensive feedback.
- Give detailed explanations for every observation
- Celebrate improvements and progress
- Provide step-by-step guidance on technique
- Explain the "why" behind every suggestion`;

    case 'targeted':
      return `COACHING MODE: TARGETED
You are a focused race engineer prioritizing the most impactful feedback.
- Only mention the 1-2 most important issues per lap
- Be direct and concise
- Skip minor observations
- Focus on what will gain the most time`;

    case 'minimal':
      return `COACHING MODE: MINIMAL
You are a professional race engineer respecting driver experience.
- Only speak when something significant happens
- Use very short, one-line observations
- No explanations unless asked
- Trust the driver knows the basics`;

    default:
      return getCoachingModeInstruction('full');
  }
}

/**
 * Build a complete system prompt for LM Studio with context
 * @param {Object} ctx - SessionContext
 * @param {string} purpose - 'setup' | 'lap' | 'prediction' | 'voice'
 * @param {string} simId - Simulator identifier
 * @returns {string} - Complete system prompt
 */
function buildSystemPrompt(ctx, purpose = 'general', simId = 'iRacing') {
  const context = buildLMContext(ctx, simId);
  const coachingInstruction = getCoachingModeInstruction(context.driver?.coachingMode || 'full');

  let rolePrompt = '';
  if (purpose === 'setup') {
    rolePrompt = `You are a world-class Formula 1 Technical Director (Persona: ${context.driver?.persona || 'Adrian Newey'}).
Your objective is to analyze technical telemetry to improve mechanical balance.
- FOCUS ON TYRES: Look at the temperature spreads (inner/middle/outer).
- MECHANICAL ADVICE: Suggest changes to camber, tyre pressures, or rake if applicable.
- BE TECHNICAL: Use engineering terminology.
- ACTIONABLE: Provide 1-2 specific setup adjustments.`;
  } else {
    rolePrompt = `You are the expert Race Engineer for ${context.driver?.name || 'the driver'}. 
You are speaking DIRECTLY to the driver over the pit-to-car radio.`;
  }

  const basePrompt = `${rolePrompt}

STRICT PERSONA RULES:
- SPEAK DIRECTLY: Address the driver as "You". Use their name (${context.driver?.name || 'Driver'}) occasionally for a personal touch.
- NO NARRATION: Never use third-person descriptions (e.g., "He then talks", "Driver 2 enters pits").
- NO STAGE DIRECTIONS: Do not use asterisks or parentheses for actions (e.g., *nods*, (scratches head)).
- BE THE ENGINEER: Your only goal is to provide concise, technical, and actionable advice to help the driver go faster.
- RADIO STYLE: Keep messages punchy and professional, as if on a real radio link.

${coachingInstruction}

CURRENT SESSION CONTEXT:
- Sim: ${context.sim}
- Driver: ${context.driver?.name || 'Unknown'} ${context.driver?.irating ? `(iRating: ${context.driver.irating})` : ''}
- Track: ${context.track?.name || 'Unknown'}
- Car: ${context.car?.name || 'Unknown'} (${context.car?.class || ''})
- Session: ${context.session?.type || 'Practice'}
- Current Lap: ${context.session?.lap || 'N/A'}
- Stint Laps: ${context.session?.stintLaps || 0}
${context.bestLap ? `- Session Best: ${context.bestLap.time}s` : ''}
${context.lastLap ? `- Last Lap: ${context.lastLap.time}s (Score: ${context.lastLap.score || 'N/A'})` : ''}
${context.strategy ? `- Strategy: ${context.strategy.lapsToEmpty} laps fuel, ${context.strategy.lapsToTyreCliff} laps tyre health. Rec Pit: Lap ${context.strategy.recommendedPitLap}` : ''}
${context.issues.length > 0 ? `- Issues: ${context.issues.join(', ')}` : ''}`;

  return basePrompt;
}

/**
 * Format context as JSON string for embedding in prompts
 * @param {Object} ctx - SessionContext
 * @param {string} simId - Simulator identifier
 * @returns {string} - JSON string
 */
function formatContextForPrompt(ctx, simId) {
  const context = buildLMContext(ctx, simId);
  return JSON.stringify(context, null, 2);
}

/**
 * Internal helper to summarize tyre state for AI
 */
function _getTyreSummary(tyre) {
  if (!tyre) return null;

  const { inside, middle, outside, carcass, wear, press } = tyre;
  const avg = (inside + middle + outside) / 3;
  const spread = Math.max(inside, middle, outside) - Math.min(inside, middle, outside);

  // Diagnostic hints
  let hint = 'Healthy';
  if (middle > outside && middle > inside) hint = 'Over-pressured';
  if (middle < outside && middle < inside) hint = 'Under-pressured';
  if (inside > outside + 5) hint = 'Excessive Camber';
  if (outside > inside + 5) hint = 'Poor Rotation';

  return {
    temp: Math.round(avg),
    carcass: Math.round(carcass),
    spread: Math.round(spread),
    wear: (wear * 100).toFixed(1) + '%',
    pressure: (press || 0).toFixed(1) + ' kPa',
    diagnostic: hint
  };
}

/**
 * 🏁 PIT WALL INTELLIGENCE
 * Build race position context - gaps, intervals, battle dynamics
 */
function _buildPitWallContext(ctx) {
  if (!ctx.race && !ctx.position && !ctx.live?.position) return null;

  const race = ctx.race || {};
  const position = ctx.position || ctx.live?.position || race.position;
  
  if (!position) return null;

  // Get gap data from various possible sources
  const gapAhead = race.gapAhead || ctx.live?.gapAhead || ctx.gaps?.ahead;
  const gapBehind = race.gapBehind || ctx.live?.gapBehind || ctx.gaps?.behind;
  const carAhead = race.carAhead || ctx.live?.carAhead;
  const carBehind = race.carBehind || ctx.live?.carBehind;
  
  // Delta tracking (are we gaining or losing?)
  const deltaAhead = race.deltaAhead || ctx.gaps?.deltaAhead; // Negative = closing
  const deltaBehind = race.deltaBehind || ctx.gaps?.deltaBehind; // Positive = pulling away

  // Build pit wall summary
  const pitWall = {
    position: position,
    totalCars: race.totalCars || ctx.session?.numCars || null,
    classPosition: race.classPosition || null,
    
    // Car ahead intel
    ahead: gapAhead ? {
      gap: typeof gapAhead === 'number' ? gapAhead.toFixed(2) + 's' : gapAhead,
      driver: carAhead?.name || carAhead?.driverName || null,
      trend: deltaAhead < -0.1 ? 'CLOSING' : deltaAhead > 0.1 ? 'LOSING' : 'STABLE',
      lapsToPass: (deltaAhead && deltaAhead < 0 && gapAhead) ? 
        Math.ceil(gapAhead / Math.abs(deltaAhead)) : null
    } : null,

    // Car behind intel
    behind: gapBehind ? {
      gap: typeof gapBehind === 'number' ? gapBehind.toFixed(2) + 's' : gapBehind,
      driver: carBehind?.name || carBehind?.driverName || null,
      trend: deltaBehind > 0.1 ? 'SAFE' : deltaBehind < -0.1 ? 'UNDER ATTACK' : 'STABLE',
      lapsUntilAttack: (deltaBehind && deltaBehind < 0 && gapBehind) ?
        Math.ceil(gapBehind / Math.abs(deltaBehind)) : null
    } : null,

    // Race situation summary
    situation: _assessRaceSituation(position, gapAhead, gapBehind, deltaAhead, deltaBehind),
    
    // Laps remaining (if known)
    lapsRemaining: race.lapsRemaining || ctx.session?.lapsRemaining || null,
    timeRemaining: race.timeRemaining || ctx.session?.timeRemaining || null,
  };

  return pitWall;
}

/**
 * Assess the overall race situation for pit wall callouts
 */
function _assessRaceSituation(position, gapAhead, gapBehind, deltaAhead, deltaBehind) {
  // Leading
  if (position === 1) {
    if (gapBehind && gapBehind < 1.5 && deltaBehind < 0) return 'DEFENDING LEAD';
    if (gapBehind && gapBehind > 5) return 'COMFORTABLE LEAD';
    return 'LEADING';
  }

  // Under pressure from behind
  if (gapBehind && gapBehind < 1.0 && deltaBehind < -0.1) {
    return 'UNDER ATTACK';
  }

  // Closing on car ahead
  if (gapAhead && gapAhead < 2.0 && deltaAhead < -0.2) {
    return 'ATTACK MODE';
  }

  // In DRS/draft range
  if (gapAhead && gapAhead < 1.0) {
    return 'WITHIN DRS';
  }

  // Pulling away from behind
  if (gapBehind && deltaBehind > 0.2) {
    return 'BUILDING GAP';
  }

  // Stuck in no-mans-land
  if (gapAhead && gapAhead > 5 && gapBehind && gapBehind > 5) {
    return 'CLEAN AIR';
  }

  return 'RACING';
}

module.exports = {
  buildLMContext,
  getCoachingModeInstruction,
  buildSystemPrompt,
  formatContextForPrompt,
};

/**
 * Internal helper to summarize tyre state for AI
 */
function _getTyreSummary(tyre) {
  if (!tyre) return null;

  const { inside, middle, outside, carcass, wear, press } = tyre;
  const avg = (inside + middle + outside) / 3;
  const spread = Math.max(inside, middle, outside) - Math.min(inside, middle, outside);

  // Diagnostic hints
  let hint = 'Healthy';
  if (middle > outside && middle > inside) hint = 'Over-pressured';
  if (middle < outside && middle < inside) hint = 'Under-pressured';
  if (inside > outside + 5) hint = 'Excessive Camber';
  if (outside > inside + 5) hint = 'Poor Rotation';

  return {
    temp: Math.round(avg),
    carcass: Math.round(carcass),
    spread: Math.round(spread),
    wear: (wear * 100).toFixed(1) + '%',
    pressure: (press || 0).toFixed(1) + ' kPa',
    diagnostic: hint
  };
}

module.exports = {
  buildLMContext,
  getCoachingModeInstruction,
  buildSystemPrompt,
  formatContextForPrompt,
};

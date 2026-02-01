import { findChallenge } from '../data/pmrChallenges';

/**
 * Driver Score Calculation Engine (Professional Standard)
 * Centralizes the scoring logic using the 5-Axis Skill Engine model.
 */

export const RATING_LEVELS = [
  { name: 'Rookie', min: 0, color: 'text-white/60', aura: 'bg-white/30/10 border-white/30/20' },
  { name: 'Bronze', min: 240, color: 'text-orange-400', aura: 'bg-orange-500/10 border-orange-500/20' },
  { name: 'Silver', min: 360, color: 'text-white/90', aura: 'bg-zinc-300/10 border-zinc-300/20' },
  { name: 'Gold', min: 450, color: 'text-yellow-400', aura: 'bg-yellow-500/10 border-yellow-500/20' },
  { name: 'Platinum', min: 540, color: 'text-cyan-400', aura: 'bg-cyan-500/20 border-cyan-500/30' },
  { name: 'Cathedral', min: 588, color: 'text-purple-400', aura: 'bg-purple-500/30 border-purple-500/50 shadow-purple-500/50' },
];

export const COLLECTIVE_LEVELS = [
  { name: 'Novice', min: 0, color: 'text-white/60', icon: '🌱' },
  { name: 'Adept', min: 600, color: 'text-cyan-400', icon: '🔹' },
  { name: 'Polymath', min: 1500, color: 'text-amber-400', icon: '🔶' },
  { name: 'Sovereign', min: 2500, color: 'text-purple-400', icon: '👑' },
];

export function getCollectiveLevel(score) {
  return [...COLLECTIVE_LEVELS].reverse().find(l => score >= l.min) || COLLECTIVE_LEVELS[0];
}

export function getRatingLevel(score) {
  return [...RATING_LEVELS].reverse().find(l => score >= l.min) || RATING_LEVELS[0];
}

export function calculateDriverScore(sessions, gameCode = null) {
  if (!sessions || sessions.length === 0) return { overall: 0, dna: {} };

  const relevantSessions = gameCode
    ? sessions.filter(s => s.game?.toLowerCase() === gameCode.toLowerCase())
    : sessions;

  if (relevantSessions.length === 0) return { overall: 0, dna: {} };

  // 1. Calculate Canonical 5 Axes
  const brakingControl = aggregateMetric(relevantSessions, 'brakingControl', ['brakeMastery', 'braking_score']);
  const steeringDiscipline = aggregateMetric(relevantSessions, 'steeringDiscipline', ['apexControl', 'steering_score']);
  const throttleDiscipline = aggregateMetric(relevantSessions, 'throttleDiscipline', ['speed', 'throttle_score']); // Loose mapping for legacy
  const consistency = aggregateMetric(relevantSessions, 'consistency', ['consistency_score']);
  const adaptability = aggregateMetric(relevantSessions, 'adaptability', ['safety']); // Fallback to safety as proxy for discipline?

  // 2. Scale to 600 (5 axes * 100 * 1.2 multiplier)
  const totalScore = brakingControl + steeringDiscipline + throttleDiscipline + consistency + adaptability;
  const overall = Math.round(totalScore * 1.2);

  // 3. Aggregate Sector DNA (Preserved from legacy for compatibility if needed)
  const sectorDNA = aggregateSectorDNA(relevantSessions);
  const trackMastery = calculateTrackMastery(sectorDNA);
  const sectorTrends = calculateSectorTrends(relevantSessions, sectorDNA);

  return {
    overall,
    dna: {
      brakingControl,
      steeringDiscipline,
      throttleDiscipline,
      consistency,
      adaptability
    },
    sectorDNA,
    trackMastery,
    sectorTrends
  };
}

export function calculateCollectiveScore(sessions) {
  if (!sessions || sessions.length === 0) return { totalScore: 0, gameScores: {}, level: COLLECTIVE_LEVELS[0] };

  // Group sessions by game
  const games = {};
  sessions.forEach(s => {
    const game = (s.game || 'unknown').toLowerCase();
    if (!games[game]) games[game] = [];
    games[game].push(s);
  });

  let totalScore = 0;
  const gameScores = {};

  Object.entries(games).forEach(([game, gameSessions]) => {
    const { overall } = calculateDriverScore(gameSessions);
    gameScores[game] = overall;
    totalScore += overall;
  });

  // Polymath Bonus: +50 points for each game with at least one session
  const uniqueGames = Object.keys(games).length;
  if (uniqueGames > 1) {
    totalScore += (uniqueGames * 50);
  }

  return {
    totalScore,
    gameScores,
    level: getCollectiveLevel(totalScore)
  };
}

// Helper to aggregate a metric across sessions with fallback keys
function aggregateMetric(sessions, primaryKey, fallbackKeys = []) {
  let total = 0;
  let count = 0;

  sessions.forEach(s => {
    // Check root level, then markers, then dna object?
    // Structure varies, check everywhere safely.
    const markers = s.markers || {};
    const skillScores = s.skillScores || {};

    // 1. Primary Key
    let val = s[primaryKey] ?? skillScores[primaryKey] ?? markers[primaryKey];

    // 2. Fallbacks
    if (val === undefined && fallbackKeys.length > 0) {
      for (const key of fallbackKeys) {
        val = s[key] ?? skillScores[key] ?? markers[key];
        if (val !== undefined) break;
      }
    }

    if (val !== undefined && val !== null && typeof val === 'number') {
      total += val;
      count++;
    }
  });

  return count > 0 ? Math.round(total / count) : 0;
}

function calculateTrackMastery(sectorDNA) {
  const scores = Object.values(sectorDNA).map(dna => {
    return (dna.smoothness + dna.slipMastery + dna.sympathy) / 3;
  });

  if (scores.length === 0) return 0;
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}

function calculateSectorTrends(sessions, aggregatedDNA) {
  if (sessions.length < 2) return {};

  const latestSession = [...sessions].sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
    .find(s => s.sectorDNA && Object.keys(s.sectorDNA).length > 0);

  if (!latestSession) return {};

  const trends = {};
  Object.entries(latestSession.sectorDNA).forEach(([sectorId, currentDNA]) => {
    const historicalDNA = aggregatedDNA[sectorId];
    if (!historicalDNA) return;

    const currentPerf = (currentDNA.smoothness + currentDNA.slipMastery + currentDNA.hybridEfficiency + currentDNA.sympathy) / 4;
    const historicalPerf = (historicalDNA.smoothness + historicalDNA.slipMastery + historicalDNA.hybridEfficiency + historicalDNA.sympathy) / 4;

    const diff = currentPerf - historicalPerf;
    if (diff > 3) trends[sectorId] = 'up';
    else if (diff < -3) trends[sectorId] = 'down';
    else trends[sectorId] = 'stable';
  });

  return trends;
}

function aggregateSectorDNA(sessions) {
  const aggregated = {};

  sessions.forEach(s => {
    if (!s.sectorDNA) return;

    Object.entries(s.sectorDNA).forEach(([sectorId, dna]) => {
      if (!aggregated[sectorId]) {
        aggregated[sectorId] = {
          smoothness: { sum: 0, count: 0 },
          slipMastery: { sum: 0, count: 0 },
          hybridEfficiency: { sum: 0, count: 0 },
          sympathy: { sum: 0, count: 0 }
        };
      }

      Object.entries(dna).forEach(([metric, val]) => {
        if (aggregated[sectorId][metric]) {
          aggregated[sectorId][metric].sum += val;
          aggregated[sectorId][metric].count += 1;
        }
      });
    });
  });

  const final = {};
  Object.entries(aggregated).forEach(([sectorId, metrics]) => {
    final[sectorId] = {};
    Object.entries(metrics).forEach(([metric, data]) => {
      final[sectorId][metric] = data.count > 0 ? Math.round(data.sum / data.count) : 0;
    });
  });

  return final;
}

function parseTime(time) {
  if (!time) return NaN;
  const parts = String(time).split(':');
  if (parts.length === 2) {
    return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
  }
  return parseFloat(time);
}

/**
 * LAP TIME TIER SYSTEM (Track Titan Standard)
 * 
 * Calculates achievement tier based on lap time relative to benchmark targets.
 * 
 * Tier Structure:
 *   - Platinum: ≤ platinumTimeMs (world-class benchmark)
 *   - Gold: Top 1/3 of the gap between platinum and bronze
 *   - Silver: Bottom 2/3 of the gap between platinum and bronze
 *   - Bronze: > bronzeTimeMs (baseline competence)
 * 
 * @param {number} lapTimeMs - The driver's lap time in milliseconds
 * @param {number} platinumTimeMs - The platinum target time (e.g., Track Titan benchmark)
 * @param {number} bronzeTimeMs - The bronze threshold time (baseline)
 * @returns {Object} { tier, name, color, aura, delta, deltaFormatted }
 */
export const LAP_TIME_TIERS = {
  PLATINUM: { name: 'Platinum', color: 'text-cyan-400', aura: 'bg-cyan-500/20 border-cyan-500/30', icon: '💎' },
  GOLD: { name: 'Gold', color: 'text-yellow-400', aura: 'bg-yellow-500/10 border-yellow-500/20', icon: '🥇' },
  SILVER: { name: 'Silver', color: 'text-zinc-300', aura: 'bg-zinc-300/10 border-zinc-300/20', icon: '🥈' },
  BRONZE: { name: 'Bronze', color: 'text-orange-400', aura: 'bg-orange-500/10 border-orange-500/20', icon: '🥉' },
  NONE: { name: 'Unranked', color: 'text-white/40', aura: 'bg-white/5 border-white/10', icon: '⏱️' }
};

export function getLapTimeTier(lapTimeMs, platinumTimeMs, bronzeTimeMs) {
  if (!lapTimeMs || lapTimeMs <= 0 || !platinumTimeMs || !bronzeTimeMs) {
    return { ...LAP_TIME_TIERS.NONE, delta: null, deltaFormatted: '--' };
  }

  const delta = lapTimeMs - platinumTimeMs;
  const gap = bronzeTimeMs - platinumTimeMs;
  
  // Format delta as +X.XXXs or -X.XXXs
  const deltaFormatted = delta <= 0 
    ? `-${Math.abs(delta / 1000).toFixed(3)}s`
    : `+${(delta / 1000).toFixed(3)}s`;

  // Platinum: At or below the benchmark
  if (lapTimeMs <= platinumTimeMs) {
    return { ...LAP_TIME_TIERS.PLATINUM, delta, deltaFormatted };
  }

  // Bronze: Above the baseline threshold
  if (lapTimeMs > bronzeTimeMs) {
    return { ...LAP_TIME_TIERS.BRONZE, delta, deltaFormatted };
  }

  // Split the gap into thirds
  // Gold: Top 1/3 (closest to platinum)
  // Silver: Bottom 2/3 (closer to bronze)
  const goldThreshold = platinumTimeMs + (gap / 3);
  
  if (lapTimeMs <= goldThreshold) {
    return { ...LAP_TIME_TIERS.GOLD, delta, deltaFormatted };
  }

  return { ...LAP_TIME_TIERS.SILVER, delta, deltaFormatted };
}

/**
 * Calculate tier thresholds for display
 * @param {number} platinumTimeMs - Platinum benchmark
 * @param {number} bronzeTimeMs - Bronze baseline
 * @returns {Object} { platinum, gold, silver, bronze } with timeMs and formatted values
 */
export function getTierThresholds(platinumTimeMs, bronzeTimeMs) {
  const gap = bronzeTimeMs - platinumTimeMs;
  const goldThreshold = platinumTimeMs + (gap / 3);
  
  const formatMs = (ms) => {
    const mins = Math.floor(ms / 60000);
    const secs = ((ms % 60000) / 1000).toFixed(3);
    return `${mins}:${secs.padStart(6, '0')}`;
  };

  return {
    platinum: { timeMs: platinumTimeMs, formatted: formatMs(platinumTimeMs), label: '≤' },
    gold: { timeMs: goldThreshold, formatted: formatMs(goldThreshold), label: '≤' },
    silver: { timeMs: bronzeTimeMs, formatted: formatMs(bronzeTimeMs), label: '≤' },
    bronze: { timeMs: bronzeTimeMs, formatted: formatMs(bronzeTimeMs), label: '>' }
  };
}

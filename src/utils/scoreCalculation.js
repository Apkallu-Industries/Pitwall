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

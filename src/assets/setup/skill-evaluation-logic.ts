/**
 * SKILL EVALUATION LOGIC
 * Calculates pace gaps and determines the Academy Governance Tier.
 */

export const GOVERNANCE_TIERS = {
  FUNDAMENTALS: 'FUNDAMENTALS', // > 1.5s gap
  AWARENESS: 'AWARENESS',       // 0.5s - 1.5s gap
  MASTERY: 'MASTERY'            // < 0.5s gap
};

export function calculatePaceGap(lapTime: string | number | undefined, benchmarkTime: number | undefined): number {
  if (!lapTime || !benchmarkTime) return 2.0; // Fallback to safe zone
  
  // lapTime can be string "2:18.500" or number 138.5
  const normalizedLap = typeof lapTime === 'string' ? parseLapTime(lapTime) : (lapTime as number);
  const gap = normalizedLap - benchmarkTime;
  
  return Math.max(0, gap);
}

export function getGovernanceTier(paceGap: number): string {
  if (paceGap > 1.5) return GOVERNANCE_TIERS.FUNDAMENTALS;
  if (paceGap > 0.5) return GOVERNANCE_TIERS.AWARENESS;
  return GOVERNANCE_TIERS.MASTERY;
}

function parseLapTime(lapStr) {
  if (!lapStr.includes(':')) return parseFloat(lapStr);
  const [mins, secs] = lapStr.split(':');
  return (parseInt(mins) * 60) + parseFloat(secs);
}

/**
 * DRIVER DNA ENGINE
 * Tracks skill evolution and fault frequency across sessions.
 */
import { SkillProfile, Session, FaultFrequency } from './academy-types';

export function analyzeSkillEvolution(sessions: Session[]): SkillProfile | null {
  if (!sessions || sessions.length === 0) return null;

  const stats: SkillProfile = {
    totalSessions: sessions.length,
    faultFrequency: {} as FaultFrequency,
    paceTrend: [],
    consistencyScore: 0
  };

  // Analyze last 10 sessions for trends
  const recentSessions = sessions.slice(0, 10);
  
  recentSessions.forEach(session => {
    // Collect faults (this would normally come from a separate log, 
    // but for now we look at the session summary)
    if (session.technique_summary?.faults) {
      session.technique_summary.faults.forEach(fault => {
        stats.faultFrequency[fault.name] = (stats.faultFrequency[fault.name] || 0) + 1;
      });
    }

    if (session.lap_time) {
      stats.paceTrend.push(session.lap_time);
    }
  });

  // Calculate Consistency
  if (stats.paceTrend.length > 1) {
    // Simple standard deviation or range check for now
    stats.consistencyScore = calculateConsistency(stats.paceTrend);
  }

  return stats;
}

export function getRecommendedDrills(skillProfile: SkillProfile | null): string[] {
  const drills = [];
  
  if (!skillProfile) return ["Focus on consistency and line precision."];

  const mostFrequentFault = Object.entries(skillProfile.faultFrequency)
    .sort(([,a], [,b]) => b - a)[0];

  if (mostFrequentFault) {
    const [faultName] = mostFrequentFault;
    if (faultName === 'Over-Slowing') drills.push("Brake Release Drill: Release brakes 5m earlier to carry speed.");
    if (faultName === 'Early Apex') drills.push("Vision Drill: Focus on the marshal post beyond the turn-in point.");
    if (faultName === 'Digital Inputs') drills.push("String Theory: Imagine your steering and pedals are connected.");
  }

  return drills.length > 0 ? drills : ["Keep up the pace. Focus on incremental gains."];
}

function calculateConsistency(laps) {
  // Mock logic: 100 is perfect, 0 is chaotic
  return 85; 
}

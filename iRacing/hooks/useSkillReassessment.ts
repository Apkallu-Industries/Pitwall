import { useMemo } from 'react';
import { DriverSkill, DriverGrowthSnapshot, CoachingPlanRecord } from '../types';

// Define the thresholds for promotion/demotion
const PROMOTION_THRESHOLDS = {
    Novice: { masteryRate: 0.7, consistency: 0.75, sessions: 3 },
    Intermediate: { masteryRate: 0.8, consistency: 0.88, sessions: 4 },
};

const DEMOTION_THRESHOLDS = {
    Intermediate: { masteryRate: 0.4, consistency: 0.6, sessions: 3 },
    Expert: { masteryRate: 0.6, consistency: 0.75, sessions: 4 },
};

export const useSkillReassessment = (
    currentSkill: DriverSkill,
    snapshots: DriverGrowthSnapshot[],
    coachingHistory: CoachingPlanRecord[]
): { suggestion: 'promote' | 'demote' | null, rationale: string } => {
    return useMemo(() => {
        const totalSessions = snapshots.length;
        if (totalSessions < 2) {
            return { suggestion: null, rationale: '' };
        }

        // Calculate overall drill mastery rate
        const allDrills = coachingHistory.flatMap(p => p.plan);
        const completedDrills = allDrills.filter(d => d.completed).length;
        const masteryRate = allDrills.length > 0 ? completedDrills / allDrills.length : 0;

        // Calculate average consistency and smoothness from recent snapshots
        const recentSnapshots = snapshots.slice(-5); // Look at last 5 sessions
        const avgConsistency = recentSnapshots.reduce((acc, s) => acc + s.averageFingerprint.consistency, 0) / recentSnapshots.length;

        // Check for promotion
        if (currentSkill === 'Novice' && totalSessions >= PROMOTION_THRESHOLDS.Novice.sessions) {
            if (masteryRate > PROMOTION_THRESHOLDS.Novice.masteryRate && avgConsistency > PROMOTION_THRESHOLDS.Novice.consistency) {
                return {
                    suggestion: 'promote',
                    rationale: `You're consistently outperforming expectations for a Novice, with a drill mastery of ${(masteryRate * 100).toFixed(0)}% and high consistency. Ready for the next level?`
                };
            }
        } else if (currentSkill === 'Intermediate' && totalSessions >= PROMOTION_THRESHOLDS.Intermediate.sessions) {
            if (masteryRate > PROMOTION_THRESHOLDS.Intermediate.masteryRate && avgConsistency > PROMOTION_THRESHOLDS.Intermediate.consistency) {
                return {
                    suggestion: 'promote',
                    rationale: `Your performance shows expert-level consistency and drill mastery (${(masteryRate * 100).toFixed(0)}%). It's time to unlock the most advanced coaching.`
                };
            }
        }
        
        // Check for demotion
        if (currentSkill === 'Intermediate' && totalSessions >= DEMOTION_THRESHOLDS.Intermediate.sessions) {
            if (masteryRate < DEMOTION_THRESHOLDS.Intermediate.masteryRate && avgConsistency < DEMOTION_THRESHOLDS.Intermediate.consistency) {
                return {
                    suggestion: 'demote',
                    rationale: `Your recent results suggest you might benefit from more foundational coaching. Switching to Novice mode can help build a stronger base.`
                };
            }
        } else if (currentSkill === 'Expert' && totalSessions >= DEMOTION_THRESHOLDS.Expert.sessions) {
             if (masteryRate < DEMOTION_THRESHOLDS.Expert.masteryRate && avgConsistency < DEMOTION_THRESHOLDS.Expert.consistency) {
                return {
                    suggestion: 'demote',
                    rationale: `Your current results suggest a more balanced coaching approach could be beneficial. Would you like to explore Intermediate mode for a more supportive experience?`
                };
            }
        }

        return { suggestion: null, rationale: '' };
    }, [currentSkill, snapshots, coachingHistory]);
};

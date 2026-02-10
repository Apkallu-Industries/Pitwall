// hooks/useDriverGrowthTracker.ts
import { useMemo } from 'react';
import { SessionSummary, DriverGrowthSnapshot, DriverFingerprint } from '../types';

/**
 * A custom hook that processes an array of session summaries to create a series of growth snapshots.
 * This is used to visualize driver development over time.
 * @param summaries - An array of all session summaries for a driver.
 * @returns An array of DriverGrowthSnapshot objects, sorted by date.
 */
export const useDriverGrowthTracker = (summaries: SessionSummary[]): DriverGrowthSnapshot[] => {
    return useMemo(() => {
        if (!summaries || summaries.length === 0) {
            return [];
        }

        // Sort summaries by date to ensure chronological order
        const sortedSummaries = [...summaries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        const snapshots: DriverGrowthSnapshot[] = sortedSummaries.map(summary => {
            // The overallFingerprint from the summary is the average for that session.
            const averageFingerprint = summary.overallFingerprint || {
                aggression: 0,
                smoothness: 0,
                consistency: 0,
                mechanicalSympathy: 0,
                overdriving: 0,
                persona: 'Balanced'
            };

            const coachingThemes = summary.insightSummary.map(insight => {
                // A simple transformation: extract the core theme from a longer insight string.
                // This is a heuristic and could be more sophisticated.
                const match = insight.match(/"([^"]+)"/);
                return match ? match[1] : insight;
            });
            
            return {
                sessionId: summary.id,
                date: summary.date,
                car: summary.car,
                track: summary.track,
                averageFingerprint: averageFingerprint as DriverFingerprint,
                dominantPersona: averageFingerprint.persona,
                coachingThemes: coachingThemes,
                bestLapTime: summary.bestLapTime,
                averageLapTime: summary.averageLapTime,
            };
        });

        return snapshots;

    }, [summaries]);
};

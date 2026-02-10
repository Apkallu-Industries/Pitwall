import { useMemo } from 'react';
import { 
    PersonaTimelineEntry, 
    CoachingTip, 
    PersonaTransitionEvent, 
    DriverFingerprint, 
    SessionSummary, 
    LapSummary,
    CornerPerformance,
    CornerScorecardItem
} from '../types';

const getSessionInsights = (lapSummaries: LapSummary[], coachingHistory: CoachingTip[]): string[] => {
    const insights: string[] = [];
    if (coachingHistory.length === 0) {
        insights.push("Clean session! No specific coaching tips were triggered.");
        return insights;
    }

    const tipCounts: Record<string, number> = {};
    coachingHistory.forEach(tip => {
        tipCounts[tip.message] = (tipCounts[tip.message] || 0) + 1;
    });

    const mostFrequentTip = Object.entries(tipCounts).sort((a, b) => b[1] - a[1])[0];
    if (mostFrequentTip) {
        insights.push(`Most frequent tip (${mostFrequentTip[1]} times): "${mostFrequentTip[0]}"`);
    }

    const criticalTips = coachingHistory.filter(tip => tip.severity === 'critical').length;
    if (criticalTips > 2) {
        insights.push(`You received ${criticalTips} critical warnings. Focus on mechanical sympathy and consistency.`);
    }

    return insights;
};

const calculateStdDev = (arr: number[]): number => {
    if (arr.length < 2) return 0;
    const mean = arr.reduce((acc, val) => acc + val, 0) / arr.length;
    const variance = arr.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / arr.length;
    return Math.sqrt(variance);
};

const computeCornerScore = (
    type: string,
    minSpeedStdDev: number,
    bestMinSpeed: number,
    avgExitThrottle: number,
    maxBestMinSpeed: number // max across all corners for normalization
): number => {
    // Component Scores
    const consistencyScore = Math.max(0, 1 - (minSpeedStdDev / 8));
    const speedScore = maxBestMinSpeed > 0 ? bestMinSpeed / maxBestMinSpeed : 0;
    const exitScore = avgExitThrottle / 100;

    // Archetype-specific weighting
    let weights = { consistency: 0.4, speed: 0.3, exit: 0.3 }; // Default balanced weighting

    if (type.includes('hairpin')) {
        weights = { consistency: 0.5, speed: 0.2, exit: 0.3 }; // Prioritize consistency and exit
    } else if (type.includes('sweeper') || type.includes('long-corner')) {
        weights = { consistency: 0.3, speed: 0.5, exit: 0.2 }; // Prioritize carrying speed
    } else if (type.includes('chicane')) {
        weights = { consistency: 0.6, speed: 0.2, exit: 0.2 }; // Prioritize rhythm and consistency
    }
    
    const totalScore = (consistencyScore * weights.consistency) + (speedScore * weights.speed) + (exitScore * weights.exit);
    
    return Math.max(1, Math.min(10, totalScore * 10));
};

const generateCornerFeedback = (
    type: string,
    minSpeedStdDev: number,
    bestMinSpeed: number,
    avgMinSpeed: number,
    avgExitThrottle: number,
    maxBestMinSpeedOverall: number
): string => {
    const feedbackParts: string[] = [];

    // Archetype-specific feedback
    switch (type) {
        case 'hairpin':
            if (minSpeedStdDev > 4) feedbackParts.push('very inconsistent braking and rotation');
            if (avgExitThrottle < 70) feedbackParts.push('hesitant on throttle at exit');
            if (bestMinSpeed > avgMinSpeed + 5) feedbackParts.push('over-slowing at the apex on average');
            break;
        case 'sweeper':
        case 'long-corner':
            if (bestMinSpeed < maxBestMinSpeedOverall * 0.9 && maxBestMinSpeedOverall > 80) feedbackParts.push('could carry more minimum speed');
            if (avgExitThrottle < 85) feedbackParts.push('lacking commitment on the throttle');
            break;
        case 'chicane':
             if (minSpeedStdDev > 5) feedbackParts.push('lacking rhythm and consistency');
             if (avgExitThrottle < 60) feedbackParts.push('coasting too much on direction change');
             break;
        default:
             if (minSpeedStdDev > 4) feedbackParts.push('inconsistent apex speed');
             if (avgExitThrottle < 75) feedbackParts.push('hesitant on exit throttle');
             break;
    }

    if (feedbackParts.length === 0) {
        if (minSpeedStdDev < 1.5) return 'Very consistent performance.';
        return 'Solid, balanced performance.';
    }

    const first = feedbackParts.shift()!;
    return first.charAt(0).toUpperCase() + first.slice(1) + (feedbackParts.length > 0 ? `, but ${feedbackParts.join(' and ')}.` : '.');
};

export const useSessionSummary = (
    car: string,
    track: string,
    timeline: PersonaTimelineEntry[],
    coachingHistory: CoachingTip[],
    transitions: PersonaTransitionEvent[],
    overallFingerprint: DriverFingerprint | null,
    currentLap: number,
    cornerPerformances: CornerPerformance[],
    sessionLapTimes: number[]
): SessionSummary | null => {
    return useMemo(() => {
        const completedLaps = sessionLapTimes.length;
        if (completedLaps < 1 || !car || !track) {
            return null;
        }

        const lapSummaries: LapSummary[] = [];
        for (let i = 0; i < completedLaps; i++) {
            const lapNumber = i + 1;
            const timelineEntry = timeline.find(t => t.lapNumber === lapNumber);
            if (!timelineEntry) continue;

            lapSummaries.push({
                lapNumber: lapNumber,
                lapTime: sessionLapTimes[i],
                persona: timelineEntry.fingerprint.persona,
                fingerprint: timelineEntry.fingerprint,
                triggeredTips: coachingHistory.filter(tip => tip.lapNumber === lapNumber),
                transition: transitions.find(t => t.lapNumber === lapNumber),
                cornerPerformances: cornerPerformances.filter(p => p.lapNumber === lapNumber),
            });
        }
        
        const insightSummary = getSessionInsights(lapSummaries, coachingHistory);

        const performanceByCorner: Record<string, CornerPerformance[]> = {};
        cornerPerformances.forEach(p => {
            if (!performanceByCorner[p.cornerName]) {
                performanceByCorner[p.cornerName] = [];
            }
            performanceByCorner[p.cornerName].push(p);
        });

        const aggregatedData = Object.entries(performanceByCorner).map(([cornerName, perfs]) => {
            const lapCount = perfs.length;
            const cornerType = perfs[0]?.type || 'unknown';
            const minSpeeds = perfs.map(p => p.minSpeed);
            const avgEntrySpeed = perfs.reduce((sum, p) => sum + p.entrySpeed, 0) / lapCount;
            const avgMinSpeed = minSpeeds.reduce((sum, s) => sum + s, 0) / lapCount;
            const bestMinSpeed = Math.max(...minSpeeds);
            const minSpeedStdDev = calculateStdDev(minSpeeds);
            const avgExitThrottle = perfs.reduce((sum, p) => sum + p.exitThrottleApplication, 0) / lapCount;
            
            return { cornerName, type: cornerType, lapCount, avgEntrySpeed, avgMinSpeed, bestMinSpeed, minSpeedStdDev, avgExitThrottle };
        });

        const maxBestMinSpeedOverall = Math.max(0, ...aggregatedData.map(p => p.bestMinSpeed));

        const cornerScorecard: CornerScorecardItem[] = aggregatedData.map(perf => {
            const score = computeCornerScore(perf.type, perf.minSpeedStdDev, perf.bestMinSpeed, perf.avgExitThrottle, maxBestMinSpeedOverall);
            const feedback = generateCornerFeedback(perf.type, perf.minSpeedStdDev, perf.bestMinSpeed, perf.avgMinSpeed, perf.avgExitThrottle, maxBestMinSpeedOverall);
            return { ...perf, score, feedback };
        }).sort((a,b) => a.cornerName.localeCompare(b.cornerName));

        const bestLapTime = sessionLapTimes && sessionLapTimes.length > 0 ? Math.min(...sessionLapTimes) : undefined;
        const averageLapTime = sessionLapTimes && sessionLapTimes.length > 0 ? sessionLapTimes.reduce((a, b) => a + b, 0) / sessionLapTimes.length : undefined;

        return {
            id: Date.now().toString(),
            date: new Date().toISOString(),
            car,
            track,
            totalLaps: completedLaps,
            overallFingerprint,
            insightSummary,
            lapSummaries,
            cornerScorecard,
            bestLapTime,
            averageLapTime,
        };
    }, [car, track, timeline, coachingHistory, transitions, overallFingerprint, currentLap, cornerPerformances, sessionLapTimes]);
};
import React, { useMemo } from 'react';
import { Star, Target, Zap, TrendingUp } from 'lucide-react';
import trophyBronze from '../../assets/icons/trophy-bronze.png';
import trophySilver from '../../assets/icons/trophy-silver.png';
import trophyGold from '../../assets/icons/trophy-gold.png';
import trophyPlatinum from '../../assets/icons/trophy-platinum.png';
import { findBenchmark } from '@/data/iracingBenchmarks';
import { getLapTimeTier, getTierThresholds } from '@/utils/scoreCalculation';

/**
 * DriverProgression - The "Ascension" bar for the Legend Engine.
 * Reflects PERFORMANCE TIER from dynamic benchmark lookup per track/car combo.
 * Falls back gracefully when no benchmark data is available.
 */
export function DriverProgression({ driver, session }) {
    const history = driver?.history || { totalLaps: 0, avgOverallScore: 0, archetype: 'Neutral' };

    // Get best lap time from session to determine performance tier
    const bestLapMs = session?.bestLap?.lapTime || history.bestLapMs || 0;
    const avgScore = history.avgOverallScore || session?.avgScore || 0;

    // ═══════════════════════════════════════════════════════════════════════════
    // 📊 CALCULATE REAL METRICS (No more hardcoded fallbacks!)
    // ═══════════════════════════════════════════════════════════════════════════

    // Consistency: Based on lap time variance (lower variance = higher score)
    // Uses laps from the current session
    const calculateConsistency = () => {
        const laps = session?.laps || [];
        const validLaps = laps.filter(l => l?.lapTime > 0 && !l?.isOutlap && !l?.isInlap);
        if (validLaps.length < 2) return history.consistency || 0;

        const times = validLaps.map(l => l.lapTime || l.lapTimeMs / 1000);
        const avg = times.reduce((a, b) => a + b, 0) / times.length;
        const variance = times.reduce((sum, t) => sum + Math.pow(t - avg, 2), 0) / times.length;
        const stdDev = Math.sqrt(variance);

        // Convert std dev to a 0-100 score (lower variance = higher score)
        // 0.5s std dev = 75%, 1.0s = 50%, 2.0s = 25%
        const score = Math.max(0, Math.min(100, 100 - (stdDev * 50)));
        return Math.round(score);
    };

    // Focus: Based on incident rate and invalid laps
    const calculateFocus = () => {
        const laps = session?.laps || [];
        if (laps.length < 1) return history.focus || 0;

        const totalLaps = laps.length;
        const invalidLaps = laps.filter(l => l?.isValid === false).length;
        const incidentCount = session?.incidentCount || laps.reduce((sum, l) => sum + (l?.incidents || 0), 0);

        // Penalty: each invalid lap -10%, each incident -5%
        const penalty = (invalidLaps / totalLaps) * 30 + (incidentCount * 5);
        const score = Math.max(0, Math.min(100, 100 - penalty));
        return Math.round(score);
    };

    // Intensity: Based on lap count in session and pace improvement
    const calculateIntensity = () => {
        const laps = session?.laps || [];
        const lapCount = laps.length;

        if (lapCount >= 20) return 'Extreme';
        if (lapCount >= 15) return 'High';
        if (lapCount >= 8) return 'Medium';
        if (lapCount >= 3) return 'Low';
        return 'Starting';
    };

    const consistencyScore = calculateConsistency();
    const focusScore = calculateFocus();
    const intensityLevel = calculateIntensity();

    // ═══════════════════════════════════════════════════════════════════════════
    // 🎯 DYNAMIC BENCHMARK LOOKUP — track/car specific, no more hardcoded times
    // ═══════════════════════════════════════════════════════════════════════════
    const benchmark = useMemo(() => {
        const trackName = session?.trackName || '';
        const carName = session?.carName || '';
        if (!trackName || !carName) return null;
        return findBenchmark(trackName, carName);
    }, [session?.trackName, session?.carName]);

    const tierResult = useMemo(() => {
        if (!benchmark || !bestLapMs) return null;
        return getLapTimeTier(bestLapMs, benchmark.platinumTimeMs, benchmark.bronzeTimeMs);
    }, [benchmark, bestLapMs]);

    const thresholds = useMemo(() => {
        if (!benchmark) return null;
        return getTierThresholds(benchmark.platinumTimeMs, benchmark.bronzeTimeMs);
    }, [benchmark]);

    // Map tier result to rank string, fallback to BRONZE if no benchmark
    const performanceTier = tierResult?.name?.toUpperCase() || 'BRONZE';

    // Experience-based progression (keeps grinding incentive)
    const totalLaps = history.totalLaps || session?.laps?.length || 0;
    const experienceProgress = Math.min(100, Math.floor((totalLaps % 100)));

    const tierColors = {
        'PLATINUM': { text: 'text-cyan-400', bg: 'bg-cyan-400', glow: 'rgba(34, 211, 238, 0.4)' },
        'GOLD': { text: 'text-amber-400', bg: 'bg-amber-400', glow: 'rgba(251, 191, 36, 0.4)' },
        'SILVER': { text: 'text-slate-300', bg: 'bg-slate-300', glow: 'rgba(203, 213, 225, 0.4)' },
        'BRONZE': { text: 'text-orange-400', bg: 'bg-orange-400', glow: 'rgba(251, 146, 60, 0.4)' }
    };

    const colors = tierColors[performanceTier];

    const trophyMap = {
        'BRONZE': trophyBronze,
        'SILVER': trophySilver,
        'GOLD': trophyGold,
        'PLATINUM': trophyPlatinum
    };

    const currentTrophy = trophyMap[performanceTier];

    // Calculate what's needed for next tier — fully dynamic from benchmark data
    const nextTier = useMemo(() => {
        if (!thresholds || !bestLapMs || bestLapMs <= 0) return null;
        if (performanceTier === 'PLATINUM') return null; // Already at peak

        // Determine the threshold the driver needs to beat for the next tier
        let targetTimeMs, targetTier;
        if (performanceTier === 'BRONZE') {
            targetTimeMs = thresholds.silver.timeMs;  // bronze → silver boundary
            targetTier = 'SILVER';
        } else if (performanceTier === 'SILVER') {
            targetTimeMs = thresholds.gold.timeMs;    // silver → gold boundary
            targetTier = 'GOLD';
        } else if (performanceTier === 'GOLD') {
            targetTimeMs = thresholds.platinum.timeMs; // gold → platinum boundary
            targetTier = 'PLATINUM';
        } else {
            return null;
        }

        const gapMs = bestLapMs - targetTimeMs;
        const gapSec = (gapMs / 1000).toFixed(1);
        return { tier: targetTier, target: thresholds[targetTier.toLowerCase()]?.formatted || '--', gap: gapSec };
    }, [thresholds, bestLapMs, performanceTier]);

    return (
        <div className="bg-transparent border border-white/10 rounded-2xl p-6 relative overflow-hidden group">
            {/* Subtle glow effect based on tier */}
            <div
                className="absolute inset-0 opacity-10 pointer-events-none transition-opacity duration-500 group-hover:opacity-20"
                style={{ background: `radial-gradient(ellipse at top left, ${colors.glow}, transparent 50%)` }}
            />

            <div className="flex items-center justify-between mb-4 relative">
                {/* Dynamic Rank Trophy */}
                <div className="flex items-center gap-4">
                    <img
                        src={currentTrophy}
                        alt="Performance Trophy"
                        className="w-14 h-14 object-contain drop-shadow-[0_0_12px_var(--trophy-glow)] group-hover:scale-110 transition-transform duration-300"
                        style={{ '--trophy-glow': colors.glow }}
                    />
                    <div className="space-y-1">
                        <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Sovereign Standing</span>
                        <div className="flex items-center gap-3">
                            <h4 className={`text-2xl font-black italic tracking-tighter ${colors.text}`}>
                                {performanceTier} <span className="text-white/20 not-italic font-normal ml-1">RANK</span>
                            </h4>
                            <div className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-md text-[9px] font-black uppercase text-white/40">
                                {history.archetype || driver?.archetype || 'Neutral'}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="text-right">
                    <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Experience</span>
                    <div className="text-lg font-mono font-black text-white">
                        {totalLaps} <span className="text-[10px] text-white/20">LAPS</span>
                    </div>
                </div>
            </div>

            {/* Progression Bar - Now shows progress to next tier */}
            <div className="space-y-2">
                <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-white/40">
                    <span>Ascension Progress</span>
                    {nextTier ? (
                        <span className="flex items-center gap-1">
                            <TrendingUp className="w-3 h-3" />
                            {nextTier.gap}s to {nextTier.tier}
                        </span>
                    ) : (
                        <span className="text-cyan-400">⚡ Peak Performance</span>
                    )}
                </div>
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                    <div
                        className={`h-full ${colors.bg} transition-all duration-1000`}
                        style={{
                            width: nextTier ? `${Math.max(5, 100 - (parseFloat(nextTier.gap) * 20))}%` : '100%',
                            boxShadow: `0 0 10px ${colors.glow}`
                        }}
                    />
                </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-6">
                <div className="flex items-center gap-2">
                    <Star className="w-3.5 h-3.5 text-amber-400" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Consistency</span>
                        <span className={`text-xs font-black ${consistencyScore >= 70 ? 'text-emerald-400' : consistencyScore >= 40 ? 'text-amber-400' : 'text-white/60'}`}>
                            {consistencyScore > 0 ? `${consistencyScore}%` : '--'}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Target className="w-3.5 h-3.5 text-rose-400" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Focus</span>
                        <span className={`text-xs font-black ${focusScore >= 80 ? 'text-emerald-400' : focusScore >= 50 ? 'text-amber-400' : 'text-white/60'}`}>
                            {focusScore > 0 ? `${focusScore}%` : '--'}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-cyan-400" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Intensity</span>
                        <span className={`text-xs font-black ${intensityLevel === 'Extreme' ? 'text-rose-400' : intensityLevel === 'High' ? 'text-amber-400' : 'text-white/60'}`}>
                            {intensityLevel}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}

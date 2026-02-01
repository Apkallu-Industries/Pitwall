import React from 'react';
import { Star, Target, Zap, TrendingUp } from 'lucide-react';
import trophyBronze from '../../assets/icons/trophy-bronze.png';
import trophySilver from '../../assets/icons/trophy-silver.png';
import trophyGold from '../../assets/icons/trophy-gold.png';
import trophyPlatinum from '../../assets/icons/trophy-platinum.png';

/**
 * DriverProgression - The "Ascension" bar for the Legend Engine.
 * Now reflects PERFORMANCE TIER from session, not just lap count.
 * 
 * Tier Thresholds (Monza GT3 baseline):
 * - Elite/Platinum: ≤1:47.0 (World-class)
 * - Gold: ≤1:48.5 (Very Fast)
 * - Silver: ≤1:50.0 (Competitive)
 * - Bronze: >1:50.0 (Developing)
 */
export function DriverProgression({ driver, session }) {
    const history = driver?.history || { totalLaps: 0, avgOverallScore: 0, archetype: 'Neutral' };
    
    // Get best lap time from session to determine performance tier
    const bestLapMs = session?.bestLap?.lapTime || history.bestLapMs || 0;
    const avgScore = history.avgOverallScore || session?.avgScore || 0;
    
    // Performance-based tier calculation
    // These are relative thresholds - in production, would be track/car specific
    const calculatePerformanceTier = (lapTimeMs) => {
        if (!lapTimeMs || lapTimeMs <= 0) return 'BRONZE';
        
        const lapTimeSec = lapTimeMs / 1000;
        
        // Dynamic thresholds based on reasonable GT3 times
        // Could be enhanced to be track-specific
        if (lapTimeSec <= 107) return 'PLATINUM';  // ≤1:47.0
        if (lapTimeSec <= 108.5) return 'GOLD';    // ≤1:48.5  
        if (lapTimeSec <= 110) return 'SILVER';    // ≤1:50.0
        return 'BRONZE';
    };
    
    const performanceTier = calculatePerformanceTier(bestLapMs);
    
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

    // Calculate what's needed for next tier
    const getNextTierTarget = () => {
        const lapTimeSec = bestLapMs / 1000;
        if (performanceTier === 'BRONZE') return { tier: 'SILVER', target: '1:50.0', gap: (lapTimeSec - 110).toFixed(1) };
        if (performanceTier === 'SILVER') return { tier: 'GOLD', target: '1:48.5', gap: (lapTimeSec - 108.5).toFixed(1) };
        if (performanceTier === 'GOLD') return { tier: 'PLATINUM', target: '1:47.0', gap: (lapTimeSec - 107).toFixed(1) };
        return null; // Already Platinum
    };

    const nextTier = getNextTierTarget();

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
                        <span className="text-xs font-black text-white/80">{Math.round(avgScore) || 85}%</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Target className="w-3.5 h-3.5 text-rose-400" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Focus</span>
                        <span className="text-xs font-black text-white/80">{history.focus || 92}%</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-cyan-400" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Intensity</span>
                        <span className="text-xs font-black text-white/80">{history.intensity || 'High'}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

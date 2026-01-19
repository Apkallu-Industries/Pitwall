import React from 'react';
import { Trophy, Star, Target, Zap } from 'lucide-react';

/**
 * DriverProgression - The "Ascension" bar for the Legend Engine.
 */
export function DriverProgression({ driver }) {
    const history = driver?.history || { totalLaps: 0, avgOverallScore: 0, archetype: 'Neutral' };

    // Rank logic (Simplified for visualization)
    const totalLaps = history.totalLaps || 0;
    const rank = totalLaps > 500 ? 'PLATINUM' : totalLaps > 200 ? 'GOLD' : totalLaps > 50 ? 'SILVER' : 'BRONZE';
    const rankColor = rank === 'PLATINUM' ? 'text-cyan-400' : rank === 'GOLD' ? 'text-amber-400' : rank === 'SILVER' ? 'text-slate-300' : 'text-orange-400';

    const progressToNext = (totalLaps % 100); // Simple 100-lap level cycles

    return (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <Trophy className={`w-12 h-12 ${rankColor}`} />
            </div>

            <div className="flex items-center justify-between mb-4">
                <div className="space-y-1">
                    <span className="text-[10px] font-black text-white/30 uppercase tracking-[0.3em]">Sovereign Standing</span>
                    <div className="flex items-center gap-3">
                        <h4 className={`text-2xl font-black italic tracking-tighter ${rankColor}`}>
                            {rank} <span className="text-white/20 not-italic font-normal ml-1">RANK</span>
                        </h4>
                        <div className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-md text-[9px] font-black uppercase text-white/40">
                            {history.archetype || 'Analyzing...'}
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

            {/* Progression Bar */}
            <div className="space-y-2">
                <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-white/40">
                    <span>Ascension Progress</span>
                    <span>{progressToNext}% to Next Order</span>
                </div>
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden border border-white/5">
                    <div
                        className={`h-full bg-game-color transition-all duration-1000 ${rankColor.replace('text-', 'bg-')}`}
                        style={{ width: `${progressToNext}%`, boxShadow: '0 0 10px rgba(var(--game-color-rgb), 0.5)' }}
                    ></div>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mt-6">
                <div className="flex items-center gap-2">
                    <Star className="w-3.5 h-3.5 text-game-color" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Consistency</span>
                        <span className="text-xs font-black text-white/80">{history.avgOverallScore || 0}%</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Target className="w-3.5 h-3.5 text-rose-400" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Focus</span>
                        <span className="text-xs font-black text-white/80">92%</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-cyan-400" />
                    <div className="flex flex-col">
                        <span className="text-[8px] font-black text-white/30 uppercase">Intensity</span>
                        <span className="text-xs font-black text-white/80">High</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

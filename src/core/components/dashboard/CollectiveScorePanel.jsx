import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@core/components/ui/tooltip";

// Default game metadata for segments when not provided
const DEFAULT_SUPPORTED_GAMES = [
    { id: 'iracing', name: 'iRacing', color: '#10b981' },
    { id: 'pmr', name: 'PMR', color: '#f59e0b' },
    { id: 'acc', name: 'ACC', color: '#a855f7' },
    { id: 'acevo', name: 'ACE Evo', color: '#f43f5e' },
    { id: 'lmu', name: 'LMU', color: '#06b6d4' },
    { id: 'rennsport', name: 'Rennsport', color: '#22c55e' },
];

/**
 * CollectiveScorePanel - Hexagonal/Arc visualization of multi-sim mastery.
 * Shows segments for each supported game, filling when the user has a score.
 */
export default function CollectiveScorePanel({ gameScores = {}, totalScore = 0, supportedGames = null, className }) {
    const gamesToUse = supportedGames || DEFAULT_SUPPORTED_GAMES;
    const totalGames = gamesToUse.length;
    const activeGames = Object.keys(gameScores).filter(g => gameScores[g] > 0).length;

    // Calculate segment angle for arc visualization (safeguard against empty registry)
    const segmentAngle = totalGames > 0 ? 360 / totalGames : 0;

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <div className={cn(
                        "relative flex items-center justify-center p-4 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md overflow-hidden group cursor-pointer transition-all duration-500 hover:border-cyan-500/30",
                        className
                    )}>
                        {/* Animated glow background */}
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700">
                            <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 via-transparent to-purple-500/10" />
                        </div>

                        {/* Hexagon/Radial Segments */}
                        <div className="relative w-28 h-28">
                            <svg viewBox="0 0 100 100" className="w-full h-full">
                                {/* Background ring */}
                                <circle
                                    cx="50"
                                    cy="50"
                                    r="42"
                                    fill="none"
                                    stroke="rgba(255,255,255,0.1)"
                                    strokeWidth="8"
                                />

                                {/* Game segments */}
                                {gamesToUse.map((game, index) => {
                                    const hasScore = gameScores[game.id] > 0;
                                    const startAngle = index * segmentAngle - 90;
                                    const endAngle = startAngle + segmentAngle - 2; // Gap between segments

                                    // Calculate arc path
                                    const startRad = (startAngle * Math.PI) / 180;
                                    const endRad = (endAngle * Math.PI) / 180;
                                    const x1 = 50 + 42 * Math.cos(startRad);
                                    const y1 = 50 + 42 * Math.sin(startRad);
                                    const x2 = 50 + 42 * Math.cos(endRad);
                                    const y2 = 50 + 42 * Math.sin(endRad);
                                    const largeArc = segmentAngle > 180 ? 1 : 0;

                                    return (
                                        <motion.path
                                            key={game.id}
                                            d={`M ${x1} ${y1} A 42 42 0 ${largeArc} 1 ${x2} ${y2}`}
                                            fill="none"
                                            stroke={hasScore ? game.color : 'rgba(255,255,255,0.05)'}
                                            strokeWidth="8"
                                            strokeLinecap="round"
                                            initial={{ pathLength: 0, opacity: 0 }}
                                            animate={{ pathLength: 1, opacity: 1 }}
                                            transition={{ delay: index * 0.1, duration: 0.5 }}
                                            style={{
                                                filter: hasScore ? `drop-shadow(0 0 6px ${game.color})` : 'none'
                                            }}
                                        />
                                    );
                                })}
                            </svg>

                            {/* Center Score Display */}
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <motion.span
                                    className="text-2xl font-black font-mono text-white"
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ type: 'spring', stiffness: 200, delay: 0.3 }}
                                >
                                    {totalScore}
                                </motion.span>
                                <span className="text-[8px] font-black text-white/40 uppercase tracking-widest">
                                    Collective
                                </span>
                            </div>
                        </div>

                        {/* Side Stats */}
                        <div className="ml-4 flex flex-col gap-1.5">
                            <div className="text-[9px] font-black text-white/50 uppercase tracking-widest">
                                Multi-Sim Mastery
                            </div>
                            <div className="flex items-baseline gap-1">
                                <span className="text-lg font-black text-cyan-400">{activeGames}</span>
                                <span className="text-[10px] font-bold text-white/40">/ {totalGames} SIMS</span>
                            </div>
                            <div className="text-[8px] font-bold text-white/30 uppercase tracking-wider">
                                {activeGames === 0 ? 'Start driving to rank up' :
                                    activeGames === totalGames ? 'SOVEREIGN ACHIEVED' :
                                        `${totalGames - activeGames} more to unlock`}
                            </div>
                        </div>
                    </div>
                </TooltipTrigger>

                <TooltipContent side="bottom" className="bg-black/95 border-white/10 p-4 w-72">
                    <div className="space-y-3">
                        <h4 className="text-xs font-black text-white/60 uppercase tracking-widest border-b border-white/10 pb-2">
                            Multi-Sim Mastery
                        </h4>
                        <p className="text-[10px] text-white/50 leading-relaxed">
                            Your collective score is the sum of your best lap scores across all sims. 
                            Even 100% mastery in one sim only fills {Math.round(100 / totalGames)}% of your total potential.
                        </p>
                        <div className="space-y-2 pt-2 border-t border-white/10">
                            {gamesToUse.map(game => (
                                <div key={game.id} className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div
                                            className="w-2 h-2 rounded-full"
                                            style={{ backgroundColor: gameScores[game.id] > 0 ? game.color : 'rgba(255,255,255,0.1)' }}
                                        />
                                        <span className="text-xs text-white/80">{game.name}</span>
                                    </div>
                                    <span className="text-xs font-mono font-bold text-white">
                                        {gameScores[game.id] || '--'}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <div className="pt-2 border-t border-white/10 flex justify-between">
                            <span className="text-[10px] font-bold text-amber-400">Multi-Sim Bonus</span>
                            <span className="text-[10px] font-mono font-bold text-amber-400">
                                +{activeGames * 50} pts
                            </span>
                        </div>
                        <p className="text-[9px] text-white/30 italic">
                            Drive more sims to unlock your full potential!
                        </p>
                    </div>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}

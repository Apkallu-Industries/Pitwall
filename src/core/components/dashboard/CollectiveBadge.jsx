import React, { useMemo } from 'react';
import { calculateCollectiveScore } from '@/utils/scoreCalculation';
import { Badge } from "@core/components/ui/badge";
import { Trophy, Star, Target, Crown } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@core/components/ui/tooltip";

export default function CollectiveBadge({ sessions, className }) {
    const { totalScore, gameScores, level } = useMemo(() => calculateCollectiveScore(sessions), [sessions]);

    // Determine Icon
    const Icon = level.name === 'Sovereign' ? Crown :
        level.name === 'Polymath' ? Target :
            level.name === 'Adept' ? Star : Trophy;

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <motion.div
                        whileHover={{ scale: 1.05 }}
                        className={cn(
                            "group cursor-pointer flex items-center gap-3 px-4 py-1.5 rounded-xl border transition-all duration-300",
                            "bg-transparent",
                            level.name === 'Sovereign' ? "border-purple-500/50 shadow-[0_0_15px_rgba(168,85,247,0.3)]" :
                                level.name === 'Polymath' ? "border-amber-500/50 shadow-[0_0_10px_rgba(245,158,11,0.2)]" :
                                    level.name === 'Adept' ? "border-cyan-500/30" : "border-white/10",
                            className
                        )}
                    >
                        <div className={cn(
                            "p-1.5 rounded-lg border",
                            level.name === 'Sovereign' ? "bg-purple-500/20 border-purple-500/40" :
                                level.name === 'Polymath' ? "bg-amber-500/20 border-amber-500/40" :
                                    level.name === 'Adept' ? "bg-cyan-500/20 border-cyan-500/40" : "bg-white/10 border-white/20"
                        )}>
                            <Icon className={cn("w-4 h-4", level.color)} />
                        </div>

                        <div className="flex flex-col">
                            <span className="text-[9px] uppercase tracking-widest font-bold text-white/50">
                                Collective Rank
                            </span>
                            <div className="flex items-baseline gap-2">
                                <span className={cn("text-base font-black font-mono tracking-tighter", level.color)}>
                                    {totalScore}
                                </span>
                                <span className="text-[10px] font-bold text-white/80">
                                    {level.name}
                                </span>
                            </div>
                        </div>
                    </motion.div>
                </TooltipTrigger>
                <TooltipContent className="bg-black/90 border-white/10 p-3">
                    <div className="space-y-2">
                        <h4 className="text-xs font-bold text-white/60 uppercase tracking-widest border-b border-white/10 pb-1">
                            Legacy Breakdown
                        </h4>
                        <div className="space-y-1">
                            {Object.entries(gameScores).map(([game, score]) => (
                                <div key={game} className="flex items-center justify-between gap-4 text-xs">
                                    <span className="capitalize text-white/80 w-20">{game === 'acevo' ? 'ACE Evo' : game}</span>
                                    <span className="font-mono font-bold text-white">{score}</span>
                                </div>
                            ))}
                            <div className="pt-2 mt-2 border-t border-white/10 flex justify-between gap-4 text-xs font-bold text-amber-400">
                                <span>Sim Bonus (x{Object.keys(gameScores).length})</span>
                                <span>+{Object.keys(gameScores).length * 50}</span>
                            </div>
                        </div>
                    </div>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}

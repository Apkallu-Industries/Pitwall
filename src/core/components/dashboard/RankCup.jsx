import React from 'react';
import { Trophy } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from "@/lib/utils";

/**
 * RankCup - Displays a trophy cup icon with rank color and score.
 * @param {number} score - Driver score (0-600)
 * @param {string} className - Additional classes
 */
export default function RankCup({ score = 0, className }) {
    // Determine rank based on score
    const getRank = (s) => {
        if (s >= 540) return { name: 'Platinum', color: '#06b6d4', bgColor: 'bg-cyan-500/20', borderColor: 'border-cyan-500/40' };
        if (s >= 450) return { name: 'Gold', color: '#f59e0b', bgColor: 'bg-amber-500/20', borderColor: 'border-amber-500/40' };
        if (s >= 360) return { name: 'Silver', color: '#94a3b8', bgColor: 'bg-slate-400/20', borderColor: 'border-slate-400/40' };
        if (s >= 240) return { name: 'Bronze', color: '#f97316', bgColor: 'bg-orange-500/20', borderColor: 'border-orange-500/40' };
        if (s > 0) return { name: 'Rookie', color: '#71717a', bgColor: 'bg-zinc-500/20', borderColor: 'border-zinc-500/40' };
        return { name: 'Unranked', color: '#3f3f46', bgColor: 'bg-transparent', borderColor: 'border-white/10' };
    };

    const rank = getRank(score);
    const hasScore = score > 0;

    return (
        <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={cn(
                "relative flex flex-col items-center justify-center rounded-xl border p-2 transition-all duration-300",
                hasScore ? rank.bgColor : "bg-transparent",
                hasScore ? rank.borderColor : "border-white/10 border-dashed",
                className
            )}
        >
            {/* Cup Icon */}
            <Trophy
                className={cn(
                    "w-6 h-6 transition-all duration-500",
                    hasScore ? "drop-shadow-[0_0_8px_currentColor]" : ""
                )}
                style={{ color: rank.color }}
                strokeWidth={hasScore ? 2.5 : 1.5}
                fill={hasScore ? rank.color : "none"}
            />

            {/* Score Number */}
            <span
                className={cn(
                    "text-[10px] font-black font-mono mt-0.5 transition-colors",
                    hasScore ? "text-white" : "text-white/30"
                )}
            >
                {hasScore ? score : '--'}
            </span>

            {/* Glow effect for high ranks */}
            {score >= 450 && (
                <div
                    className="absolute inset-0 rounded-xl opacity-30 blur-md pointer-events-none"
                    style={{ backgroundColor: rank.color }}
                />
            )}
        </motion.div>
    );
}

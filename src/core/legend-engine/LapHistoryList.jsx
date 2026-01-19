import React, { useMemo } from 'react';
import { Crown, AlertCircle, CheckCircle2, Clock, MessageSquare } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@core/components/ui/tooltip";

/**
 * LapHistoryList - The "Battle Log" of sectors and laps.
 * Now with Cinematic Glow and Oracle Commentary.
 */
export function LapHistoryList({ laps = [], bestLap }) {
    // Calculate session best sectors for purple marking
    const sessionBestSectors = useMemo(() => {
        const bests = [];
        laps.forEach(lap => {
            if (!lap.sectors) return;
            lap.sectors.forEach((time, i) => {
                if (!time) return;
                if (!bests[i] || time < bests[i]) {
                    bests[i] = time;
                }
            });
        });
        return bests;
    }, [laps]);

    if (laps.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-12 bg-white/5 border border-dashed border-white/10 rounded-3xl h-[400px]">
                <Clock className="w-8 h-8 text-white/20 mb-3 animate-pulse" />
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Awaiting First Sector...</p>
            </div>
        );
    }

    return (
        <TooltipProvider delayDuration={0}>
            <div className="space-y-3 overflow-y-auto max-h-[600px] pr-2 scrollbar-thin scrollbar-thumb-white/10 pb-4">
                {laps.map((lap, index) => {
                    const isFastest = bestLap && lap.lapNumber === bestLap.lapNumber;
                    const delta = bestLap ? (lap.lapTime - bestLap.lapTime) / 1000 : 0;

                    // Simple AI Commentary logic (mock for now, or read from lap.aiSummary)
                    const commentary = lap.aiSummary || (isFastest
                        ? "Absolute precision. The benchmark has been set."
                        : delta > 2.0
                            ? "Lost rhythm in the technical section. Reset focus."
                            : "Solid pace. Consistent entry angles.");

                    return (
                        <div
                            key={lap.lapNumber}
                            className={`group relative grid grid-cols-12 gap-4 items-center p-4 rounded-2xl border transition-all duration-500
                                ${isFastest
                                    ? 'bg-purple-500/10 border-purple-500/50 shadow-[0_0_30px_rgba(168,85,247,0.1)]'
                                    : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/[0.07]'
                                }
                                animate-in fade-in slide-in-from-left-4
                            `}
                            style={{ animationDelay: `${index * 50}ms` }}
                        >
                            {/* Lap Identity */}
                            <div className="col-span-2 flex items-center gap-3">
                                <span className={`text-sm font-black italic ${isFastest ? 'text-purple-400' : 'text-white/40'}`}>
                                    L{lap.lapNumber}
                                </span>
                                {isFastest && <Crown className="w-4 h-4 text-purple-400 animate-bounce" />}
                            </div>

                            {/* Lap Time & Delta */}
                            <div className="col-span-3 flex flex-col relative group/time">
                                <span className={`text-lg font-mono font-black tracking-tighter ${isFastest ? 'text-purple-100 shadow-purple-500/50 drop-shadow-sm' : 'text-white'}`}>
                                    {formatTime(lap.lapTime)}
                                </span>
                                {index > 0 && delta !== 0 && (
                                    <span className={`text-[10px] font-bold ${delta > 0 ? 'text-rose-500' : delta < 0 ? 'text-emerald-500' : 'text-white/40'}`}>
                                        {delta > 0 ? '+' : ''}{delta.toFixed(3)}s
                                    </span>
                                )}

                                {/* Hidden AI Commentary Tooltip on Time Hover */}
                                <div className="absolute left-0 -top-8 bg-black border border-white/20 px-3 py-1.5 rounded-lg opacity-0 group-hover/time:opacity-100 transition-opacity pointer-events-none z-10 w-48 shadow-xl">
                                    <div className="flex items-center gap-2 text-[9px] font-bold text-gray-300">
                                        <MessageSquare className="w-3 h-3 text-game-color" />
                                        "{commentary}"
                                    </div>
                                </div>
                            </div>

                            {/* Sector Ribbon */}
                            <div className="col-span-6 flex gap-1 items-center h-8">
                                {lap.sectors && lap.sectors.map((time, sIndex) => {
                                    const isPurple = time && time <= sessionBestSectors[sIndex] && time > 0;
                                    const isDirty = lap.incidents > 0;

                                    let bgClass = "bg-white/5";
                                    let textClass = "text-white/20";

                                    if (isPurple) {
                                        bgClass = "bg-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.5)] scale-y-110 z-10";
                                        textClass = "text-white font-bold";
                                    } else if (isDirty) {
                                        bgClass = "bg-rose-500/80";
                                    } else if (time) {
                                        bgClass = "bg-emerald-500/80";
                                    }

                                    return (
                                        <Tooltip key={sIndex}>
                                            <TooltipTrigger asChild>
                                                <div
                                                    className={`flex-1 h-full rounded-sm ${bgClass} relative group/sector transition-all hover:scale-y-125 hover:z-20 cursor-crosshair flex items-center justify-center`}
                                                >
                                                    {/* Screen Reader / Tiny Text if needed, currently simplistic visual bar */}
                                                </div>
                                            </TooltipTrigger>
                                            <TooltipContent className="bg-black/90 border-white/10 text-xs font-mono">
                                                <p><span className="text-white/50">S{sIndex + 1}:</span> <span className="text-white font-bold">{formatTime(time)}</span></p>
                                            </TooltipContent>
                                        </Tooltip>
                                    );
                                })}
                            </div>

                            {/* Status Icon */}
                            <div className="col-span-1 flex justify-end">
                                {lap.incidents > 0 ? (
                                    <AlertCircle className="w-4 h-4 text-rose-500 opacity-60" />
                                ) : (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-500 opacity-40" />
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </TooltipProvider>
    );
}

function formatTime(ms) {
    if (!ms) return '--.---';
    const m = Math.floor(ms / 60000);
    const s = ((ms % 60000) / 1000).toFixed(3);
    return `${m}:${s.padStart(6, '0')}`;
}

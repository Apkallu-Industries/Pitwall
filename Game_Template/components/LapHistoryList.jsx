import React, { useMemo } from 'react';
import { Crown, AlertCircle, CheckCircle2, Clock } from 'lucide-react';

/**
 * LapHistoryList - The "Battle Log" of sectors and laps.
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
            <div className="flex flex-col items-center justify-center p-12 bg-white/5 border border-dashed border-white/10 rounded-3xl h-full">
                <Clock className="w-8 h-8 text-white/20 mb-3 animate-pulse" />
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Waiting for first lap...</p>
            </div>
        );
    }

    return (
        <div className="space-y-3 overflow-y-auto max-h-[600px] pr-2 scrollbar-thin scrollbar-thumb-white/10">
            {laps.map((lap, index) => {
                const isFastest = bestLap && lap.lapNumber === bestLap.lapNumber;
                const delta = bestLap ? (lap.lapTime - bestLap.lapTime) / 1000 : 0;

                return (
                    <div
                        key={lap.lapNumber}
                        className={`group relative grid grid-cols-12 gap-4 items-center p-4 rounded-2xl border transition-all duration-500
              ${isFastest
                                ? 'bg-purple-500/10 border-purple-500/30'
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
                        <div className="col-span-3 flex flex-col">
                            <span className="text-lg font-mono font-black tracking-tighter text-white">
                                {formatTime(lap.lapTime)}
                            </span>
                            {index > 0 && (
                                <span className={`text-[10px] font-bold ${delta > 0 ? 'text-rose-500' : delta < 0 ? 'text-emerald-500' : 'text-white/40'}`}>
                                    {delta > 0 ? '+' : ''}{delta.toFixed(3)}s
                                </span>
                            )}
                        </div>

                        {/* Sector Ribbon */}
                        <div className="col-span-6 flex gap-1 items-center h-8">
                            {lap.sectors && lap.sectors.map((time, sIndex) => {
                                const isPurple = time && time <= sessionBestSectors[sIndex];
                                const isDirty = lap.incidents > 0; // Simplified logic: if many incidents, mark red? Or sim specifically marks sector invalid.

                                let bgColor = 'bg-white/10';
                                if (isPurple) bgColor = 'bg-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.4)]';
                                else if (isDirty) bgColor = 'bg-rose-500/80';
                                else if (time) bgColor = 'bg-emerald-500/80';

                                return (
                                    <div
                                        key={sIndex}
                                        className={`flex-1 h-full rounded-sm ${bgColor} relative group/sector transition-all hover:scale-y-110`}
                                        title={`S${sIndex + 1}: ${formatTime(time)}`}
                                    >
                                        {/* Tooltip on hover */}
                                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-black border border-white/20 rounded text-[9px] font-bold opacity-0 group-hover/sector:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                                            S{sIndex + 1}: {formatTime(time)}
                                        </div>
                                    </div>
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
    );
}

function formatTime(ms) {
    if (!ms) return '--.---';
    const m = Math.floor(ms / 60000);
    const s = ((ms % 60000) / 1000).toFixed(3);
    return `${m}:${s.padStart(6, '0')}`;
}

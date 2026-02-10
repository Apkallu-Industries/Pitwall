import React, { useMemo, useState } from 'react';
import { Crown, AlertCircle, CheckCircle2, Clock, MessageSquare, Zap, TrendingUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@core/components/ui/tooltip";

const LAPS_PER_PAGE = 10;

/**
 * LapHistoryList - The "Battle Log" of sectors and laps.
 * COMPACT MODE: Dense layout, pagination, fits 10+ laps per page
 */
export function LapHistoryList({ laps = [], bestLap, onLapSelect, selectedLapNumber }) {
    const safeLaps = Array.isArray(laps) ? laps.filter(Boolean) : [];
    const [currentPage, setCurrentPage] = useState(0);

    // Calculate session best sectors for purple marking
    const sessionBestSectors = useMemo(() => {
        const bests = [];
        safeLaps.forEach(lap => {
            if (!Array.isArray(lap.sectors)) return;
            lap.sectors.forEach((time, i) => {
                if (!time) return;
                if (!bests[i] || time < bests[i]) {
                    bests[i] = time;
                }
            });
        });
        return bests;
    }, [safeLaps]);

    // Calculate theoretical best lap (sum of all best sectors)
    const theoreticalBest = useMemo(() => {
        if (sessionBestSectors.length === 0) return null;
        const validSectors = sessionBestSectors.filter(t => t && t > 0);
        if (validSectors.length === 0) return null;
        const total = validSectors.reduce((sum, t) => sum + t, 0);
        return {
            time: total,
            sectors: sessionBestSectors,
            sectorCount: validSectors.length
        };
    }, [sessionBestSectors]);

    // Calculate time left on table
    const timeOnTable = useMemo(() => {
        if (!theoreticalBest || !bestLap?.lapTime) return null;
        const diff = bestLap.lapTime - theoreticalBest.time;
        return diff > 0 ? diff : 0;
    }, [theoreticalBest, bestLap]);

    // Pagination
    const totalPages = Math.ceil(safeLaps.length / LAPS_PER_PAGE);
    const paginatedLaps = safeLaps.slice(currentPage * LAPS_PER_PAGE, (currentPage + 1) * LAPS_PER_PAGE);

    if (safeLaps.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-8 bg-white/5 border border-dashed border-white/10 rounded-xl h-[200px]">
                <Clock className="w-6 h-6 text-white/20 mb-2 animate-pulse" />
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-white/40">Awaiting First Sector...</p>
            </div>
        );
    }

    return (
        <TooltipProvider delayDuration={0}>
            <div className="space-y-1">
                
                {/* 🎯 Compact Theoretical Best Banner */}
                {theoreticalBest && theoreticalBest.sectorCount >= 2 && (
                    <div className="flex items-center gap-3 px-3 py-2 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/5 mb-2">
                        <Zap className="w-3 h-3 text-amber-400 flex-shrink-0" />
                        <span className="text-[9px] font-black uppercase text-amber-400 font-ui">Predicted</span>
                        <span className="text-sm font-racing font-black text-amber-300">{formatTime(theoreticalBest.time)}</span>
                        <div className="flex gap-0.5 flex-1">
                            {theoreticalBest.sectors.map((time, sIndex) => (
                                <div key={sIndex} className="flex-1 h-5 rounded border border-amber-500/40 bg-amber-500/10 flex items-center justify-center">
                                    <span className="text-[8px] font-racing text-amber-300">{time ? formatSectorTime(time) : '--'}</span>
                                </div>
                            ))}
                        </div>
                        {timeOnTable > 0 && (
                            <span className="text-[9px] font-bold text-emerald-400 flex items-center gap-1 flex-shrink-0 font-racing">
                                <TrendingUp className="w-3 h-3" />
                                {(timeOnTable / 1000).toFixed(2)}s
                            </span>
                        )}
                    </div>
                )}

                {/* Compact Lap Rows */}
                {paginatedLaps.map((lap, index) => {
                    const lapTimeMs = typeof lap.lapTime === 'number' ? lap.lapTime : 0;
                    const bestLapTimeMs = typeof bestLap?.lapTime === 'number' ? bestLap.lapTime : 0;
                    const isFastest = bestLap && lap.lapNumber === bestLap.lapNumber;
                    const delta = bestLapTimeMs > 0 ? (lapTimeMs - bestLapTimeMs) / 1000 : 0;
                    const uniqueKey = `${lap.lapNumber}-${lap.lapTime || 0}-${index}`;
                    const isSelected = selectedLapNumber === lap.lapNumber;

                    const handleLapSelect = () => {
                        if (onLapSelect) onLapSelect(lap);
                    };

                    return (
                        <div
                            key={uniqueKey}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all
                                ${isSelected
                                    ? 'bg-blue-500/10 border-blue-500/60 shadow-[0_0_10px_-4px_rgba(59,130,246,0.8)]'
                                    : isFastest
                                        ? 'bg-purple-500/10 border-purple-500/40'
                                        : 'bg-white/[0.02] border-white/5 hover:border-white/10 hover:bg-white/[0.04]'
                                }
                            `}
                            role={onLapSelect ? 'button' : undefined}
                            tabIndex={onLapSelect ? 0 : undefined}
                            onClick={handleLapSelect}
                            onKeyDown={(evt) => {
                                if (!onLapSelect) return;
                                if (evt.key === 'Enter' || evt.key === ' ') {
                                    evt.preventDefault();
                                    handleLapSelect();
                                }
                            }}
                        >
                            {/* Lap Number */}
                            <div className="flex items-center gap-1 w-12 flex-shrink-0">
                                <span className={`text-xs font-black font-ui ${isFastest ? 'text-purple-400' : 'text-white/30'}`}>
                                    L{lap.lapNumber}
                                </span>
                                {isFastest && <Crown className="w-3 h-3 text-purple-400" />}
                            </div>

                            {/* Lap Time */}
                            <span className={`text-sm font-racing font-bold w-20 flex-shrink-0 ${isFastest ? 'text-purple-200' : 'text-white'}`}>
                                {formatTime(lapTimeMs)}
                            </span>

                            {/* Delta */}
                            <span className={`text-[10px] font-racing font-bold w-16 flex-shrink-0 ${delta > 0 ? 'text-rose-400' : delta < 0 ? 'text-emerald-400' : 'text-white/20'}`}>
                                {lapTimeMs > 0 ? (delta > 0 ? '+' : '') + delta.toFixed(3) + 's' : ''}
                            </span>

                            {/* Compact Sector Boxes */}
                            <div className="flex gap-0.5 flex-1">
                                {Array.isArray(lap.sectors) && lap.sectors.map((time, sIndex) => {
                                    const isPurple = time && time <= sessionBestSectors[sIndex] && time > 0;
                                    const isDirty = lap.incidents > 0;

                                    let boxClass = "border-white/10 bg-transparent";
                                    let textClass = "text-white/20";

                                    if (isPurple) {
                                        boxClass = "border-purple-500 bg-purple-500/20";
                                        textClass = "text-purple-300";
                                    } else if (isDirty) {
                                        boxClass = "border-rose-500 bg-rose-500/10";
                                        textClass = "text-rose-400";
                                    } else if (time) {
                                        boxClass = "border-emerald-500 bg-emerald-500/10";
                                        textClass = "text-emerald-400";
                                    }

                                    return (
                                        <Tooltip key={sIndex}>
                                            <TooltipTrigger asChild>
                                                <div className={`flex-1 h-5 rounded border ${boxClass} flex items-center justify-center cursor-crosshair`}>
                                                    <span className={`text-[9px] font-racing ${textClass}`}>
                                                        {time ? formatSectorTime(time) : '--'}
                                                    </span>
                                                </div>
                                            </TooltipTrigger>
                                            <TooltipContent className="bg-black/90 border-white/10 text-[10px] font-racing">
                                                S{sIndex + 1}: {formatTime(time)}
                                            </TooltipContent>
                                        </Tooltip>
                                    );
                                })}
                            </div>

                            {/* Status */}
                            <div className="w-5 flex-shrink-0 flex justify-center">
                                {lap.incidents > 0 ? (
                                    <AlertCircle className="w-3 h-3 text-rose-500/60" />
                                ) : (
                                    <CheckCircle2 className="w-3 h-3 text-emerald-500/40" />
                                )}
                            </div>
                        </div>
                    );
                })}

                {/* Pagination Controls */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-2 pt-2 mt-2 border-t border-white/5">
                        <button
                            onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
                            disabled={currentPage === 0}
                            className="p-1 rounded hover:bg-white/5 disabled:opacity-20 disabled:cursor-not-allowed"
                        >
                            <ChevronLeft className="w-4 h-4 text-white/40" />
                        </button>
                        <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">
                            Page {currentPage + 1} of {totalPages}
                        </span>
                        <button
                            onClick={() => setCurrentPage(p => Math.min(totalPages - 1, p + 1))}
                            disabled={currentPage >= totalPages - 1}
                            className="p-1 rounded hover:bg-white/5 disabled:opacity-20 disabled:cursor-not-allowed"
                        >
                            <ChevronRight className="w-4 h-4 text-white/40" />
                        </button>
                    </div>
                )}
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

// Compact format for sector boxes - just shows seconds
function formatSectorTime(ms) {
    if (!ms) return '--';
    const totalSeconds = ms / 1000;
    return totalSeconds.toFixed(1);
}

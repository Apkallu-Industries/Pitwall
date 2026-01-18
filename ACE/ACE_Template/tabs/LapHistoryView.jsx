/**
 * LapHistoryView - Session lap history display
 * 
 * Shows completed laps with times, deltas, and driving scores.
 */

import React from 'react';
import { useTelemetrySession } from '@shared/hooks/useTelemetrySession';
import { Clock, Target, TrendingUp, TrendingDown, Flag } from 'lucide-react';

export function LapHistoryView({ gameId = 'acc' }) {
    const { session, state } = useTelemetrySession(gameId);

    // Format lap time from ms to MM:SS.mmm
    const formatTime = (ms) => {
        if (!ms || ms <= 0) return '--:--.---';
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const millis = Math.floor(ms % 1000);
        return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
    };

    // Mock lap history for now - will be populated from SessionEngine
    const lapHistory = session?.lapHistory || [];
    const bestLapTime = session?.bestLapTime || 0;

    if (!state.isConnected) {
        return (
            <div className="flex flex-col items-center justify-center h-96 text-white/40">
                <Clock className="w-12 h-12 mb-4 animate-pulse" />
                <p className="text-sm uppercase tracking-widest">Awaiting Session Data...</p>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6 p-4 max-w-4xl mx-auto">

            {/* Session Summary */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-1">Session</h3>
                        <p className="text-lg text-white font-medium">{session?.trackName || 'Unknown Track'}</p>
                        <p className="text-sm text-white/60">{session?.carName || 'Unknown Car'}</p>
                    </div>
                    <div className="text-right">
                        <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-1">Best Lap</h3>
                        <p className="text-2xl font-mono font-bold text-purple-400">
                            {formatTime(bestLapTime)}
                        </p>
                    </div>
                </div>
            </div>

            {/* Lap Table */}
            <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                <div className="grid grid-cols-5 gap-2 p-4 bg-white/5 text-xs text-white/50 uppercase tracking-widest font-bold">
                    <span>Lap</span>
                    <span>Time</span>
                    <span>Delta</span>
                    <span>Valid</span>
                    <span>Score</span>
                </div>

                {lapHistory.length === 0 ? (
                    <div className="p-8 text-center text-white/40">
                        <Flag className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p className="text-sm">Complete a lap to see history</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/5">
                        {lapHistory.map((lap, i) => {
                            const delta = lap.lapTime - bestLapTime;
                            const isBest = lap.lapTime === bestLapTime;

                            return (
                                <div key={i} className={`grid grid-cols-5 gap-2 p-4 ${isBest ? 'bg-purple-500/10' : ''}`}>
                                    <span className="text-white font-mono">{lap.lapNumber}</span>
                                    <span className={`font-mono font-bold ${isBest ? 'text-purple-400' : 'text-white'}`}>
                                        {formatTime(lap.lapTime)}
                                    </span>
                                    <span className={`font-mono text-sm ${delta > 0 ? 'text-rose-400' : 'text-green-400'}`}>
                                        {delta === 0 ? '--' : `${delta > 0 ? '+' : ''}${(delta / 1000).toFixed(3)}s`}
                                    </span>
                                    <span className={lap.valid ? 'text-green-400' : 'text-rose-400'}>
                                        {lap.valid ? '✓' : '✗'}
                                    </span>
                                    <span className="text-amber-400 font-mono">
                                        {lap.drivingScore?.overall || '--'}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

        </div>
    );
}

export default LapHistoryView;

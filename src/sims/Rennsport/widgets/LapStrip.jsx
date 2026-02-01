/**
 * LapStrip - Current lap delta and last lap summary
 * 
 * Shows current lap progress, last lap time, and driving score.
 */

import React from 'react';
import { Badge } from '../components/ui/badge';
import { Clock, Target, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import RigContextStrip from '../components/RigContextStrip';

export function LapStrip({ frame, session, state }) {
  if (!state || !state.isConnected) return null;

  const safeFrame = frame || {};
  const position = safeFrame.position || {};
  const { lastLapTime, bestLapTime, lastLapComplete } = session || {};
  const lapDistPct = position.lapDistPct || 0;

  // Format lap time
  const formatLapTime = (ms) => {
    if (!ms || ms <= 0) return '--:--.---';
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = Math.floor(ms % 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
  };

  // Get delta to best
  const getDeltaToBest = () => {
    if (!lastLapTime || !bestLapTime) return null;
    const delta = lastLapTime - bestLapTime;
    if (delta === 0) return null;
    return delta;
  };

  const delta = getDeltaToBest();

  // Score color
  const getScoreColor = (score) => {
    if (!score) return 'text-zinc-400';
    if (score >= 90) return 'text-green-400';
    if (score >= 75) return 'text-amber-400';
    return 'text-rose-400';
  };

  return (
    <div className="flex flex-col gap-1 w-full max-w-4xl">
      <div className="flex items-center justify-between px-4 py-2 bg-zinc-900/40 border border-white/5 backdrop-blur-md rounded-lg shadow-xl overflow-hidden relative">
        {/* Accent Line */}
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-game-color"></div>

        {/* Current Lap + Progress */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400 opacity-70" />
            <span className="text-sm font-black text-white uppercase tracking-tighter">Lap {position.lap || '-'}</span>
          </div>

          {/* Lap Progress Bar */}
          <div className="w-32 h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div
              className="h-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.5)] transition-all duration-100"
              style={{ width: `${(lapDistPct || 0) * 100}%` }}
            />
          </div>
          <span className="text-[10px] font-mono text-zinc-500 w-10 tabular-nums">
            {((lapDistPct || 0) * 100).toFixed(0)}%
          </span>
        </div>

        {/* Last Lap Time + Delta */}
        {lastLapTime > 0 && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-white/30 uppercase font-bold tracking-tighter">Last Lap</span>
              <span className="text-xl font-black font-mono text-white tracking-tight w-[110px] text-right tabular-nums">
                {formatLapTime(lastLapTime)}
              </span>
            </div>

            {delta !== null && (
              <Badge className={`${delta > 0 ? 'bg-rose-500/10 text-rose-400' : 'bg-green-500/10 text-green-400'} border-none shadow-none text-[10px] font-black italic`}>
                {delta > 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                {delta > 0 ? '+' : ''}{(delta / 1000).toFixed(3)}s
              </Badge>
            )}
          </div>
        )}

        {/* Best Lap */}
        {bestLapTime > 0 && (
          <div className="flex items-center gap-3">
            <div className="h-6 w-[1px] bg-white/5"></div>
            <div className="flex flex-col items-start leading-none gap-0.5">
              <div className="flex items-center gap-1.5">
                <Target className="w-3 h-3 text-purple-400" />
                <span className="text-[9px] text-white/30 uppercase font-black tracking-widest">Personal Best</span>
              </div>
              <span className="text-sm font-black font-mono text-purple-400 tracking-tight">
                {formatLapTime(bestLapTime)}
              </span>
            </div>
          </div>
        )}

        {/* Driving Score */}
        {lastLapComplete?.drivingScore && (
          <div className="flex items-center gap-3 border-l border-white/5 pl-4">
            <div className="flex flex-col items-end leading-none">
              <span className="text-[9px] text-white/30 uppercase font-black tracking-widest">Driver Score</span>
              <span className={`text-2xl font-black italic tracking-tighter ${getScoreColor(lastLapComplete.drivingScore.overall)}`}>
                {lastLapComplete.drivingScore.overall}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default LapStrip;

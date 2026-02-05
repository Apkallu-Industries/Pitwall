/**
 * DeltaCanopyPanel — "Where did I gain or lose time?"
 * 
 * The primary driver eye-line panel.
 * Best Lap vs Last Lap vs Target Model.
 * Sector + Mini-Sector delta bars.
 * One verdict line.
 * 
 * No gauges. No noise. Just truth.
 */

import React, { useMemo } from 'react';
import iconDelta from '../../../../../assets/ui/canopy/icon_delta.svg';

function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3);
  return `${mins}:${secs.padStart(6, '0')}`;
}

function formatDelta(delta) {
  if (delta === null || delta === undefined) return '--';
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : '';
  return `${sign}${Math.abs(delta).toFixed(3)}`;
}

function getDeltaColor(delta) {
  if (delta === null || delta === undefined) return 'text-white/40';
  if (delta < -0.1) return 'text-emerald-400';
  if (delta < 0) return 'text-emerald-400/70';
  if (delta > 0.3) return 'text-rose-400';
  if (delta > 0) return 'text-rose-400/70';
  return 'text-white/50';
}

function getDeltaBarColor(delta) {
  if (delta < 0) return 'bg-emerald-500';
  if (delta > 0) return 'bg-rose-500';
  return 'bg-white/20';
}

export function DeltaCanopyPanel({ lastLap, bestLap, sectorDeltas, lapDelta }) {

  // Determine the worst sector for the verdict line
  const verdict = useMemo(() => {
    if (!sectorDeltas.length) return null;
    const worst = sectorDeltas.reduce((a, b) => (b.delta > a.delta ? b : a), sectorDeltas[0]);
    if (worst.delta <= 0) {
      // All sectors were improvements or equal
      const best = sectorDeltas.reduce((a, b) => (b.delta < a.delta ? b : a), sectorDeltas[0]);
      if (best.delta < -0.05) return { text: `${Math.abs(best.delta).toFixed(3)}s gained in Sector ${best.sector}`, positive: true };
      return { text: 'Clean lap — minimal delta across all sectors', positive: true };
    }
    return { text: `${worst.delta.toFixed(3)}s lost in Sector ${worst.sector}`, positive: false };
  }, [sectorDeltas]);

  // Max delta for bar scaling
  const maxAbsDelta = useMemo(() => {
    if (!sectorDeltas.length) return 1;
    return Math.max(0.5, ...sectorDeltas.map(s => Math.abs(s.delta)));
  }, [sectorDeltas]);

  return (
    <div className="relative bg-white/[0.03] border border-white/[0.08] rounded-2xl p-5 overflow-hidden group hover:border-cyan-500/20 transition-all duration-500">
      {/* Panel glow accent */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/40 to-transparent" />
      <div className="absolute -top-20 -left-20 w-40 h-40 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Panel Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <img src={iconDelta} alt="" className="w-7 h-7 opacity-80 drop-shadow-[0_0_8px_rgba(6,182,212,0.3)]" />
          <div>
            <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-cyan-500/80">Delta Canopy</h3>
            <p className="text-[8px] font-mono text-white/25 uppercase tracking-widest mt-0.5">Where did I gain or lose time?</p>
          </div>
        </div>
        {lapDelta !== null && (
          <div className={`px-3 py-1.5 rounded-lg border ${lapDelta <= 0 ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-rose-500/10 border-rose-500/20'}`}>
            <span className={`text-lg font-black font-mono ${getDeltaColor(lapDelta)}`}>
              {formatDelta(lapDelta)}
            </span>
          </div>
        )}
      </div>

      {/* Lap Comparison */}
      <div className="grid grid-cols-2 gap-4 mb-5">
        {/* Last Lap */}
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/30">Last Lap</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-black font-mono text-white/90 tabular-nums">
              {formatTime(lastLap?.lapTime)}
            </span>
            <span className="text-[9px] font-mono text-white/20">L{lastLap?.lapNumber || '--'}</span>
          </div>
        </div>
        {/* Best Lap */}
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3">
          <span className="text-[8px] font-black uppercase tracking-[0.3em] text-emerald-500/50">Personal Best</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-black font-mono text-emerald-400/90 tabular-nums">
              {formatTime(bestLap?.lapTime || bestLap?.time)}
            </span>
          </div>
        </div>
      </div>

      {/* Sector Delta Bars */}
      <div className="space-y-2.5">
        <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/25">Sector Breakdown</span>
        {sectorDeltas.length > 0 ? (
          sectorDeltas.map((s) => (
            <div key={s.sector} className="flex items-center gap-3">
              {/* Sector label */}
              <span className="text-[9px] font-black font-mono text-white/40 w-6 text-right">S{s.sector}</span>
              {/* Sector time */}
              <span className="text-[10px] font-mono text-white/50 w-16 tabular-nums">{s.time ? s.time.toFixed(3) : '--'}</span>
              {/* Delta bar (bidirectional from center) */}
              <div className="flex-1 h-4 bg-white/[0.03] rounded-full overflow-hidden relative">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-px h-full bg-white/10" />
                </div>
                {s.delta !== 0 && (
                  <div
                    className={`absolute top-0 h-full ${getDeltaBarColor(s.delta)} rounded-full transition-all duration-700`}
                    style={{
                      width: `${Math.min(50, (Math.abs(s.delta) / maxAbsDelta) * 50)}%`,
                      [s.delta > 0 ? 'left' : 'right']: '50%',
                      opacity: 0.7
                    }}
                  />
                )}
              </div>
              {/* Delta value */}
              <span className={`text-[10px] font-black font-mono w-16 text-right tabular-nums ${getDeltaColor(s.delta)}`}>
                {formatDelta(s.delta)}
              </span>
            </div>
          ))
        ) : (
          <div className="flex items-center justify-center py-4">
            <span className="text-[10px] font-mono text-white/20 uppercase tracking-widest">Awaiting sector data</span>
          </div>
        )}
      </div>

      {/* Verdict Line */}
      {verdict && (
        <div className={`mt-4 px-4 py-2.5 rounded-xl border ${verdict.positive ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-rose-500/5 border-rose-500/15'}`}>
          <span className={`text-[10px] font-black font-mono uppercase tracking-wider ${verdict.positive ? 'text-emerald-400/80' : 'text-rose-400/80'}`}>
            {verdict.text}
          </span>
        </div>
      )}
    </div>
  );
}

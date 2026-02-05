/**
 * ConditionsPanel — "Is it me, the car, or the track?"
 * 
 * Context. Drivers need to know if the world changed.
 * Track temp trend, wind, grip evolution, benchmark pace.
 * 
 * Driver question: "Did the track evolve or did I just mess up?"
 */

import React, { useMemo } from 'react';
import iconConditions from '../../../../../assets/ui/canopy/icon_conditions.svg';

function TempIndicator({ label, value, unit = '°C', color = 'text-white/60' }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[7px] font-black uppercase tracking-[0.2em] text-white/20">{label}</span>
      <span className={`text-sm font-black font-mono tabular-nums ${color}`}>
        {value !== null && value !== undefined ? `${typeof value === 'number' ? value.toFixed(1) : value}` : '--'}
      </span>
      <span className="text-[7px] font-mono text-white/15">{unit}</span>
    </div>
  );
}

export function ConditionsPanel({ session, frame }) {

  // Extract weather data from session context
  const weather = useMemo(() => {
    const w = session?.weather || frame?.weather || {};
    return {
      airTemp: w.airTemp ?? w.air_temp ?? null,
      trackTemp: w.trackTemp ?? w.track_temp ?? null,
      windSpeed: w.windSpeed ?? w.wind_speed ?? null,
      windDir: w.windDir ?? w.wind_direction ?? null,
      humidity: w.humidity ?? null,
      skies: w.skies ?? w.condition ?? null,
    };
  }, [session, frame]);

  // Grip context
  const grip = useMemo(() => {
    return session?.grip || frame?.grip || null;
  }, [session, frame]);

  // Pace context (consistency/improvement trend)
  const lapTrend = useMemo(() => {
    const laps = session?.laps || [];
    if (laps.length < 2) return null;
    const recent = laps.slice(0, 5).filter(l => l.lapTime > 0);
    if (recent.length < 2) return null;
    const first = recent[recent.length - 1].lapTime;
    const last = recent[0].lapTime;
    const trend = last - first;
    return {
      delta: trend,
      improving: trend < -0.1,
      degrading: trend > 0.3,
      stable: Math.abs(trend) <= 0.3,
      lapCount: recent.length,
    };
  }, [session]);

  return (
    <div className="relative bg-white/[0.03] border border-white/[0.08] rounded-2xl p-5 overflow-hidden group hover:border-purple-500/20 transition-all duration-500">
      {/* Panel glow accent */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />
      <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Panel Header */}
      <div className="flex items-center gap-3 mb-5">
        <img src={iconConditions} alt="" className="w-7 h-7 opacity-80 drop-shadow-[0_0_8px_rgba(139,92,246,0.3)]" />
        <div>
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-purple-400/80">Conditions &amp; Context</h3>
          <p className="text-[8px] font-mono text-white/25 uppercase tracking-widest mt-0.5">Is it me, the car, or the track?</p>
        </div>
      </div>

      {/* Weather Strip */}
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 mb-3">
        <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/25 block mb-2">Environment</span>
        <div className="flex items-center justify-around">
          <TempIndicator label="Air" value={weather.airTemp} color="text-blue-400/80" />
          <div className="w-px h-8 bg-white/[0.06]" />
          <TempIndicator label="Track" value={weather.trackTemp} color="text-amber-400/80" />
          <div className="w-px h-8 bg-white/[0.06]" />
          <TempIndicator label="Wind" value={weather.windSpeed} unit="km/h" color="text-purple-400/80" />
          <div className="w-px h-8 bg-white/[0.06]" />
          <div className="flex flex-col items-center gap-1">
            <span className="text-[7px] font-black uppercase tracking-[0.2em] text-white/20">Skies</span>
            <span className="text-[10px] font-black uppercase tracking-wider text-white/50">
              {weather.skies || 'Clear'}
            </span>
          </div>
        </div>
      </div>

      {/* Grip Evolution */}
      {grip && (
        <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 mb-3">
          <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/25 block mb-2">Grip Level</span>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 bg-white/[0.05] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-purple-500 to-blue-500 rounded-full transition-all duration-1000"
                style={{ width: `${Math.min(100, (grip.level || grip.global || 0.8) * 100)}%`, opacity: 0.7 }}
              />
            </div>
            <span className="text-[10px] font-black font-mono text-purple-400/70 tabular-nums">
              {((grip.level || grip.global || 0.8) * 100).toFixed(0)}%
            </span>
          </div>
        </div>
      )}

      {/* Pace Trend */}
      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3">
        <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/25 block mb-2">Pace Trend</span>
        {lapTrend ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center
                ${lapTrend.improving ? 'bg-emerald-500/15' : lapTrend.degrading ? 'bg-rose-500/15' : 'bg-white/5'}`}>
                <svg className={`w-3.5 h-3.5 ${lapTrend.improving ? 'text-emerald-400 rotate-180' : lapTrend.degrading ? 'text-rose-400' : 'text-white/30'}`}
                  viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <polyline points="18 15 12 9 6 15" />
                </svg>
              </div>
              <span className={`text-xs font-black uppercase tracking-wider
                ${lapTrend.improving ? 'text-emerald-400/80' : lapTrend.degrading ? 'text-rose-400/80' : 'text-white/40'}`}>
                {lapTrend.improving ? 'Improving' : lapTrend.degrading ? 'Degrading' : 'Stable'}
              </span>
            </div>
            <span className={`text-[10px] font-black font-mono tabular-nums
              ${lapTrend.delta < 0 ? 'text-emerald-400/70' : lapTrend.delta > 0 ? 'text-rose-400/70' : 'text-white/30'}`}>
              {lapTrend.delta > 0 ? '+' : ''}{lapTrend.delta.toFixed(3)}s / {lapTrend.lapCount} laps
            </span>
          </div>
        ) : (
          <span className="text-[10px] font-mono text-white/20 uppercase tracking-widest">Need 2+ laps for trend</span>
        )}
      </div>
    </div>
  );
}

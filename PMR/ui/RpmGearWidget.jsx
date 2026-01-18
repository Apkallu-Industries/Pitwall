import React from 'react';
import WidgetBase from './WidgetBase';

/**
 * RpmGearWidget – High-performance digital display of current RPM and gear.
 */
export default function RpmGearWidget({ data }) {
  const sample = data?.sample || {};
  const rpm = sample.rpm || 0;
  const gear = sample.gear !== undefined ? sample.gear : 'N';
  const maxRpm = sample.carSpecs?.maxRpm || 9000;
  const rpmPercent = Math.min(100, (rpm / maxRpm) * 100);
  
  // Gear mapping
  const gearDisplay = gear === 0 ? 'N' : gear === -1 ? 'R' : gear;
  
  // LED Bar styling (like a shift light)
  let ledColor = 'bg-emerald-500';
  if (rpmPercent > 70) ledColor = 'bg-amber-500';
  if (rpmPercent > 90) ledColor = 'bg-rose-500 animate-pulse';

  return (
    <WidgetBase title="Engine Monitor">
      <div className="flex items-center justify-between gap-6 py-2">
        {/* Gear Box */}
        <div className="flex flex-col items-center">
          <span className="text-[10px] text-zinc-400 uppercase font-black tracking-widest mb-1">Gear</span>
          <div className="w-20 h-20 bg-zinc-950 border-2 border-zinc-800 rounded-2xl flex items-center justify-center shadow-inner">
            <span className="text-5xl font-black text-white italic">{gearDisplay}</span>
          </div>
        </div>

        {/* RPM Stats */}
        <div className="flex-1 flex flex-col justify-center">
          <div className="flex justify-between items-end mb-2">
            <div className="flex flex-col">
              <span className="text-[10px] text-zinc-400 uppercase font-black tracking-widest">Engine RPM</span>
              <span className="text-3xl font-black text-white tabular-nums">{Math.round(rpm).toLocaleString()}</span>
            </div>
            <span className="text-xs font-bold text-zinc-500">MAX: {maxRpm}</span>
          </div>

          {/* Sequential shift lights bar */}
          <div className="h-6 bg-zinc-950/50 rounded-md p-1 border border-zinc-900 flex gap-0.5 overflow-hidden">
            {[...Array(20)].map((_, i) => {
              const weight = (i + 1) * 5;
              const isActive = rpmPercent >= weight;
              let colorClasses = 'bg-zinc-800';
              if (isActive) {
                if (weight < 60) colorClasses = 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]';
                else if (weight < 85) colorClasses = 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.3)]';
                else colorClasses = 'bg-rose-600 shadow-[0_0_12px_rgba(225,29,72,0.5)] animate-pulse';
              }
              return (
                <div key={i} className={`flex-1 h-full rounded-sm transition-all duration-100 ${colorClasses}`} />
              );
            })}
          </div>
        </div>
      </div>
    </WidgetBase>
  );
}

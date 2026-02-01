import React from 'react';
import WidgetBase from './WidgetBase';

/**
 * RpmGearWidget – High-performance digital display for iRacing.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 */
export default function RpmGearWidget({ frame }) {
  // Sacred Stream: Flat access only
  const rpm = frame?.rpm || 0;
  const gear = frame?.gear !== undefined ? frame.gear : 0;
  const maxRpm = 9000; // Default max RPM
  const rpmPercent = Math.min(100, (rpm / maxRpm) * 100);

  const gearDisplay = gear === 0 ? 'N' : gear === -1 ? 'R' : gear;

  return (
    <WidgetBase title="Engine Monitor">
      <div className="flex items-center justify-between gap-6 py-2">
        <div className="flex flex-col items-center">
          <span className="text-[10px] text-zinc-400 uppercase font-black tracking-widest mb-1">Gear</span>
          <div className="w-20 h-20 bg-zinc-950 border-2 border-zinc-800 rounded-2xl flex items-center justify-center shadow-inner">
            <span className="text-5xl font-black text-white italic">{gearDisplay}</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-center">
          <div className="flex justify-between items-end mb-2">
            <div className="flex flex-col">
              <span className="text-[10px] text-zinc-400 uppercase font-black tracking-widest">Engine RPM</span>
              <span className="text-3xl font-black text-white tabular-nums">{Math.round(rpm).toLocaleString()}</span>
            </div>
            <span className="text-xs font-bold text-zinc-500">MAX: {maxRpm}</span>
          </div>

          <div className="h-6 bg-zinc-950/50 rounded-md p-1 border border-zinc-900 flex gap-0.5 overflow-hidden">
            {[...Array(20)].map((_, i) => {
              const weight = (i + 1) * 5;
              const isActive = rpmPercent >= weight;
              let colorClasses = 'bg-zinc-800';
              if (isActive) {
                if (weight < 60) colorClasses = 'bg-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.3)]';
                else if (weight < 85) colorClasses = 'bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.3)]';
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


import React from 'react';
import WidgetBase from './WidgetBase';

/**
 * WheelSlipRatio – Displays real-time wheel slip for each corner.
 * Props:
 *   data: telemetry sample object (expects `wheelSlip` object with fl, fr, rl, rr)
 */
export default function WheelSlipRatio({ data }) {
  const slip = data?.sample?.wheelSlip || { fl: 0, fr: 0, rl: 0, rr: 0 };
  
  const renderBar = (label, value) => {
    // Value is expected to be 0-1 (ratio) or 0-100 (percentage)
    // We'll normalize to percentage for display
    const percent = Math.min(100, Math.max(0, value * 100));
    const isHighSlip = percent > 15;

    return (
      <div className="space-y-1">
        <div className="flex justify-between text-[10px] uppercase font-bold text-zinc-400">
          <span>{label}</span>
          <span className={isHighSlip ? 'text-amber-500' : 'text-zinc-300'}>{percent.toFixed(1)}%</span>
        </div>
        <div className="h-2 bg-zinc-800 rounded-full overflow-hidden border border-zinc-700/50">
          <div 
            className={`h-full transition-all duration-200 ${isHighSlip ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]' : 'bg-cyan-500/80'}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <WidgetBase title="Wheel Slip Ratio">
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 py-2">
        {renderBar('Front Left', slip.fl)}
        {renderBar('Front Right', slip.fr)}
        {renderBar('Rear Left', slip.rl)}
        {renderBar('Rear Right', slip.rr)}
      </div>
    </WidgetBase>
  );
}

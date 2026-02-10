import React from 'react';
import WidgetBase from './WidgetBase';

/**
 * WheelSlipRatio – Displays real-time wheel slip for iRacing.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 * Note: Wheel slip data not yet in Sacred Stream - stubbed
 */
export default function WheelSlipRatio({ frame }) {
  // Sacred Stream: Flat access - wheel slip stubbed until available
  const slip = {
    fl: frame?.wheelSlipFL || 0,
    fr: frame?.wheelSlipFR || 0,
    rl: frame?.wheelSlipRL || 0,
    rr: frame?.wheelSlipRR || 0
  };

  const renderBar = (label, value) => {
    // iRacing wheelSpin is often angular velocity or raw delta, 
    // but we normalize to percentage for display.
    const percent = Math.min(100, Math.max(0, Math.abs(value) * 10)); // Scale for visibility
    const isHighSlip = percent > 20;

    return (
      <div className="space-y-1">
        <div className="flex justify-between text-[10px] uppercase font-bold text-zinc-400">
          <span>{label}</span>
          <span className={isHighSlip ? 'text-blue-400' : 'text-zinc-300'}>{percent.toFixed(1)}%</span>
        </div>
        <div className="h-2 bg-zinc-800 rounded-full overflow-hidden border border-zinc-700/50">
          <div
            className={`h-full transition-all duration-200 ${isHighSlip ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' : 'bg-blue-600/40'}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <WidgetBase title="Wheel Slip Ratio">
      <div className="grid grid-cols-2 gap-x-6 gap-y-4 py-2">
        {renderBar('FL', slip.fl)}
        {renderBar('FR', slip.fr)}
        {renderBar('RL', slip.rl)}
        {renderBar('RR', slip.rr)}
      </div>
    </WidgetBase>
  );
}

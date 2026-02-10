import React from 'react';
import WidgetBase from './WidgetBase';

/**
 * BrakeThrottleTrace – Visualizes pedal inputs for iRacing.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 */
export default function BrakeThrottleTrace({ frame }) {
  // Sacred Stream: Flat access - throttle/brake already 0-100
  const throttle = frame?.throttle || 0;
  const brake = frame?.brake || 0;

  return (
    <WidgetBase title="Pedal Inputs">
      <div className="space-y-4 py-2">
        {/* Throttle */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] uppercase font-bold text-zinc-500">
            <span>Throttle</span>
            <span className="text-emerald-500">{throttle.toFixed(0)}%</span>
          </div>
          <div className="h-4 bg-zinc-900 rounded border border-zinc-800 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-75"
              style={{ width: `${throttle}%` }}
            />
          </div>
        </div>

        {/* Brake */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] uppercase font-bold text-zinc-500">
            <span>Brake</span>
            <span className="text-rose-500">{brake.toFixed(0)}%</span>
          </div>
          <div className="h-4 bg-zinc-900 rounded border border-zinc-800 overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all duration-75"
              style={{ width: `${brake}%` }}
            />
          </div>
        </div>
      </div>
    </WidgetBase>
  );
}

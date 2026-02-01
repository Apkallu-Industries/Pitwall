/**
 * LiveGauges - Real-time gauge display for telemetry
 * 
 * Displays speed, RPM, gear, and pedal inputs from live telemetry.
 * Designed to be lightweight and update at 30Hz.
 */

import React from 'react';
import { Gauge as GaugeIcon, Activity } from 'lucide-react';

export function LiveGauges({ frame, state }) {
  if (!state || state.isLoading || !state.isConnected || !frame) {
    return (
      <div className="flex items-center gap-8 px-4 py-3 bg-zinc-900/30 border border-zinc-800/50 rounded-lg">
        <span className="text-sm text-zinc-500 italic">Waiting for telemetry heartbeat...</span>
      </div>
    );
  }

  const { speedKph = 0, rpm = 0, gear = 0 } = frame.carState || {};
  const throttle = frame.signals?.throttle?.pedal || 0;
  const brake = frame.signals?.brake?.pedal || 0;

  // Gear display
  const gearDisplay = gear === -1 ? 'R' : gear === 0 ? 'N' : gear;

  return (
    <div className="flex items-center gap-6 px-4 py-2 bg-zinc-900/30 border border-zinc-800/50 rounded-lg shadow-inner">
      {/* Speed */}
      <div className="flex items-center gap-2">
        <GaugeIcon className="w-4 h-4 text-amber-400" />
        <span className="text-xl font-bold text-amber-400 font-mono w-12 text-right tabular-nums">
          {Math.round(speedKph)}
        </span>
        <span className="text-xs text-zinc-500 uppercase font-bold tracking-tighter">km/h</span>
      </div>

      {/* Gear */}
      <div className="flex items-center gap-2">
        <span className="text-2xl font-black text-green-400 font-mono w-10 text-center bg-green-500/10 rounded-md">
          {gearDisplay}
        </span>
      </div>

      {/* RPM */}
      <div className="flex items-center gap-2">
        <Activity className="w-4 h-4 text-rose-400" />
        <div className="flex flex-col items-end">
          <span className="text-lg font-bold text-rose-400 font-mono leading-none w-16 text-right tabular-nums">
            {Math.round(rpm)}
          </span>
        </div>
      </div>

      {/* Throttle/Brake vertical bars */}
      <div className="flex gap-2 ml-2">
        <div className="w-2.5 h-10 bg-zinc-800 rounded-sm overflow-hidden flex flex-col-reverse border border-white/5">
          <div
            className="w-full bg-green-500 transition-all duration-75 shadow-[0_0_8px_rgba(34,197,94,0.4)]"
            style={{ height: `${throttle}%` }}
          />
        </div>
        <div className="w-2.5 h-10 bg-zinc-800 rounded-sm overflow-hidden flex flex-col-reverse border border-white/5">
          <div
            className="w-full bg-rose-500 transition-all duration-75 shadow-[0_0_8px_rgba(244,63,94,0.4)]"
            style={{ height: `${brake}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export default LiveGauges;

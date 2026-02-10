/**
 * LiveGauges - Real-time gauge display for telemetry
 * 
 * Displays speed, RPM, gear, and pedal inputs from live telemetry.
 * Designed to be lightweight and update at 30Hz.
 * 
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 */

import React from 'react';
import { Gauge as GaugeIcon, Activity } from 'lucide-react';

export function LiveGauges({ frame, state }) {
  if (!state || state.isLoading || !state.isConnected || !frame) {
    return (
      <div className="flex items-center gap-8 px-4 py-3 bg-white/5 border border-white/10 rounded-lg">
        <span className="text-sm text-white/60 italic">Waiting for telemetry heartbeat...</span>
      </div>
    );
  }

  // Sacred Stream: Flat access only
  const speed = frame.speed || 0;
  const rpm = frame.rpm || 0;
  const gear = frame.gear || 0;
  const throttle = frame.throttle || 0;
  const brake = frame.brake || 0;

  // Gear display
  const gearDisplay = gear === -1 ? 'R' : gear === 0 ? 'N' : gear;

  return (
    <div className="flex items-center gap-6 px-4 py-2 bg-white/5/30 border border-white/10/50 rounded-lg shadow-inner">
      {/* Speed */}
      <div className="flex items-center gap-2">
        <GaugeIcon className="w-4 h-4 text-amber-400" />
        <span className="text-xl font-bold text-amber-400 font-mono w-12 text-right">
          {Math.round(speed)}
        </span>
        <span className="text-xs text-white/60 uppercase font-bold tracking-tighter">km/h</span>
      </div>

      {/* Gear */}
      <div className="flex items-center gap-2">
        <span className="text-2xl font-black text-green-400 font-mono w-8 text-center bg-green-500/10 rounded-md">
          {gearDisplay}
        </span>
      </div>

      {/* RPM */}
      <div className="flex items-center gap-2">
        <Activity className="w-4 h-4 text-rose-400" />
        <div className="flex flex-col items-end">
          <span className="text-lg font-bold text-rose-400 font-mono leading-none">
            {Math.round(rpm)}
          </span>
        </div>
      </div>

      {/* Throttle/Brake vertical bars */}
      <div className="flex gap-2 ml-2">
        <div className="w-2.5 h-10 bg-white/10 rounded-sm overflow-hidden flex flex-col-reverse border border-white/5">
          <div
            className="w-full bg-green-500 transition-all duration-75 shadow-[0_0_8px_rgba(34,197,94,0.4)]"
            style={{ height: `${throttle}%` }}
          />
        </div>
        <div className="w-2.5 h-10 bg-white/10 rounded-sm overflow-hidden flex flex-col-reverse border border-white/5">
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


import React from 'react';

/**
 * TyrePanel - Displays tyre temperature, pressure, and wear
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 * Note: Tyre data not yet in Sacred Stream - stubbed
 */
export function TyrePanel({ frame, state }) {
  if (!state || state.isLoading || !state.isConnected || !frame) return null;

  // Sacred Stream: Stub tyre data until available
  const tyres = frame.tyres || {
    LF: { temp: 0, pressure: 0, wear: 1 },
    RF: { temp: 0, pressure: 0, wear: 1 },
    LR: { temp: 0, pressure: 0, wear: 1 },
    RR: { temp: 0, pressure: 0, wear: 1 }
  };

  const TyreCard = ({ name, data }) => (
    <div className="flex flex-col p-2 bg-white/5/50 border border-white/5 rounded-md min-w-[80px]">
      <span className="text-[10px] text-white/60 font-bold uppercase tracking-wider mb-1">{name}</span>
      <div className="flex justify-between items-baseline">
        <span className="text-sm font-mono text-white">{Math.round(data.temp)}°</span>
        <span className="text-[10px] font-mono text-white/70">{data.pressure.toFixed(1)}</span>
      </div>
      <div className="w-full h-1 bg-white/10 mt-2 rounded-full overflow-hidden">
        <div
          className="h-full bg-cyan-500 transition-all duration-500"
          style={{ width: `${(1 - data.wear) * 100}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className="flex gap-2 p-2 bg-white/5/30 border border-white/10/50 rounded-lg">
      <div className="grid grid-cols-2 gap-2">
        <TyreCard name="LF" data={tyres.LF} />
        <TyreCard name="RF" data={tyres.RF} />
        <TyreCard name="LR" data={tyres.LR} />
        <TyreCard name="RR" data={tyres.RR} />
      </div>
    </div>
  );
}

export default TyrePanel;

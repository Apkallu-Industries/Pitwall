import React from 'react';

export function TyrePanel({ frame, state }) {
  if (!state || state.isLoading || !state.isConnected || !frame?.tyres) return null;

  const { tyres } = frame;

  const TyreCard = ({ name, data }) => (
    <div className="flex flex-col w-full p-3 bg-white/5/50 border border-white/5 rounded-md">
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
    <div className="flex w-full p-4 bg-white/5/30 border border-white/10/50 rounded-lg">
      <div className="grid grid-cols-2 gap-4 w-full">
        <TyreCard name="LF" data={tyres.LF} />
        <TyreCard name="RF" data={tyres.RF} />
        <TyreCard name="LR" data={tyres.LR} />
        <TyreCard name="RR" data={tyres.RR} />
      </div>
    </div>
  );
}

export default TyrePanel;

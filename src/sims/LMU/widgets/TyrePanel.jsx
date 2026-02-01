import React from 'react';
export function TyrePanel({ frame, state }) {
  if (!state || state.isLoading || !state.isConnected || !frame || !frame.tyres) return null;

  const { tyres } = frame;

  const TyreCard = ({ name, data }) => (
    <div className="flex flex-col p-2 bg-zinc-900/50 border border-white/5 rounded-md min-w-[80px]">
      <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider mb-1">{name}</span>
      <div className="flex justify-between items-baseline">
        <span className="text-sm font-mono text-white">{Math.round(data.temp)}°</span>
        <span className="text-[10px] font-mono text-zinc-400">{data.pressure.toFixed(1)}</span>
      </div>
      <div className="w-full h-1 bg-zinc-800 mt-2 rounded-full overflow-hidden">
        <div
          className="h-full bg-cyan-500 transition-all duration-500"
          style={{ width: `${(1 - data.wear) * 100}%` }}
        />
      </div>
    </div>
  );

  return (
    <div className="flex gap-2 p-2 bg-zinc-900/30 border border-zinc-800/50 rounded-lg">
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

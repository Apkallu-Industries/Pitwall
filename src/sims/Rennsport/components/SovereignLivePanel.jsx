import React from 'react';
import { SimBanner } from '../widgets';
import { Activity } from 'lucide-react';

/**
 * SovereignLivePanel - The "Action" panel for live telemetry (Blueprint).
 * Supports a 'compact' mode for the Legend Engine layout.
 */
export function SovereignLivePanel({ gameId, frame, session, state, compact = false }) {
  if (!state.isConnected) {
    if (compact) return null;

    return (
      <div className="w-full px-6 pt-6 animate-in fade-in duration-1000">
        <div className="flex flex-col items-center justify-center p-12 bg-white/5 border-2 border-dashed border-white/10 rounded-3xl">
          <Activity className="w-12 h-12 text-white/20 mb-4 animate-pulse" />
          <h3 className="text-xl font-black text-white uppercase tracking-[0.3em]">Cathedral Silent</h3>
          <p className="text-white/40 max-w-sm text-center mt-2 text-xs font-bold uppercase tracking-widest leading-relaxed">
            Awaiting telemetry pulse from {gameId.toUpperCase()}.<br />
            Initialize simulator to bridge the Golden Path.
          </p>
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="w-full px-6 pt-4 animate-in slide-in-from-top-4 duration-700">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center justify-between overflow-hidden relative group backdrop-blur-md">
          <div className="absolute inset-0 bg-game-color/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>

          <div className="flex items-center gap-6 relative">
            <div className="flex items-center gap-3 border-r border-white/10 pr-6 mr-2">
              <div className="p-2 bg-black/40 rounded-lg border border-white/5">
                <Activity className={`w-4 h-4 ${state.isConnected ? 'text-game-color animate-pulse' : 'text-white/20'}`} />
              </div>
              <div>
                <h4 className="text-[9px] font-black text-white/40 uppercase tracking-widest leading-none mb-1">Neural Link</h4>
                <span className="text-[10px] font-black text-white uppercase italic tracking-wider leading-none">
                  {state.isConnected ? 'Sovereign Bridge ACTIVE' : 'Awaiting Link'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-8">
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Current Lap</span>
                <span className="text-sm font-mono font-black text-white tracking-tighter leading-none mt-1">
                  L{frame?.currentLap || '0'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Session Best</span>
                <span className="text-sm font-mono font-black text-game-color tracking-tighter leading-none mt-1 shadow-game-color/20">
                  {session.bestLap ? formatTime(session.bestLap.lapTime) : '--.---'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Live Delta</span>
                <span className={`text-sm font-mono font-black tracking-tighter leading-none mt-1 ${(frame?.delta || 0) > 0 ? 'text-rose-500' :
                    (frame?.delta || 0) < 0 ? 'text-emerald-500' : 'text-white/40'
                  }`}>
                  {(frame?.delta || 0) > 0 ? '+' : ''}{(frame?.delta || 0)?.toFixed(3) || '0.000'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6 relative">
            <div className="flex flex-col items-end">
              <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">Ingestion Priority</span>
              <div className="flex gap-1.5 mt-2">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className={`w-1 h-3 rounded-full ${state.isConnected ? 'bg-game-color/40 animate-pulse' : 'bg-white/10'}`} style={{ animationDelay: `${i * 150}ms` }}></div>
                ))}
              </div>
            </div>
            <div className="h-10 w-[1px] bg-white/10 mx-2"></div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 border border-white/10 rounded-full flex items-center justify-center bg-black/40">
                <div className={`w-2 h-2 rounded-full ${state.isConnected ? 'bg-game-color shadow-[0_0_10px_rgba(var(--game-color-rgb),0.8)]' : 'bg-white/10'}`}></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Full Mode
  return (
    <div className="w-full px-6 pt-6 space-y-4 animate-in fade-in slide-in-from-top-6 duration-1000">
      <SimBanner
        frame={frame}
        session={session}
        state={state}
      />
    </div>
  );
}

function formatTime(ms) {
  if (!ms) return '--.---';
  const m = Math.floor(ms / 60000);
  const s = ((ms % 60000) / 1000).toFixed(3);
  return `${m}:${s.padStart(6, '0')}`;
}

import React from 'react';
import { SimBanner, LiveGauges, LapStrip, TyrePanel } from '../widgets';
import { Activity } from 'lucide-react';
import { useIracingTransformer } from './IracingDataTransformer';

/**
 * SovereignLivePanel - iRacing Native Ingestion Panel
 */
export function SovereignLivePanel({ frame, session, state }) {
  const gameId = 'iracing';
  const iracingData = useIracingTransformer(frame);

  if (!state.isConnected) {
    return (
      <div className="w-full px-6 pt-6">
        <div className="flex flex-col items-center justify-center p-12 bg-white/5 border-2 border-dashed border-white/5 rounded-3xl">
          <Activity className="w-12 h-12 text-white/10 mb-4 animate-pulse" />
          <h3 className="text-xl font-black text-white/20 uppercase tracking-[0.3em]">Cathedral Silent</h3>
          <p className="text-white/30 max-w-sm text-center mt-2 text-xs font-bold uppercase tracking-widest leading-relaxed">
            Awaiting telemetry pulse from iRACING.<br />
            Initialize simulator to bridge the Golden Path.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-6 pt-6 space-y-4 animate-in fade-in slide-in-from-top-6 duration-1000">
      <SimBanner
        frame={iracingData}
        session={session}
        state={state}
      />

      <div className="flex flex-col xl:flex-row gap-4">
        {/* Left: Vital Gauges */}
        <div className="flex flex-col md:flex-row gap-4">
          <LiveGauges
            frame={iracingData}
            state={state}
          />
          <TyrePanel
            frame={iracingData}
            state={state}
          />
        </div>

        {/* Right: Progression & System Ingestion Status */}
        <div className="flex-1 space-y-4">
          <div className="bg-white/5/40 border border-white/10/50 rounded-3xl p-6 relative overflow-hidden group min-h-[220px] flex flex-col items-center justify-center">
            {/* Dynamic Glow */}
            <div className="absolute inset-0 bg-game-color/5 opacity-0 group-hover:opacity-100 transition-opacity duration-1000"></div>

            <div className="relative w-full flex flex-col items-center gap-4 text-center">
              <div className="p-3 bg-black/50 border border-white/10/80 rounded-2xl shadow-inner">
                <Activity className={`w-6 h-6 ${session.aiCoaching ? 'text-game-color animate-pulse' : 'text-white/40'}`} />
              </div>

              <div className="space-y-1">
                <h4 className="text-xs font-black text-white/90 uppercase tracking-[0.3em]">
                  AI Coach Monitor
                </h4>
                {session.aiCoaching ? (
                  <div className="mt-2 p-3 bg-black/30 rounded-xl border border-white/5 animate-in fade-in duration-500">
                    <p className="text-sm text-cyan-400 font-medium italic leading-relaxed">
                      "{session.aiCoaching.text}"
                    </p>
                    <span className="text-[9px] text-white/40 uppercase font-black tracking-widest mt-2 block">
                      Real-time Analysis
                    </span>
                  </div>
                ) : (
                  <p className="text-[10px] text-white/60 font-bold uppercase tracking-[0.2em] whitespace-nowrap">
                    {state.isConnected ? 'Awaiting Situation Update...' : 'Awaiting Live Ingestion'}
                  </p>
                )}
              </div>
            </div>

            {/* Scanning Animation */}
            {state.isConnected && <div className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-game-color/30 animate-scan"></div>}
          </div>

          <div className="bg-white/5/20 border border-white/10/40 rounded-3xl p-4">
            <LapStrip
              gameId={gameId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

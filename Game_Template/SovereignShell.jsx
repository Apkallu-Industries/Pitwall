import React, { useState, useEffect, useMemo } from 'react';
import { useGameTelemetry } from './hooks/useGameTelemetry';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignFooter } from './components/SovereignFooter';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Activity, LayoutDashboard, History, Brain, Fingerprint, ScrollText, BrainCircuit } from 'lucide-react';
import { LapHistoryList, SacredStream, LegendPanel } from '@core/legend-engine';
import { AiInsightFeed, DriverProgression } from '@core/session-intel';
import { CathedralCore } from '@core/components/CathedralCore';

/**
 * SovereignShell - The master template for Sovereign Simulator Islands (Blueprint).
 * @param {string} gameId - The unique identifier for the sim.
 */
export function SovereignShell({ gameId = 'template_game' }) {
  const [activeTab, setActiveTab] = useState('legend');

  // 🏎️ The Golden Path: Sovereign Telemetry Ingestion (Localized)
  const { frame, session, state } = useGameTelemetry(gameId);

  // Dynamic Branding System (Blueprint Edition)
  const simConfig = useMemo(() => {
    return { name: gameId.toUpperCase(), color: '#10b981' };
  }, [gameId]);

  // Apply Theme Variables
  useEffect(() => {
    document.documentElement.style.setProperty('--game-color', simConfig.color);
    document.documentElement.style.setProperty('--game-color-rgb', '16, 185, 129');
  }, [simConfig]);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-game-color selection:text-white pb-20 overflow-x-hidden">

      {/* 🏛️ Sovereign Universal Header */}
      <SovereignHeader
        simName={simConfig.name}
        session={session}
        state={state}
      />

      {/* 🚀 Sovereign Status Strip */}
      <SovereignLivePanel
        gameId={gameId}
        frame={frame}
        session={session}
        state={state}
        compact={true}
      />

      {/* 🛰️ Main Application Workspace */}
      <main className="flex-1 w-full max-w-[1700px] mx-auto p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-white/5 border border-white/10 p-1.5 mb-8 h-12 gap-1 rounded-2xl">
            <TabsTrigger value="legend" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 border border-transparent rounded-xl transition-all">
              <LayoutDashboard className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Legend Engine</span>
            </TabsTrigger>
            <TabsTrigger value="stream" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 border border-transparent rounded-xl transition-all">
              <Activity className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Sacred Stream</span>
            </TabsTrigger>
            <TabsTrigger value="predictions" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 border border-transparent rounded-xl transition-all">
              <BrainCircuit className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Oracle Insight</span>
            </TabsTrigger>
            <TabsTrigger value="battle-log" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 border border-transparent rounded-xl transition-all">
              <ScrollText className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Driver Scroll</span>
            </TabsTrigger>
            <TabsTrigger value="core" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 border border-transparent rounded-xl transition-all">
              <Fingerprint className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Cathedral Core</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="legend" className="mt-0 focus-visible:outline-none animate-in fade-in zoom-in-95 duration-500">
            <div className="grid grid-cols-12 gap-8">
              {/* HEROIC BATTLE LOG (Left side of Dashboard) */}
              <div className="col-span-12 lg:col-span-7 space-y-6">
                <LegendPanel gameId={gameId} />
                <DriverProgression driver={{ history: session.history, archetype: session.archetype }} />

                <div className="flex items-center justify-between px-2">
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="w-5 h-5 text-game-color" />
                    <h3 className="text-sm font-black uppercase tracking-[0.4em] text-white/90">Session Intelligence</h3>
                  </div>
                  <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-white/40">
                    <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500"></div> CLEAN</span>
                    <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-rose-500"></div> DIRTY</span>
                    <span className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]"></div> FASTEST</span>
                  </div>
                </div>

                <LapHistoryList
                  laps={session.laps}
                  bestLap={session.bestLap}
                />
              </div>

              {/* AI INSIGHT SIDEBAR */}
              <div className="col-span-12 lg:col-span-5">
                <AiInsightFeed
                  session={session}
                  frame={frame}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="stream" className="mt-0 focus-visible:outline-none">
            <div className="flex justify-center py-12">
              <SacredStream gameId={gameId} />
            </div>
          </TabsContent>

          <TabsContent value="predictions" className="mt-0 focus-visible:outline-none">
            <AiInsightFeed session={session} frame={frame} />
          </TabsContent>

          <TabsContent value="battle-log" className="mt-0 focus-visible:outline-none">
            <LapHistoryList laps={session.laps} bestLap={session.bestLap} />
          </TabsContent>

          <TabsContent value="core" className="mt-0 focus-visible:outline-none">
            <CathedralCore state={state} session={session} />
          </TabsContent>
        </Tabs>
      </main>

      {/* 📡 Sovereign System Footer */}
      <SovereignFooter state={state} />
    </div>
  );
}

import React, { useState, useEffect, useMemo } from 'react';
import { LapHistoryList, SacredStream } from '@core/legend-engine';
import { AiInsightFeed, DriverProgression } from '@core/session-intel';
import { CathedralCore } from '@core/components/CathedralCore';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { SovereignFooter } from './components/SovereignFooter';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { LayoutDashboard, Activity, Brain, History, Fingerprint } from 'lucide-react';
import { usePmrTelemetry } from './hooks/usePmrTelemetry';
import SetupEngineerChat from '@core/components/setup/SetupEngineerChat';

/**
 * SovereignShell - PMR Dedicated App Shell (Legend Engine)
 */
export function SovereignShell() {
  const [activeTab, setActiveTab] = useState('legend');
  const gameId = 'pmr';

  // 🏎️ Sovereign Native Data Ingestion
  const { frame, session, state } = usePmrTelemetry();

  // Apply Theme Variables
  useEffect(() => {
    document.documentElement.style.setProperty('--game-color', '#10b981'); // PMR Green
    document.documentElement.style.setProperty('--game-color-rgb', '16, 185, 129');
  }, []);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-game-color selection:text-white pb-16 overflow-x-hidden">

      {/* 🏛️ Sovereign Universal Header */}
      <SovereignHeader
        gameId={gameId}
        simName="Project Motor Racing"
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
              <Brain className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">AI Predictions</span>
            </TabsTrigger>
            <TabsTrigger value="battle-log" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 border border-transparent rounded-xl transition-all">
              <History className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Battle Log</span>
            </TabsTrigger>
            <TabsTrigger value="core" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 border border-transparent rounded-xl transition-all">
              <Fingerprint className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Cathedral Core</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="legend" className="mt-0 focus-visible:outline-none animate-in fade-in zoom-in-95 duration-500">
            <div className="grid grid-cols-12 gap-8">
              <div className="col-span-12 lg:col-span-7 space-y-6">
                <DriverProgression driver={{ history: session.history, archetype: session.archetype }} />
                <div className="flex items-center justify-between px-2">
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="w-5 h-5 text-game-color" />
                    <h3 className="text-sm font-black uppercase tracking-[0.4em] text-white/90">Session Intelligence</h3>
                  </div>
                </div>
                <LapHistoryList laps={session.laps} bestLap={session.bestLap} />
              </div>
              <div className="col-span-12 lg:col-span-5">
                <AiInsightFeed session={session} frame={frame} />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="stream" className="mt-0 focus-visible:outline-none">
            <SacredStream frame={frame} state={state} />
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

      <SovereignFooter state={state} gameId={gameId} />

      {/* 🔧 Floating Setup Engineer Chat */}
      <SetupEngineerChat session={session} frame={frame} gameId={gameId} />
    </div>
  );
}

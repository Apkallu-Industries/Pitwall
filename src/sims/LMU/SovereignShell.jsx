import React, { useState, useEffect, useMemo } from 'react';
import { LapHistoryList, SacredStream } from '@core/legend-engine';
import { AiInsightFeed, DriverProgression } from '@core/session-intel';
import { CathedralCore } from '@core/components/CathedralCore';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { SovereignFooter } from './components/SovereignFooter';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { LayoutDashboard, Activity, Brain, History, Fingerprint, Gauge } from 'lucide-react';
import { useLmuTelemetry } from './hooks/useLmuTelemetry';
import { LMUHybridRegenWidget } from './components/widgets/LMUHybridRegenWidget';
import { LMURakeAngleWidget } from './components/widgets/LMURakeAngleWidget';
import { LmuAiCoachingPanel } from './components/LmuAiCoachingPanel';
import { AnimatedBatteryIcon } from './components/icons/AnimatedBatteryIcon';
import { AnimatedDamperIcon } from './components/icons/AnimatedDamperIcon';
import SetupEngineerChat from '@core/components/setup/SetupEngineerChat';

/**
 * SovereignShell - LMU Dedicated App Shell (Legend Engine)
 */
export function SovereignShell() {
  const [activeTab, setActiveTab] = useState('legend');
  const gameId = 'lmu';

  // 🏎️ Sovereign Native Data Ingestion
  const { frame, session, state, vehicleInfo } = useLmuTelemetry();

  // Apply Theme Variables
  useEffect(() => {
    document.documentElement.style.setProperty('--game-color', '#e11d48'); // LMU Rose
    document.documentElement.style.setProperty('--game-color-rgb', '225, 29, 72');
  }, []);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-game-color selection:text-white pb-16 overflow-x-hidden">

      {/* 🏛️ Sovereign Universal Header */}
      <SovereignHeader
        gameId={gameId}
        simName="Le Mans Ultimate"
        session={session}
        state={state}
        vehicleInfo={vehicleInfo}
      />

      {/* 🚀 Sovereign Status Strip */}
      <SovereignLivePanel
        gameId={gameId}
        frame={frame}
        session={session}
        state={state}
        compact={true}
      />

      {/* 🛰️ Main Application Workspace - Full Width for Desktop */}
      <main className="flex-1 w-full px-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-white/5 border border-white/10 p-1.5 mb-8 h-12 gap-1 rounded-2xl">
            <TabsTrigger value="legend" className="gap-2 px-6 h-full text-white/40 data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-green-400 border border-transparent rounded-xl transition-all">
              <LayoutDashboard className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Legend Engine</span>
            </TabsTrigger>
            <TabsTrigger value="stream" className="gap-2 px-6 h-full text-white/40 data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-green-400 border border-transparent rounded-xl transition-all">
              <Activity className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Sacred Stream</span>
            </TabsTrigger>
            <TabsTrigger value="predictions" className="gap-2 px-6 h-full text-white/40 data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-green-400 border border-transparent rounded-xl transition-all">
              <Brain className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">AI Predictions</span>
            </TabsTrigger>
            <TabsTrigger value="battle-log" className="gap-2 px-6 h-full text-white/40 data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-green-400 border border-transparent rounded-xl transition-all">
              <History className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Battle Log</span>
            </TabsTrigger>
            <TabsTrigger value="core" className="gap-2 px-6 h-full text-white/40 data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-green-400 border border-transparent rounded-xl transition-all">
              <Fingerprint className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Cathedral Core</span>
            </TabsTrigger>
            <TabsTrigger value="engineering" className="gap-2 px-6 h-full text-white/40 data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-green-400 border border-transparent rounded-xl transition-all">
              <Gauge className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Engineering</span>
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
            <LmuAiCoachingPanel session={session} frame={frame} />
          </TabsContent>

          <TabsContent value="battle-log" className="mt-0 focus-visible:outline-none">
            <LapHistoryList laps={session.laps} bestLap={session.bestLap} />
          </TabsContent>

          <TabsContent value="core" className="mt-0 focus-visible:outline-none">
            <CathedralCore state={state} session={session} />
          </TabsContent>

          <TabsContent value="engineering" className="mt-0 focus-visible:outline-none h-[calc(100vh-280px)] overflow-y-auto pr-2 custom-scrollbar">
            <div className="flex flex-col gap-8">
              {/* Hybrid Regen Widget with Icon Sidebar */}
              <div className="flex gap-4">
                <div className="flex-1 bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-xl">
                  <div className="h-[500px]">
                    <LMUHybridRegenWidget />
                  </div>
                </div>
                {/* Battery Icon Sidebar */}
                <div className="w-28 bg-white/5 border border-white/10 rounded-3xl p-4 backdrop-blur-xl flex flex-col items-center justify-center">
                  <AnimatedBatteryIcon
                    batteryLevel={frame?.ersBatteryLevel || 0}
                    chargeRate={frame?.ersRecoveryRate || 0}
                    className="w-20 h-32"
                  />
                  <div className="text-[10px] text-white/60 uppercase font-bold mt-2 tracking-wider">ERS</div>
                  <div className="text-lg font-black text-green-400">{(frame?.ersBatteryLevel || 0).toFixed(0)}%</div>
                </div>
              </div>

              {/* Rake Widget with Icon Sidebar */}
              <div className="flex gap-4">
                <div className="flex-1 bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-xl">
                  <div className="h-[500px]">
                    <LMURakeAngleWidget />
                  </div>
                </div>
                {/* Damper Icon Sidebar */}
                <div className="w-28 bg-white/5 border border-white/10 rounded-3xl p-4 backdrop-blur-xl flex flex-col items-center justify-center">
                  <AnimatedDamperIcon
                    compression={0.5}
                    bumpForce={Math.abs(frame?.gLong || 0) > 0.3 && (frame?.gLong || 0) < 0 ? Math.abs(frame?.gLong || 0) : 0}
                    reboundForce={Math.abs(frame?.gLong || 0) > 0.3 && (frame?.gLong || 0) > 0 ? Math.abs(frame?.gLong || 0) : 0}
                    className="w-20 h-32"
                  />
                  <div className="text-[10px] text-white/60 uppercase font-bold mt-2 tracking-wider">RAKE</div>
                  <div className="text-lg font-black text-yellow-400">{(frame?.rake || 0).toFixed(2)}°</div>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <SovereignFooter state={state} gameId={gameId} />

      {/* 🔧 Floating Setup Engineer Chat */}
      <SetupEngineerChat session={session} frame={frame} gameId={gameId} />
    </div>
  );
}

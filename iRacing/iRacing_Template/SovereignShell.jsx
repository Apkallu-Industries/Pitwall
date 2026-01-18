import React, { useState } from 'react';
import { useIracingTelemetry } from './hooks/useIracingTelemetry';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignFooter } from './components/SovereignFooter';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Activity, LayoutDashboard, Settings, History, Brain, Fingerprint } from 'lucide-react';
import IRacingLiveDashboard from './widgets/IRacingLiveDashboard';
import { useIracingTransformer } from './components/IracingDataTransformer';

/**
 * SovereignShell - iRacing Dedicated App Shell
 */
export function SovereignShell() {
  const gameId = 'iracing';
  const [activeTab, setActiveTab] = useState('dashboard');

  const { frame, session, state } = useIracingTelemetry();
  const iracingData = useIracingTransformer(frame);

  const simConfig = { name: 'iRacing', color: '#10b981' };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-game-color selection:text-white">

      {/* 🏛️ Sovereign Universal Header */}
      <SovereignHeader
        simName={simConfig.name}
        session={session}
        state={state}
      />

      {/* 🚀 Sovereign Live Analytics Panel (Shown when sim is active) */}
      <SovereignLivePanel
        frame={frame}
        session={session}
        state={state}
      />

      {/* 🛰️ Main Application Workspace */}
      <main className="flex-1 w-full max-w-[1600px] mx-auto p-6 space-y-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-white/5/50 border border-white/10 p-1 mb-6">
            <TabsTrigger value="dashboard" className="gap-2 px-4">
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="telemetry" className="gap-2 px-4">
              <Activity className="w-4 h-4" />
              Live Telemetry
            </TabsTrigger>
            <TabsTrigger value="analytics" className="gap-2 px-4">
              <Brain className="w-4 h-4" />
              AI Analytics
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-2 px-4">
              <History className="w-4 h-4" />
              Lap History
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2 px-4">
              <Settings className="w-4 h-4" />
              System
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="mt-0 focus-visible:outline-none">
            {/* 🏁 Native iRacing Dashboard */}
            <IRacingLiveDashboard data={iracingData} />

            {/* Secondary Layout */}
            <div className="grid grid-cols-12 gap-6 mt-8">
              <div className="col-span-12 lg:col-span-8 space-y-6">
                <div className="aspect-video bg-zinc-900/40 border border-zinc-800 rounded-3xl flex items-center justify-center relative overflow-hidden group">
                  <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.5em]">Native Engine Feed Pending</p>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 space-y-6">
                <div className="h-[200px] bg-zinc-900/40 border border-zinc-800 rounded-3xl p-6 flex flex-col items-center justify-center text-center">
                  <Fingerprint className="w-8 h-8 text-blue-500/40 mb-3" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/60">iRacing Lineage Integrity</span>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="telemetry" className="mt-0 focus-visible:outline-none">
            <div className="h-[600px] bg-zinc-900/40 border border-zinc-800 rounded-2xl flex items-center justify-center">
              <Activity className="w-12 h-12 text-white/20 mb-4" />
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* 📡 Sovereign System Footer */}
      <SovereignFooter state={state} />
    </div>
  );
}

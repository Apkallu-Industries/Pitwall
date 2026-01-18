import React, { useState } from 'react';
import { useAccTelemetry } from './hooks/useAccTelemetry';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignFooter } from './components/SovereignFooter';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Activity, LayoutDashboard, Settings, History, Brain, Gauge as GaugeIcon } from 'lucide-react';
import { SimBanner } from './widgets/SimBanner';
import { LiveGauges } from './widgets/LiveGauges';
import { TyrePanel } from './widgets/TyrePanel';
import { LapStrip } from './widgets/LapStrip';
import { useAccTransformer } from './components/AccDataTransformer';
import { LiveTelemetryView } from './tabs/LiveTelemetryView';
import { AiAnalyticsView } from './tabs/AiAnalyticsView';
import { LapHistoryView } from './tabs/LapHistoryView';
import { SystemView } from './tabs/SystemView';

/**
 * SovereignShell - ACC Dedicated App Shell
 */
export function SovereignShell() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const gameId = 'acc';

  // 🏎️ Sovereign Native Data Ingestion
  const { frame, session, state } = useAccTelemetry();

  // 🔄 Native Transformer (Maps raw ACC structs to UI props)
  const accData = useAccTransformer(frame);

  // Apply the "Sovereign Switch"
  const widgetFrame = accData || frame;

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-game-color selection:text-white">

      {/* 🏛️ Sovereign Universal Header */}
      <SovereignHeader
        simName="Assetto Corsa Competizione"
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

            {/* 🏁 CLEAN DASHBOARD LAYOUT */}
            <div className="flex flex-col gap-8 w-full">

              {/* ROW 1: Status Banner - Full Width */}
              <SimBanner
                frame={frame}
                session={session}
                state={state}
              />

              {/* ROW 2: Main Content - Two Columns */}
              <div className="flex flex-col lg:flex-row gap-8 w-full">

                {/* LEFT COLUMN: Gauges & Tyres */}
                <div className="flex flex-col gap-6 w-full lg:w-1/3">

                  {/* Vehicle Dynamics Card */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-game-color" /> Vehicle Dynamics
                    </h3>
                    <LiveGauges
                      frame={widgetFrame}
                      state={state}
                    />
                  </div>

                  {/* Tyres & Brakes Card */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                      <GaugeIcon className="w-4 h-4 text-cyan-400" /> Tyres & Brakes
                    </h3>
                    <TyrePanel
                      frame={widgetFrame}
                      state={state}
                    />
                  </div>
                </div>

                {/* RIGHT COLUMN: Timing & Engineering */}
                <div className="flex flex-col gap-6 w-full lg:w-2/3">

                  {/* Lap Strip */}
                  <LapStrip
                    frame={frame}
                    session={session}
                    state={state}
                  />

                  {/* Engineering Feed Placeholder */}
                  <div className="flex-1 min-h-[300px] bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center">
                    <p className="text-white/30 font-bold uppercase tracking-widest text-xs">Engineering Feed Pending</p>
                  </div>
                </div>

              </div>
            </div>
          </TabsContent>

          <TabsContent value="telemetry" className="mt-0 focus-visible:outline-none">
            <LiveTelemetryView gameId={gameId} />
          </TabsContent>

          <TabsContent value="analytics" className="mt-0 focus-visible:outline-none">
            <AiAnalyticsView gameId={gameId} />
          </TabsContent>

          <TabsContent value="history" className="mt-0 focus-visible:outline-none">
            <LapHistoryView gameId={gameId} />
          </TabsContent>

          <TabsContent value="settings" className="mt-0 focus-visible:outline-none">
            <SystemView gameId={gameId} />
          </TabsContent>
        </Tabs>
      </main>

      {/* 📡 Sovereign System Footer */}
      <SovereignFooter state={state} />
    </div>
  );
}

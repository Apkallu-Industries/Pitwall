/**
 * LMU Sovereign Shell
 * 
 * The primary UI architecture for the LMU Sovereign App.
 * Manages sim-independent state, navigation, and Action Panel orchestration.
 */

import React, { useState, useEffect } from 'react';
import { useLmuTelemetry } from './hooks/useLmuTelemetry';
import { useLmuTransformer } from './components/LmuDataTransformer';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignFooter } from './components/SovereignFooter';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { WidgetFocusProvider } from './contexts/WidgetFocusContext';

// Tabs
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Activity, ShieldAlert, Binary, Settings2 } from 'lucide-react';

export function SovereignShell() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const { frame: rawFrame, session, state } = useLmuTelemetry();
  const lmuData = useLmuTransformer(rawFrame);

  // Dynamic Theme Management (LMU Orange/Black)
  useEffect(() => {
    document.documentElement.style.setProperty('--game-color', '#ff4d00');
    document.documentElement.style.setProperty('--game-color-rgb', '255, 77, 0');
  }, []);

  return (
    <WidgetFocusProvider>
      <div className="min-h-screen bg-black text-white selection:bg-game-color/30 flex flex-col font-sans antialiased overflow-hidden">

        {/* 🏛️ HEADER (Oracle Protocol) */}
        <SovereignHeader
          simName="Le Mans Ultimate"
          session={session}
          state={state}
        />

        {/* 🚀 MAIN ACTION AREA */}
        <main className="flex-1 overflow-y-auto custom-scrollbar bg-radial-gradient from-game-color/5 via-transparent to-transparent">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">

            {/* Navigation Ritual */}
            <div className="px-6 pt-4">
              <TabsList className="bg-white/5 border border-white/10 p-1 rounded-2xl">
                <TabsTrigger value="dashboard" className="rounded-xl px-6 data-[state=active]:bg-game-color data-[state=active]:text-white transition-all duration-500">
                  <Activity className="w-4 h-4 mr-2" />
                  Live Dashboard
                </TabsTrigger>
                <TabsTrigger value="analytics" className="rounded-xl px-6 data-[state=active]:bg-game-color data-[state=active]:text-white transition-all duration-500">
                  <ShieldAlert className="w-4 h-4 mr-2" />
                  Intelligence
                </TabsTrigger>
                <TabsTrigger value="system" className="rounded-xl px-6 data-[state=active]:bg-game-color data-[state=active]:text-white transition-all duration-500">
                  <Binary className="w-4 h-4 mr-2" />
                  System View
                </TabsTrigger>
                <TabsTrigger value="settings" className="rounded-xl px-6 data-[state=active]:bg-game-color data-[state=active]:text-white transition-all duration-500">
                  <Settings2 className="w-4 h-4 mr-2" />
                  Sovereign Config
                </TabsTrigger>
              </TabsList>
            </div>

            {/* 1. Live Action Tab */}
            <TabsContent value="dashboard" className="mt-0 outline-none">
              <SovereignLivePanel
                gameId="lmu"
                frame={lmuData}
                session={session}
                state={state}
              />
            </TabsContent>

            {/* 2. Intelligence Tab (Placeholder for Session Analytics) */}
            <TabsContent value="analytics" className="p-6 mt-0">
              <div className="p-12 border-2 border-dashed border-white/5 rounded-3xl flex flex-col items-center justify-center opacity-40">
                <ShieldAlert className="w-12 h-12 mb-4" />
                <h3 className="text-xl font-black uppercase tracking-widest">Engineering Feed Pending</h3>
                <p className="text-xs font-bold uppercase tracking-widest mt-2">Aggregating LMU Multi-Vector Telemetry</p>
              </div>
            </TabsContent>

            {/* 3. System Tab (Raw Data & Heartbeat) */}
            <TabsContent value="system" className="p-6 mt-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                  <h3 className="text-sm font-black uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Binary className="w-4 h-4 text-game-color" />
                    Inbound Ingestion Feed
                  </h3>
                  <pre className="text-[10px] font-mono text-emerald-400/70 overflow-x-auto p-4 bg-black/40 rounded-xl border border-white/5">
                    {JSON.stringify(lmuData || { status: 'Awaiting Frame...' }, null, 2)}
                  </pre>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
                  <h3 className="text-sm font-black uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-game-color" />
                    Lineage Integrity
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl border border-white/5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Sovereign Mode</span>
                      <span className="text-[10px] font-black uppercase text-emerald-500">Active</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl border border-white/5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Sim Identity</span>
                      <span className="text-[10px] font-black uppercase text-white/80">Le Mans Ultimate</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-white/5 rounded-xl border border-white/5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Injestor v4</span>
                      <span className="text-[10px] font-black uppercase text-white/80">LMU-Hybrid-Native</span>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

          </Tabs>
        </main>

        {/* 🏛️ FOOTER */}
        <SovereignFooter state={state} />

      </div>
    </WidgetFocusProvider>
  );
}

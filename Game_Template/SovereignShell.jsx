import React, { useState, useEffect, useMemo } from 'react';
import { useGameTelemetry } from './hooks/useGameTelemetry';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignFooter } from './components/SovereignFooter';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Activity, LayoutDashboard, Settings, History, Brain, Fingerprint } from 'lucide-react';

/**
 * SovereignShell - The master template for Sovereign Simulator Islands (Blueprint).
 * @param {string} gameId - The unique identifier for the sim.
 */
export function SovereignShell({ gameId = 'template_game' }) {
  const [activeTab, setActiveTab] = useState('dashboard');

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
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-game-color selection:text-white">

      {/* 🏛️ Sovereign Universal Header */}
      <SovereignHeader
        simName={simConfig.name}
        session={session}
        state={state}
      />

      {/* 🚀 Sovereign Live Analytics Panel (Shown when sim is active) */}
      <SovereignLivePanel
        gameId={gameId}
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
            {/* Template for Dashboard Workspace */}
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-12 lg:col-span-8 space-y-6">
                {/* Main Analytic Workspace */}
                <div className="aspect-video bg-white/5/30 border border-white/10/50 rounded-3xl flex items-center justify-center relative overflow-hidden group">
                  <div className="absolute inset-0 bg-game-color/5 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                  <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.5em] animate-pulse">Engineering Feed Pending</p>
                </div>

                {/* Secondary Data Strip */}
                <div className="grid grid-cols-2 gap-6">
                  <div className="h-48 bg-white/5/20 border border-white/10/30 rounded-3xl"></div>
                  <div className="h-48 bg-white/5/20 border border-white/10/30 rounded-3xl"></div>
                </div>
              </div>

              <div className="col-span-12 lg:col-span-4 space-y-6">
                {/* Sidebar Analytics */}

                <div className="h-[400px] bg-white/5/30 border border-white/10/50 rounded-3xl p-6">
                  <div className="flex items-center gap-2 mb-4 text-white/50">
                    <Activity className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Session Monitoring</span>
                  </div>
                </div>
                <div className="h-[200px] bg-white/5/30 border border-white/10/50 rounded-3xl p-6 flex flex-col items-center justify-center text-center">
                  <Fingerprint className="w-8 h-8 text-game-color/40 mb-3" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-white/60">Lineage Integrity</span>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="telemetry" className="mt-0 focus-visible:outline-none">
            {/* Full Telemetry View */}
            <div className="h-[600px] bg-white/5/30 border border-white/10 rounded-2xl flex items-center justify-center">
              <Activity className="w-12 h-12 text-white/10 mb-4" />
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* 📡 Sovereign System Footer */}
      <SovereignFooter state={state} />
    </div>
  );
}

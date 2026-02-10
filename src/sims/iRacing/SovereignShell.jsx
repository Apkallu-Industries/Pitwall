import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LapHistoryList, SacredStream } from '@core/legend-engine';
import { AiInsightFeed, DriverProgression, PitCrewPanel } from '@core/session-intel';
import { CathedralCore } from '@core/components/CathedralCore';
import { SovereignHeader } from './components/SovereignHeader';
import { SovereignLivePanel } from './components/SovereignLivePanel';
import { SovereignFooter } from './components/SovereignFooter';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { LayoutDashboard, Activity, Radio, History, Fingerprint } from 'lucide-react';
import { useIracingTelemetry } from './hooks/useIracingTelemetry';
import { IracingRelative } from './widgets/IracingRelative';
import IRacingLiveDashboard from './widgets/IRacingLiveDashboard';
import { LapStrip } from './widgets/LapStrip';
import CornerAnalyticsPanel from './widgets/CornerAnalyticsPanel';
import SetupEngineerChat from '@core/components/setup/SetupEngineerChat';
import { PitCanopyView } from '@core/components/PitCanopy/PitCanopyView';
import { usePitCanopy } from '@core/hooks/usePitCanopy';

/**
 * SovereignShell - iRacing Dedicated App Shell
 */
export function SovereignShell() {
  const [activeTab, setActiveTab] = useState('legend');
  const gameId = 'iracing';

  // 🏎️ Sovereign Native Data Ingestion
  const {
    frame,
    session,
    state,
    lastCorners,
    lastCompleteCorners,
    cornerHistory,
    selectedCornerLap,
    selectCornerLap,
    cornerPerformances,
    cornerTimelines,
    coachingHooks
  } = useIracingTelemetry();

  const handleLapSelect = (lap) => {
    if (!lap?.lapNumber) return;
    if (selectedCornerLap === lap.lapNumber) {
      selectCornerLap(null);
    } else {
      selectCornerLap(lap.lapNumber);
    }
  };

  // --- TRACK RECORD: Best lap at this track across ALL cars ---
  const { data: trackRecord } = useQuery({
    queryKey: ['trackRecord', session?.trackName],
    queryFn: async () => {
      const track = session?.trackName || session?.TrackName;
      if (!track) return null;
      const result = await window.electronAPI?.laps?.getBest(track, {}, 1);
      if (result?.success && result.data?.length > 0) return result.data[0];
      return null;
    },
    enabled: !!(session?.trackName || session?.TrackName),
    staleTime: 5000,
  });

  // Defensive session wrapping to prevent crashes on data updates
  const safeSession = useMemo(() => ({
    ...session,
    laps: Array.isArray(session?.laps) ? session.laps : [],
    history: session?.history || null,
    bestLap: session?.bestLap || null
  }), [session]);
  
  const safeFrame = frame || {};

  // 🏗️ Pit Canopy — F1 Halo Screen System
  // Triggered by shared memory state: NotOnTrack && InPit && Speed < 1
  const { isCanopyVisible, isCanopyPending, dismissCanopy } = usePitCanopy(frame, state);

  // Apply Theme Variables
  useEffect(() => {
    document.documentElement.style.setProperty('--game-color', '#2563eb'); // iRacing Blue
    document.documentElement.style.setProperty('--game-color-rgb', '37, 99, 235');
  }, []);

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans selection:bg-game-color selection:text-white pb-20 overflow-x-hidden">

      {/* 🏛️ Sovereign Universal Header */}
      <SovereignHeader
        gameId={gameId}
        simName="iRacing"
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

      {/* ⏱️ Lap Timing Strip */}
      <div className="w-full px-6 mt-4">
        <LapStrip frame={frame} session={session} state={state} />
      </div>

      {/* 🛰️ Main Application Workspace */}
      <main className="flex-1 w-full px-6 py-6">

        {/* 🏗️ PIT CANOPY — The Four-Screen Halo */}
        {isCanopyVisible && (
          <PitCanopyView
            session={safeSession}
            frame={safeFrame}
            lastCompleteCorners={lastCompleteCorners}
            onDismiss={dismissCanopy}
          />
        )}

        {/* Canopy Pending Indicator */}
        {isCanopyPending && (
          <div className="flex items-center justify-center py-3 mb-4 animate-in fade-in duration-500">
            <div className="flex items-center gap-3 px-5 py-2 bg-cyan-500/5 border border-cyan-500/20 rounded-full">
              <div className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-[0.3em] text-cyan-500/70">
                Pitwall Canopy Deploying...
              </span>
            </div>
          </div>
        )}

        {/* Normal view (hidden when canopy is dropped) */}
        {!isCanopyVisible && (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-white/5 border border-white/10 p-1.5 mb-8 h-12 gap-1 rounded-2xl">
            <TabsTrigger value="legend" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-emerald-400 border border-transparent rounded-xl transition-all">
              <LayoutDashboard className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Session Overview</span>
            </TabsTrigger>
            <TabsTrigger value="stream" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-emerald-400 border border-transparent rounded-xl transition-all">
              <Activity className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Live Data</span>
            </TabsTrigger>
            <TabsTrigger value="predictions" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-emerald-400 border border-transparent rounded-xl transition-all">
              <Radio className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Pit Crew</span>
            </TabsTrigger>
            <TabsTrigger value="battle-log" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-emerald-400 border border-transparent rounded-xl transition-all">
              <History className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Session Log</span>
            </TabsTrigger>
            <TabsTrigger value="core" className="gap-2 px-6 h-full data-[state=active]:bg-game-color/20 data-[state=active]:border-game-color/40 data-[state=active]:text-emerald-400 border border-transparent rounded-xl transition-all">
              <Fingerprint className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-widest">Data Core</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="legend" className="mt-0 focus-visible:outline-none animate-in fade-in zoom-in-95 duration-500">
            <div className="grid grid-cols-12 gap-8">
              <div className="col-span-12 lg:col-span-7 space-y-6">
                <DriverProgression driver={{ history: safeSession.history, archetype: safeSession.archetype }} session={safeSession} />
                <div className="flex items-center justify-between px-2">
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="w-5 h-5 text-game-color" />
                    <h3 className="text-sm font-black uppercase tracking-[0.4em] text-white/90">Session Intelligence</h3>
                  </div>
                </div>
                <LapHistoryList
                  laps={safeSession.laps}
                  bestLap={safeSession.bestLap}
                  onLapSelect={handleLapSelect}
                  selectedLapNumber={selectedCornerLap || null}
                />
              </div>
              <div className="col-span-12 lg:col-span-5 space-y-6">
                <CornerAnalyticsPanel
                  session={session}
                  state={state}
                  frame={frame}
                  lastCorners={lastCorners}
                  lastCompleteCorners={lastCompleteCorners}
                  cornerHistory={cornerHistory}
                  selectedCornerLap={selectedCornerLap}
                  onSelectLap={selectCornerLap}
                  cornerPerformances={cornerPerformances}
                  cornerTimelines={cornerTimelines}
                  coachingHooks={coachingHooks}
                />
                <AiInsightFeed session={safeSession} frame={safeFrame} trackRecord={trackRecord} />
                <IracingRelative telemetry={safeFrame} className="mt-4" />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="stream" className="mt-0 focus-visible:outline-none">
            <IRacingLiveDashboard frame={frame} session={safeSession} />
            <div className="mt-8">
              <SacredStream gameId={gameId} />
            </div>
          </TabsContent>

          <TabsContent value="predictions" className="mt-0 focus-visible:outline-none">
            <PitCrewPanel session={safeSession} frame={safeFrame} />
          </TabsContent>

          <TabsContent value="battle-log" className="mt-0 focus-visible:outline-none">
            <LapHistoryList
              laps={safeSession.laps}
              bestLap={safeSession.bestLap}
              onLapSelect={handleLapSelect}
              selectedLapNumber={selectedCornerLap || null}
            />
          </TabsContent>

          <TabsContent value="core" className="mt-0 focus-visible:outline-none">
            <CathedralCore state={state} session={safeSession} />
          </TabsContent>
        </Tabs>
        )}
      </main>

      <SovereignFooter state={state} gameId={gameId} />

      {/* 🔧 Floating Setup Engineer Chat */}
      <SetupEngineerChat session={safeSession} frame={safeFrame} gameId={gameId} />
    </div>
  );
}

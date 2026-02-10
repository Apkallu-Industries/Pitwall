import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { 
  Activity, 
  Map as MapIcon, 
  Target, 
  TrendingUp, 
  TrendingDown, 
  Zap, 
  ChevronRight, 
  Radio, 
  Settings,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Trophy
} from 'lucide-react';
import { useIracingTelemetry } from '../hooks/useIracingTelemetry';
import { TimeSeriesChart } from '@core/components/telemetry/TimeSeriesChart';
import { findBenchmark } from '@/data/iracingBenchmarks';
import { getLapTimeTier, getTierThresholds } from '@/utils/scoreCalculation';
import { TierChalice } from '@/components/ui/TierChalice';
import { SessionTierSummary } from '@/components/session/SessionTierSummary';

// --- MONZA CORNER DEFINITIONS (Frontend Map) ---
// Monza GP layout
const MONZA_GP_MAP = [
  { id: 'T1', name: 'Variante del Rettifilo (Entry)', shortName: 'T1 Rettifilo', startPct: 0.165, endPct: 0.175 },
  { id: 'T2', name: 'Variante del Rettifilo (Exit)', shortName: 'T2 Rettifilo', startPct: 0.175, endPct: 0.185 },
  { id: 'T3', name: 'Curva Grande', shortName: 'T3 Grande', startPct: 0.20, endPct: 0.26 },
  { id: 'T4', name: 'Variante della Roggia (Entry)', shortName: 'T4 Roggia', startPct: 0.38, endPct: 0.39 },
  { id: 'T5', name: 'Variante della Roggia (Exit)', shortName: 'T5 Roggia', startPct: 0.39, endPct: 0.41 },
  { id: 'T6', name: 'Lesmo 1', shortName: 'T6 Lesmo 1', startPct: 0.46, endPct: 0.48 },
  { id: 'T7', name: 'Lesmo 2', shortName: 'T7 Lesmo 2', startPct: 0.53, endPct: 0.55 },
  { id: 'T8', name: 'Variante Ascari (Entry)', shortName: 'T8 Ascari', startPct: 0.72, endPct: 0.73 },
  { id: 'T9', name: 'Variante Ascari (Mid)', shortName: 'T9 Ascari', startPct: 0.73, endPct: 0.74 },
  { id: 'T10', name: 'Variante Ascari (Exit)', shortName: 'T10 Ascari', startPct: 0.74, endPct: 0.76 },
  { id: 'T11', name: 'Curva Alboreto', shortName: 'T11 Parabolica', startPct: 0.88, endPct: 0.94 }
];

// Monza Combined layout (Oval start → GP) - matches backend rotation
// T1/T2 are the Oval banks; T3 is Rettifilo entry
const MONZA_COMBINED_MAP = [
  { id: 'T1', name: 'Curva Sopraelevata Nord (Oval T1)', shortName: 'T1 Oval T1', startPct: 0.00, endPct: 0.10 },
  { id: 'T2', name: 'Curva Sopraelevata Sud (Oval T2)', shortName: 'T2 Oval T2', startPct: 0.20, endPct: 0.30 },
  { id: 'T3', name: 'Variante del Rettifilo (Entry)', shortName: 'T3 Rettifilo', startPct: 0.438, endPct: 0.462 },
  { id: 'T4', name: 'Variante del Rettifilo (Exit)', shortName: 'T4 Rettifilo', startPct: 0.462, endPct: 0.485 },
  { id: 'T5', name: 'Curva Grande', shortName: 'T5 Grande', startPct: 0.485, endPct: 0.543 },
  { id: 'T6', name: 'Variante della Roggia (Entry)', shortName: 'T6 Roggia', startPct: 0.543, endPct: 0.560 },
  { id: 'T7', name: 'Variante della Roggia (Exit)', shortName: 'T7 Roggia', startPct: 0.560, endPct: 0.578 },
  { id: 'T8', name: 'Lesmo 1', shortName: 'T8 Lesmo 1', startPct: 0.578, endPct: 0.612 },
  { id: 'T9', name: 'Lesmo 2', shortName: 'T9 Lesmo 2', startPct: 0.612, endPct: 0.647 },
  { id: 'T10', name: 'Variante Ascari (Entry)', shortName: 'T10 Ascari', startPct: 0.659, endPct: 0.705 },
  { id: 'T11', name: 'Variante Ascari (Mid)', shortName: 'T11 Ascari', startPct: 0.705, endPct: 0.740 },
  { id: 'T12', name: 'Variante Ascari (Exit)', shortName: 'T12 Ascari', startPct: 0.740, endPct: 0.786 },
  { id: 'T13', name: 'Curva Alboreto', shortName: 'T13 Parabolica', startPct: 0.786, endPct: 0.926 }
];

/**
 * Select the appropriate track map based on track name
 */
function selectTrackMap(trackName = '') {
  const name = (trackName || '').toLowerCase();
  
  if (name.includes('monza') && name.includes('combined')) {
    return MONZA_COMBINED_MAP;
  }
  
  if (name.includes('monza')) {
    return MONZA_GP_MAP;
  }
  
  return null;
}

export default function SovereignInsights({ gameId = 'iracing' }) {
  const { lastCorners, session, state, frame } = useIracingTelemetry();
  const [selectedCornerId, setSelectedCornerId] = useState(null);
  const [liveSync, setLiveSync] = useState(true);

  // Dynamically select track map based on track name
  const trackMap = useMemo(() => {
    return selectTrackMap(session?.trackName);
  }, [session?.trackName]);

  // --- FETCH ALL-TIME PERSONAL BEST ---
  const { data: personalBest } = useQuery({
    queryKey: ['personalBest', session?.trackName, session?.carName],
    queryFn: async () => {
      const track = session?.trackName || session?.TrackName;
      const car = session?.carName || session?.CarName;
      if (!track || !car) return null;

      const result = await window.electronAPI?.laps?.getBest(track, { carModel: car }, 1);
      if (result?.success && result.data && result.data.length > 0) {
        return result.data[0];
      }
      return null;
    },
    enabled: !!(session?.trackName || session?.TrackName),
    staleTime: 5000, 
  });

  // Lookup benchmark for current track/car
  const benchmark = useMemo(() => {
    const trackName = session?.trackName || '';
    const carName = session?.carName || '';
    if (!trackName || !carName) return null;
    return findBenchmark(trackName, carName);
  }, [session?.trackName, session?.carName]);

  // Calculate tier thresholds
  const thresholds = useMemo(() => {
    if (!benchmark) return null;
    return getTierThresholds(benchmark.platinumTimeMs, benchmark.bronzeTimeMs);
  }, [benchmark]);

  // Determine effective best lap (Session vs Historical)
  const effectiveBestLapTime = useMemo(() => {
    const valSession = session?.bestLap?.lapTime;
    const valHistory = personalBest?.lapTimeMs;
    if (valSession && valHistory) return Math.min(valSession, valHistory);
    return valSession || valHistory;
  }, [session?.bestLap?.lapTime, personalBest]);

  // Calculate tier for best lap
  const bestLapTier = useMemo(() => {
    if (!benchmark || !effectiveBestLapTime) return null;
    return getLapTimeTier(effectiveBestLapTime, benchmark.platinumTimeMs, benchmark.bronzeTimeMs);
  }, [benchmark, effectiveBestLapTime]);

  // Auto-select corner based on live position if syncing
  const currentPct = frame?.position?.lapDistPct ?? 0;
  
  useEffect(() => {
    if (liveSync && state?.isConnected && trackMap) {
      const active = trackMap.find(c => {
        if (c.wrap) return currentPct >= c.startPct || currentPct <= c.endPct;
        return currentPct >= c.startPct && currentPct <= c.endPct;
      });
      if (active) {
        setSelectedCornerId(active.id);
      }
    }
  }, [currentPct, liveSync, state?.isConnected, trackMap]);

  // Get data for the selected corner
  const selectedCornerData = useMemo(() => {
    if (!lastCorners?.corners) return null;
    return lastCorners.corners.find(c => c.id === selectedCornerId || c.cornerId === selectedCornerId);
  }, [lastCorners, selectedCornerId]);

  const io_data_metrics = useMemo(() => {
      // Create fake timeseries for visual demo if no real data is available attached to the corner
      // Ideally this comes from the backend for the specific lap slice
      return Array.from({ length: 50 }, (_, i) => ({
          time: i,
          speed: (selectedCornerData?.minSpeed || 60) + Math.sin(i / 10) * 20 + i,
          throttle: i > 25 ? 100 : 0,
          brake: i < 20 ? 80 : 0,
          delta: Math.sin(i/5) * 0.5 
      }));
  }, [selectedCornerId, selectedCornerData]);

  const formatSpeed = (val) => typeof val === 'number' ? `${val.toFixed(0)} km/h` : '--';
  const formatTime = (ms) => typeof ms === 'number' ? `${(ms / 1000).toFixed(3)}s` : '--';

  return (
    <div className="flex h-[calc(100vh-100px)] w-full text-white bg-[#09090b] overflow-hidden flex-col font-sans">
      
      {/* 1. HEADER BAR */}
      <div className="h-14 border-b border-white/5 bg-[#09090b] flex items-center justify-between px-4 shrink-0 z-10">
          <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                 <Badge variant="outline" className="border-emerald-500/20 text-emerald-400 bg-emerald-500/10">LIVE</Badge>
                 <span className="font-bold text-lg tracking-tight text-white/90">
                    {session?.trackName || 'Autodromo Nazionale Monza'}
                 </span>
              </div>
              <div className="h-4 w-px bg-white/10" />
              <div className="flex items-center gap-2 text-sm text-zinc-400">
                  <span>{session?.carName || 'Porsche 992 GT3 R'}</span>
                  <span className="text-zinc-600">/</span>
                  <span>Lap {lastCorners?.lapNumber || frame?.currentLap || '--'}</span>
              </div>
          </div>
          
          <div className="flex items-center gap-6">
              <div className="flex flex-col items-end">
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Current Lap</span>
                  <span className={`font-mono font-bold text-lg ${
                      (frame?.lapTimes?.current || 0) < (session?.bestLap?.lapTime || 0) ? 'text-emerald-400' : 'text-white'
                  }`}>
                      {formatTime(frame?.lapTimes?.current || 0)}
                  </span>
              </div>
              
              {/* Best Lap with Tier */}
              <div className="flex items-center gap-3">
                  {bestLapTier && bestLapTier.name !== 'Unranked' && (
                    <TierChalice tier={bestLapTier.name.toLowerCase()} size="lg" />
                  )}
                  <div className="flex flex-col items-end">
                      <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Best Lap</span>
                      <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-lg text-purple-400">
                              {session?.bestLap ? formatTime(session.bestLap.lapTime) : '--.---'}
                          </span>
                          {bestLapTier?.deltaFormatted && session?.bestLap && (
                            <span className={`text-xs font-mono ${bestLapTier.delta <= 0 ? 'text-cyan-400' : 'text-zinc-500'}`}>
                              ({bestLapTier.deltaFormatted})
                            </span>
                          )}
                      </div>
                  </div>
              </div>
              
              {/* Time to Find Next Tier */}
              {benchmark && session?.bestLap && bestLapTier?.name !== 'Platinum' && (
                <div className="flex flex-col items-end border-l border-white/10 pl-4">
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Time to Find</span>
                  <div className="flex items-center gap-1.5">
                    <TierChalice 
                      tier={bestLapTier?.name === 'Gold' ? 'platinum' : bestLapTier?.name === 'Silver' ? 'gold' : 'silver'} 
                      size="sm" 
                    />
                    <span className="font-mono font-bold text-lg text-amber-400">
                      {(() => {
                        const bestTime = session.bestLap.lapTime;
                        let targetTime;
                        if (bestLapTier?.name === 'Gold') targetTime = thresholds?.platinum?.timeMs;
                        else if (bestLapTier?.name === 'Silver') targetTime = thresholds?.gold?.timeMs;
                        else targetTime = thresholds?.silver?.timeMs;
                        return targetTime ? `${((bestTime - targetTime) / 1000).toFixed(3)}s` : '--';
                      })()}
                    </span>
                  </div>
                </div>
              )}
              
              {/* Platinum achieved indicator */}
              {bestLapTier?.name === 'Platinum' && (
                <div className="flex items-center gap-2 border-l border-cyan-500/20 pl-4">
                  <span className="text-cyan-400 text-sm font-bold animate-pulse">🏆 PLATINUM</span>
                </div>
              )}
          </div>
      </div>

      {/* 2. MAIN GRID LAYOUT */}
      <div className="flex-1 grid grid-cols-[200px_1fr_350px] divide-x divide-white/5 overflow-hidden">
          
          {/* COLUMN 1: SEGMENTS NAV */}
          <div className="bg-[#09090b] flex flex-col">
              <div className="p-3 border-b border-white/5 flex items-center justify-between bg-[#0e0e11]">
                  <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Segments</span>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className={`h-5 w-5 ${liveSync ? 'text-emerald-400' : 'text-zinc-600'}`}
                    onClick={() => setLiveSync(!liveSync)}
                    title="Sync"
                  >
                    <Radio className="w-3 h-3" />
                  </Button>
              </div>
              <ScrollArea className="flex-1">
                  <div className="flex flex-col">
                      {(trackMap || []).map((corner, idx) => {
                          const isActive = selectedCornerId === corner.id;
                          return (
                              <button
                                  key={corner.id}
                                  onClick={() => { setSelectedCornerId(corner.id); setLiveSync(false); }}
                                  className={`group flex items-center justify-between px-4 py-3 text-left border-l-2 transition-all hover:bg-white/5 ${
                                      isActive 
                                          ? 'border-blue-500 bg-blue-500/5 text-white' 
                                          : 'border-transparent text-zinc-400'
                                  }`}
                              >
                                  <div className="flex flex-col gap-0.5">
                                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isActive ? 'text-blue-400' : 'text-zinc-600'}`}>Turn {idx + 1}</span>
                                      <span className="text-xs font-semibold truncate max-w-[140px]">{corner.shortName}</span>
                                  </div>
                                  {isActive && <ChevronRight className="w-3 h-3 text-blue-500" />}
                              </button>
                          );
                      })}
                  </div>
              </ScrollArea>
          </div>

          {/* COLUMN 2: CENTER STAGE (MAP / VISUALS) */}
          <div className="bg-[#09090b] flex flex-col relative">
              {/* Toolbar */}
              <div className="absolute top-4 left-4 z-10 flex gap-2">
                   <Badge variant="secondary" className="bg-black/60 backdrop-blur text-zinc-300 border-white/10 hover:bg-black/80">
                      <MapIcon className="w-3 h-3 mr-1" /> Map View
                   </Badge>
              </div>

              {/* Map Placeholder */}
              <div className="flex-1 flex items-center justify-center bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-zinc-900 via-[#09090b] to-[#09090b]">
                   
                   {/* This would be the SVG Map Component */}
                   <div className="relative w-full h-full p-12 flex items-center justify-center opacity-80">
                       <div className="w-[80%] h-[60%] border-2 border-dashed border-zinc-800 rounded-3xl flex items-center justify-center relative">
                          <span className="text-zinc-700 font-black text-6xl uppercase tracking-tighter opacity-20">
                             {selectedCornerId ? selectedCornerId : 'Full Track'}
                          </span>
                          
                          {/* Simulated racing line */}
                          <svg className="absolute inset-0 w-full h-full overflow-visible">
                             <path d="M 50 200 Q 150 50 300 200 T 550 200" fill="none" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" className="opacity-50" />
                             <path d="M 50 200 Q 150 100 300 200 T 550 200" fill="none" stroke="#22c55e" strokeWidth="4" strokeLinecap="round" />
                          </svg>

                          {/* Analysis Markers */}
                          <div className="absolute top-1/2 left-1/4 -translate-y-1/2 flex flex-col items-center">
                             <div className="w-3 h-3 bg-red-500 rounded-full shadow-[0_0_10px_rgba(220,38,38,0.5)]" />
                             <span className="text-[10px] bg-black/80 px-1 py-0.5 rounded text-red-500 mt-2 font-mono">BRAKE</span>
                          </div>
                       </div>
                   </div>

              </div>

              {/* Bottom Overlay Metrics */}
              <div className="h-24 border-t border-white/5 bg-[#0e0e11] grid grid-cols-4 divide-x divide-white/5">
                 <MetricCell label="Entry Speed" value={formatSpeed(selectedCornerData?.entrySpeed)} diff="-2 km/h" />
                 <MetricCell label="Apex Speed" value={formatSpeed(selectedCornerData?.apexSpeed)} diff="+0.5 km/h" isGood />
                 <MetricCell label="Exit Speed" value={formatSpeed(selectedCornerData?.exitSpeed)} diff="+1.2 km/h" isGood />
                 <MetricCell label="Time Loss" value="+0.042s" diff="vs Best" isBad />
              </div>
          </div>

          {/* COLUMN 3: TELEMETRY STACK */}
          <div className="bg-[#0e0e11] flex flex-col overflow-hidden">
             <div className="p-3 border-b border-white/5 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Session & Telemetry</span>
                <Settings className="w-4 h-4 text-zinc-600" />
             </div>
             
             <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-6">
                
                {/* Session Tier Summary */}
                <SessionTierSummary 
                  session={session}
                  tierInfo={bestLapTier}
                  thresholds={thresholds}
                  benchmark={benchmark}
                  bestLapTime={effectiveBestLapTime}
                />

                {/* 1. Time Delta Chart */}
                <div className="h-28">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] uppercase font-bold text-zinc-400">Time Delta</span>
                        <span className="text-[10px] font-mono text-red-400">+0.12s</span>
                    </div>
                    <div className="h-full rounded bg-black/20 border border-white/5 relative">
                       {/* Placeholder Chart */}
                       <SimpleLineChart data={io_data_metrics} dataKey="delta" color="#f87171" baseLine={0} />
                    </div>
                </div>

                {/* 2. Speed Chart */}
                <div className="h-28">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] uppercase font-bold text-zinc-400">Speed Trace</span>
                        <div className="flex gap-2 text-[9px]">
                           <span className="text-emerald-400">YOU</span>
                           <span className="text-zinc-600">REF</span>
                        </div>
                    </div>
                    <div className="h-full rounded bg-black/20 border border-white/5 relative">
                       <SimpleLineChart data={io_data_metrics} dataKey="speed" color="#34d399" />
                    </div>
                </div>

                {/* 3. Inputs */}
                <div className="h-28"> 
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] uppercase font-bold text-zinc-400">Inputs</span>
                    </div>
                    <div className="h-full rounded bg-black/20 border border-white/5 relative">
                        {/* Dual Plot (Throttle/Brake) simulated */}
                         <SimpleLineChart data={io_data_metrics} dataKey="throttle" color="#3b82f6" />
                    </div>
                </div>

             </div>
          </div>

      </div>
    </div>
  );
}

// --- SUBCOMPONENTS FOR CLEANER FILE ---

function MetricCell({ label, value, diff, isGood, isBad }) {
    return (
        <div className="flex flex-col items-center justify-center p-2">
            <span className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider mb-1">{label}</span>
            <span className="text-xl font-mono font-bold text-white tracking-tighter">{value}</span>
            <span className={`text-[10px] font-mono font-bold ${
                isGood ? 'text-emerald-500' : isBad ? 'text-red-500' : 'text-zinc-500'
            }`}>
                {diff}
            </span>
        </div>
    )
}

function SimpleLineChart({ data, dataKey, color, baseLine }) {
    // Very simple SVG line generator for visual parity without full library overhead in this view
    const maxVal = Math.max(...data.map(d => d[dataKey]));
    const minVal = Math.min(...data.map(d => d[dataKey]));
    const range = maxVal - minVal || 1;
    
    const points = data.map((d, i) => {
        const x = (i / (data.length - 1)) * 100;
        const y = 100 - ((d[dataKey] - minVal) / range) * 100;
        return `${x},${y}`;
    }).join(' ');

    return (
        <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
            {baseLine !== undefined && (
                <line x1="0" y1="50" x2="100" y2="50" stroke="#333" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
            )}
            <polyline 
                points={points} 
                fill="none" 
                stroke={color} 
                strokeWidth="1.5" 
                vectorEffect="non-scaling-stroke" 
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    )
}

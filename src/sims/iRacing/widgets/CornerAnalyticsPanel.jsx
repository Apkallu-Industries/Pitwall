import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Activity, AlertCircle } from 'lucide-react';
import { NORDSCHLEIFE_CORNER_MAP } from '../data/nordschleifeCornerMap';
import SectorCornerTabs from './SectorCornerTabs';

/**
 * CornerAnalyticsPanel - Per-corner metrics display for supported tracks
 * Shows entry/apex/exit speeds, score, delta vs session best
 * Rendered in canonical track order (with blanks for missing corners)
 */

// Monza GP Corner Windows
const MONZA_GP_MAP = [
  { id: 'T1', name: 'Variante del Rettifilo (R)', startPct: 0.98, endPct: 0.02, wrap: true },
  { id: 'T2', name: 'Variante del Rettifilo (L)', startPct: 0.02, endPct: 0.06 },
  { id: 'T3', name: 'Curva Grande', startPct: 0.06, endPct: 0.16 },
  { id: 'T4', name: 'Variante della Roggia (R)', startPct: 0.16, endPct: 0.19 },
  { id: 'T5', name: 'Variante della Roggia (L)', startPct: 0.19, endPct: 0.22 },
  { id: 'T6', name: 'Lesmo 1', startPct: 0.22, endPct: 0.28 },
  { id: 'T7', name: 'Lesmo 2', startPct: 0.28, endPct: 0.34 },
  { id: 'T8', name: 'Variante Ascari (L)', startPct: 0.36, endPct: 0.44 },
  { id: 'T9', name: 'Variante Ascari (R)', startPct: 0.44, endPct: 0.50 },
  { id: 'T10', name: 'Variante Ascari (L exit)', startPct: 0.50, endPct: 0.58 },
  { id: 'T11', name: 'Curva Alboreto (Parabolica)', startPct: 0.58, endPct: 0.82 }
];

// Monza Combined (Oval start → GP) Corner Windows
// T1/T2 are the Oval banks; T3 is Rettifilo entry
const MONZA_COMBINED_MAP = [
  { id: 'T1', name: 'Curva Sopraelevata Nord (Oval T1)', startPct: 0.00, endPct: 0.10 },
  { id: 'T2', name: 'Curva Sopraelevata Sud (Oval T2)', startPct: 0.20, endPct: 0.30 },
  { id: 'T3', name: 'Variante del Rettifilo (R)', startPct: 0.438, endPct: 0.462 },
  { id: 'T4', name: 'Variante del Rettifilo (L)', startPct: 0.462, endPct: 0.485 },
  { id: 'T5', name: 'Curva Grande', startPct: 0.485, endPct: 0.543 },
  { id: 'T6', name: 'Variante della Roggia (R)', startPct: 0.543, endPct: 0.560 },
  { id: 'T7', name: 'Variante della Roggia (L)', startPct: 0.560, endPct: 0.578 },
  { id: 'T8', name: 'Lesmo 1', startPct: 0.578, endPct: 0.612 },
  { id: 'T9', name: 'Lesmo 2', startPct: 0.612, endPct: 0.647 },
  { id: 'T10', name: 'Variante Ascari (L)', startPct: 0.659, endPct: 0.705 },
  { id: 'T11', name: 'Variante Ascari (R)', startPct: 0.705, endPct: 0.740 },
  { id: 'T12', name: 'Variante Ascari (L exit)', startPct: 0.740, endPct: 0.786 },
  { id: 'T13', name: 'Curva Alboreto (Parabolica)', startPct: 0.786, endPct: 0.926 }
];

/**
 * Select the appropriate corner map based on track config.
 * Uses a 3-layer strategy:
 *   1. trackConfigId (most reliable — set by SessionEngine from iRacing TrackID)
 *   2. trackConfig (TrackConfigName from iRacing WeekendInfo)
 *   3. trackName heuristics (fallback for legacy data)
 */
function selectCornerMap(trackName = '', trackConfig = '', trackConfigId = '') {
  // ═══ LAYER 1: Config-aware ID (Bulletproof) ═══
  if (trackConfigId) {
    const id = trackConfigId.toLowerCase();
    if (id === 'monza_combined') return MONZA_COMBINED_MAP;
    if (id === 'monza_gp' || id === 'monza_grand_prix') return MONZA_GP_MAP;
    // If it's a known monza variant but not combined/gp, no corner map yet
    if (id.startsWith('monza_')) return null;
    // Nordschleife variants
    if (id.includes('nordschleife') && !id.includes('gp') && !id.includes('sprint')) return NORDSCHLEIFE_CORNER_MAP;
  }

  // ═══ LAYER 2: TrackConfigName (Reliable) ═══
  if (trackConfig) {
    const config = trackConfig.toLowerCase();
    const name = (trackName || '').toLowerCase();
    if (name.includes('monza')) {
      if (config.includes('combined')) return MONZA_COMBINED_MAP;
      if (config.includes('grand prix') || config === 'gp') return MONZA_GP_MAP;
      // Any other Monza config defaults to GP
      return MONZA_GP_MAP;
    }
    if (name.includes('nurburgring') || name.includes('nürburgring')) {
      if (config.includes('nordschleife') || config.includes('north') || config.includes('24h')) {
        return NORDSCHLEIFE_CORNER_MAP;
      }
    }
  }

  // ═══ LAYER 3: Name heuristics (Fallback) ═══
  const name = (trackName || '').toLowerCase();
  
  // Check for Monza Combined first (more specific match)
  if (name.includes('monza') && name.includes('combined')) {
    return MONZA_COMBINED_MAP;
  }
  
  // Default Monza GP
  if (name.includes('monza')) {
    return MONZA_GP_MAP;
  }

  // Nürburgring Nordschleife (The Green Hell)
  if (name.includes('nordschleife') || name.includes('nürburgring') || name.includes('nurburgring')) {
    // Only match if it's the Nordschleife layout (not GP circuit)
    if (!name.includes(' gp') && !name.includes('grand prix') && !name.includes('sprint')) {
      return NORDSCHLEIFE_CORNER_MAP;
    }
  }
  
  return null;
}

/**
 * Check whether the current corner map is a high-corner-count track
 * that should use the sector-tabbed display.
 */
function isHighCornerTrack(map) {
  return map && map.length > 30;
}

export default function CornerAnalyticsPanel({
  session,
  state,
  frame,
  lastCorners,
  lastCompleteCorners,
  cornerHistory = [],
  selectedCornerLap = null,
  onSelectLap,
  cornerPerformances = [],
  cornerTimelines = null,
  coachingHooks = null,
}) {
  const [cornerCards, setCornerCards] = useState([]);
  const updateTimerRef = useRef(null);
  const sessionKeyRef = useRef(null);
  const buffer = cornerHistory || [];

  // Corner source priority:
  // - If user manually selected a lap → show that lap's data from lastCorners
  // - If following latest (no selection) → ALWAYS prefer lastCompleteCorners (survives pitting mid-lap)
  // - Only fall back to lastCorners (live draft) when no completed lap exists yet (first lap scenario)
  const cornerSource = selectedCornerLap
    ? lastCorners
    : (lastCompleteCorners || lastCorners || null);

  const displayedLap = selectedCornerLap ?? cornerSource?.lapNumber ?? null;
  const viewingLabel = displayedLap ? `Lap ${displayedLap}` : 'No lap yet';

  // Dynamically select corner map based on track config (bulletproof 3-layer detection)
  const cornerMap = useMemo(() => {
    return selectCornerMap(session?.trackName, session?.trackConfig, session?.trackConfigId);
  }, [session?.trackName, session?.trackConfig, session?.trackConfigId]);

  const currentPct = frame?.position?.lapDistPct ?? 0;
  const activeCornerId = cornerMap?.find(c => {
    if (c.wrap) return currentPct >= c.startPct || currentPct <= c.endPct;
    return currentPct >= c.startPct && currentPct <= c.endPct;
  })?.id;

  useEffect(() => {
    const isMonza = session?.trackName?.toLowerCase()?.includes('monza');
    const isCombined = session?.trackConfigId === 'monza_combined' || 
                       session?.trackConfig?.toLowerCase()?.includes('combined') ||
                       session?.trackName?.toLowerCase()?.includes('combined');

    // DIAGNOSTIC: Log corner data state
    console.log(`[CornerAnalyticsPanel] 📊 RENDER: trackName="${session?.trackName}" trackConfig="${session?.trackConfig}" trackConfigId="${session?.trackConfigId}" isMonza=${isMonza} isCombined=${isCombined} showing=${cornerSource ? `lap=${cornerSource.lapNumber} count=${cornerSource.corners?.length}` : 'none'} selected=${selectedCornerLap ?? 'auto'} buffer=${buffer.length}`);

    // If no map available, clear cards
    if (!cornerMap) {
      setCornerCards([]);
      return;
    }

    // If no data yet but at Monza, show the slots
    if (!cornerSource && isMonza) {
      const initial = cornerMap.map((c, idx) => ({
        id: c.id,
        name: c.name,
        order: idx,
        score: null,
        missing: true
      }));
      setCornerCards(initial);
      return;
    }

    if (!cornerSource) return;

    const { sessionId, corners } = cornerSource;
    const currentKey = `${sessionId}:${session?.driverId || 'unknown'}`;

    // Reset mapping if session changed
    if (sessionKeyRef.current !== currentKey) {
      sessionKeyRef.current = currentKey;
      setCornerCards([]);
    }

    // Debounced UI update (200ms) - faster response for live updates
    if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    updateTimerRef.current = setTimeout(() => {
      // Use the dynamic corner map based on track variant
      // Merge live results into the map slots
      const mapped = cornerMap.map((item, idx) => {
        // Find existing metrics in lastCorners
        const m = (corners || []).find(c => (c.id === item.id || c.cornerId === item.id));
        const score = (m && typeof m.score === 'number') ? m.score : null;

        return {
          id: item.id,
          name: item.name,
          order: idx,
          score,
          deltaMs: (m && typeof m.deltaMs === 'number') ? m.deltaMs : null,
          entrySpeed: (m && (m.entrySpeed || m.metrics?.entrySpeed)) || null,
          apexSpeed: (m && (m.apexSpeed || m.metrics?.minSpeed)) || null,
          exitSpeed: (m && (m.exitSpeed || m.metrics?.exitSpeed)) || null,
          timeMs: (m && typeof m.timeMs === 'number') ? m.timeMs : null,
          missing: !m,
        };
      });

      setCornerCards(mapped);
    }, 200);

    return () => {
      if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    };
    // cornerMap prop already encodes trackConfig/trackConfigId changes upstream
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cornerSource, session?.driverId, session?.trackName, selectedCornerLap, buffer.length, cornerMap]);

  if (!state?.isConnected) {
    return (
      <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-zinc-500 uppercase flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            Corner Analytics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-zinc-500">
            <AlertCircle className="w-8 h-8 mb-2 opacity-20" />
            <p className="text-xs font-medium uppercase">Awaiting telemetry</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getScoreBadgeColor = (score, missing) => {
    if (missing || score === null) return 'bg-zinc-800/80 text-zinc-400 border-zinc-700/60';
    if (score >= 95) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    if (score >= 85) return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    if (score >= 75) return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
  };

  const formatSpeedShort = (value) => (typeof value === 'number' ? `${Math.round(value)}` : '--');

  return (
    <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
      <CardHeader className="pb-3 text-emerald-400">
        <CardTitle className="text-sm font-bold uppercase flex items-center gap-2 font-ui">
          <Activity className="w-4 h-4 text-blue-400" />
          Sovereign Intelligence — Corner Analysis
        </CardTitle>
        <p className="text-[10px] text-zinc-600 font-medium uppercase tracking-wide mt-1 font-ui">
          {session?.trackName} • {buffer.length} lap{buffer.length !== 1 ? 's' : ''} in buffer
        </p>
        <div className="flex items-center gap-2 mt-2">
          <Badge className="bg-blue-500/10 text-blue-300 border-blue-500/40 text-[10px] font-black" title="Currently displayed lap">
            {viewingLabel}
          </Badge>
          {selectedCornerLap && onSelectLap && (
            <button
              type="button"
              onClick={() => onSelectLap(null)}
              className="text-[10px] font-bold uppercase tracking-wide text-zinc-400 hover:text-white transition-colors"
            >
              Follow latest
            </button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* �️ HIGH CORNER COUNT → Sector Tabs (Nordschleife etc.) */}
        {isHighCornerTrack(cornerMap) ? (
          <SectorCornerTabs
            cornerCards={cornerCards}
            cornerMap={cornerMap}
            activeCornerId={activeCornerId}
            currentLapDistPct={currentPct}
            cornerPerformances={cornerPerformances}
            cornerTimelines={cornerTimelines}
            coachingHooks={coachingHooks}
          />
        ) : (
          /* 🎯 COMPACT CORNER GRID - Dense Overview (standard tracks) */
          <div className="grid grid-cols-2 gap-1.5">
            {cornerCards.map((corner, idx) => (
              <div
                key={corner.id}
                className={`rounded-lg px-2 py-1.5 transition-all duration-200 ${activeCornerId === corner.id
                  ? 'bg-blue-500/15 border border-blue-500/60 shadow-[0_0_10px_-3px_rgba(37,99,235,0.4)]'
                  : (corner.missing 
                      ? 'bg-zinc-900/30 border border-zinc-800/30 opacity-40' 
                      : 'bg-zinc-900/40 border border-zinc-800/40 hover:border-zinc-700/60')
                  }`}
              >
                {/* Corner Header Row */}
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <span className="text-[10px] font-black text-zinc-500 font-ui">{idx + 1}</span>
                    <span className="text-[10px] font-bold text-white/80 truncate font-ui">{corner.name.split(' ')[0]}</span>
                  </div>
                  <Badge className={`${getScoreBadgeColor(corner.score, corner.missing)} font-racing text-[10px] px-1.5 py-0 h-4`}>
                    {corner.score === null ? '—' : corner.score.toFixed(0)}
                  </Badge>
                </div>

                {/* Speed Strip: Entry | Apex | Exit */}
                <div className="flex items-center gap-1 text-[9px] font-racing">
                  <span className="text-zinc-500">{formatSpeedShort(corner.entrySpeed)}</span>
                  <span className="text-zinc-600">→</span>
                  <span className="text-blue-400 font-bold">{formatSpeedShort(corner.apexSpeed)}</span>
                  <span className="text-zinc-600">→</span>
                  <span className="text-zinc-500">{formatSpeedShort(corner.exitSpeed)}</span>
                  
                  {/* Delta indicator */}
                  {corner.deltaMs !== null && corner.deltaMs !== undefined && (
                    <span className={`ml-auto text-[8px] font-bold font-racing ${corner.deltaMs < 0 ? 'text-emerald-400' : 'text-orange-400'}`}>
                      {corner.deltaMs < 0 ? '▼' : '▲'}{Math.abs(corner.deltaMs / 1000).toFixed(2)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* --- SESSION BEST SUMMARY (Accumulative) --- */}
        {session?.bestLapTime > 0 && (
          <div className="mt-4 pt-4 border-t border-zinc-800/80 flex items-center justify-between px-2">
            <div className="flex flex-col">
              <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest leading-none mb-1">Session Best Accumulative</span>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-lg font-black font-mono text-emerald-400 tracking-tighter">
                  {formatLapTime(session.bestLapTime)}
                </span>
                <Badge className="bg-emerald-500/10 text-emerald-500 border-none text-[10px] uppercase font-black italic">
                  Live Target
                </Badge>
              </div>
            </div>

            <div className="flex flex-col items-end">
              <span className="text-[9px] font-black text-zinc-600 uppercase tracking-widest leading-none mb-1">Current Progress</span>
              <div className="flex items-center gap-2">
                <div className="w-24 h-1 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)] transition-all duration-300"
                    style={{ width: `${(frame?.position?.lapDistPct || 0) * 100}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono font-bold text-zinc-400">
                  {((frame?.position?.lapDistPct || 0) * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function formatLapTime(ms) {
  if (!ms) return '--.---';
  const m = Math.floor(ms / 60000);
  const s = ((ms % 60000) / 1000).toFixed(3);
  if (m > 0) return `${m}:${s.padStart(6, '0')}`;
  return s;
}

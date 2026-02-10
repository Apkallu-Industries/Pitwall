import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Badge } from "@core/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@core/components/ui/tabs";
import { 
  Navigation, 
  AlertTriangle, 
  TrendingDown, 
  TrendingUp,
  Gauge,
  ShieldAlert
} from 'lucide-react';
import { NORDSCHLEIFE_SECTORS } from '../data/nordschleifeCornerMap';
import SectorDifficultyHeatmap from './SectorDifficultyHeatmap';
import SchematicTrackMap from './SchematicTrackMap';
import CornerDeepDive from './CornerDeepDive';

/**
 * SectorCornerTabs — Tabbed sector view for high-corner-count tracks
 * 
 * Designed for the Nürburgring Nordschleife (170 corners) but works
 * with any sector-grouped corner map.
 * 
 * Each sector tab shows its corners in a compact, scrollable grid 
 * with Entry → Apex → Exit speed strips and score badges.
 */

const SECTOR_COLORS = {
  1: {
    tab: 'data-[state=active]:bg-blue-500/20 data-[state=active]:text-blue-300 data-[state=active]:border-blue-500/40',
    badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    accent: 'text-blue-400',
    glow: 'border-blue-500/60 shadow-[0_0_10px_-3px_rgba(37,99,235,0.4)]',
    header: 'from-blue-500/10 to-transparent',
    count: 'bg-blue-500/10 text-blue-300',
  },
  2: {
    tab: 'data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-300 data-[state=active]:border-amber-500/40',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    accent: 'text-amber-400',
    glow: 'border-amber-500/60 shadow-[0_0_10px_-3px_rgba(245,158,11,0.4)]',
    header: 'from-amber-500/10 to-transparent',
    count: 'bg-amber-500/10 text-amber-300',
  },
  3: {
    tab: 'data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-300 data-[state=active]:border-emerald-500/40',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    accent: 'text-emerald-400',
    glow: 'border-emerald-500/60 shadow-[0_0_10px_-3px_rgba(16,185,129,0.4)]',
    header: 'from-emerald-500/10 to-transparent',
    count: 'bg-emerald-500/10 text-emerald-300',
  },
};

function getScoreBadgeColor(score, missing) {
  if (missing || score === null || score === undefined) return 'bg-zinc-800/80 text-zinc-400 border-zinc-700/60';
  if (score >= 95) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
  if (score >= 85) return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
  if (score >= 75) return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
  return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
}

function getTypeIcon(type) {
  const icons = {
    'left': '↰',
    'right': '↱',
    'left-right': '⟵⟶',
    'right-left': '⟶⟵',
    'chicane': '⇄',
    'hairpin': '↩',
    'kink': '∿',
    'carousel': '⟳',
    'complex': '◈',
    'straight': '→',
  };
  return icons[type] || '•';
}

function formatSpeedShort(value) {
  return typeof value === 'number' ? `${Math.round(value)}` : '--';
}

/**
 * Corner type display labels, colours, and short codes
 */
const TYPE_LABELS = {
  'left':       { label: 'Left',       short: 'L',  color: 'bg-blue-500/15 text-blue-400 border-blue-500/25' },
  'right':      { label: 'Right',      short: 'R',  color: 'bg-amber-500/15 text-amber-400 border-amber-500/25' },
  'left-right': { label: 'L-R',        short: 'LR', color: 'bg-violet-500/15 text-violet-400 border-violet-500/25' },
  'right-left': { label: 'R-L',        short: 'RL', color: 'bg-violet-500/15 text-violet-400 border-violet-500/25' },
  'chicane':    { label: 'Chicane',     short: 'CH', color: 'bg-rose-500/15 text-rose-400 border-rose-500/25' },
  'hairpin':    { label: 'Hairpin',     short: 'HP', color: 'bg-red-500/15 text-red-400 border-red-500/25' },
  'kink':       { label: 'Kink',        short: 'K',  color: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/25' },
  'carousel':   { label: 'Carousel',    short: 'CA', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25' },
  'complex':    { label: 'Complex',     short: 'CX', color: 'bg-pink-500/15 text-pink-400 border-pink-500/25' },
  'straight':   { label: 'Straight',    short: 'ST', color: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/25' },
};

/**
 * Compute corner type distribution for a set of corners
 */
function getTypeDistribution(corners) {
  const counts = {};
  for (const c of corners) {
    const t = c.type || 'unknown';
    counts[t] = (counts[t] || 0) + 1;
  }
  // Sort by count descending
  return Object.entries(counts)
    .sort(([, a], [, b]) => b - a)
    .map(([type, count]) => ({ type, count, meta: TYPE_LABELS[type] || { label: type, short: '?', color: 'bg-zinc-800 text-zinc-500 border-zinc-700' } }));
}

/**
 * Get difficulty label and colour from index (0-1 scale)
 */
function getDifficultyStyle(value) {
  if (value >= 0.8) return { label: 'Brutal', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' };
  if (value >= 0.6) return { label: 'Hard', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' };
  if (value >= 0.4) return { label: 'Medium', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' };
  return { label: 'Flow', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
}

function getRiskStyle(value) {
  if (value >= 0.8) return { label: 'Extreme', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' };
  if (value >= 0.6) return { label: 'High', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' };
  if (value >= 0.4) return { label: 'Moderate', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' };
  return { label: 'Low', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
}

/**
 * Compact corner card for sector grid
 */
function CornerRow({ corner, isActive, isFocused, sectorColor: _sectorColor, onClick }) {
  const colors = SECTOR_COLORS[corner.sector] || SECTOR_COLORS[1];
  const rowRef = useRef(null);

  // Scroll into view when this corner becomes focused
  useEffect(() => {
    if (isFocused && rowRef.current) {
      rowRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isFocused]);
  
  return (
    <div
      ref={rowRef}
      onClick={() => onClick?.(corner.id)}
      className={`rounded-lg px-2.5 py-2 transition-all duration-200 cursor-pointer ${
        isFocused
          ? `bg-white/15 ring-1 ring-white/40 ${colors.glow}`
          : isActive
            ? `bg-white/10 ${colors.glow}`
            : corner.missing
              ? 'bg-zinc-900/30 border border-zinc-800/30 opacity-50'
              : 'bg-zinc-900/40 border border-zinc-800/40 hover:border-zinc-700/60 hover:bg-zinc-900/60'
      }`}
    >
      {/* Corner Header */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="text-[10px] font-black text-zinc-500 font-mono w-5 shrink-0">
            {corner.id.replace('T', '')}
          </span>
          <span className="text-[10px] text-zinc-600 shrink-0" title={corner.type}>
            {getTypeIcon(corner.type)}
          </span>
          <span className="text-[10px] font-bold text-white/80 truncate font-ui" title={corner.name}>
            {corner.name}
          </span>
        </div>
        <Badge className={`${getScoreBadgeColor(corner.score, corner.missing)} font-racing text-[10px] px-1.5 py-0 h-4 shrink-0`}>
          {corner.score === null || corner.score === undefined ? '—' : corner.score.toFixed(0)}
        </Badge>
      </div>

      {/* Speed Strip: Entry  →  Apex  →  Exit */}
      <div className="flex items-center gap-1 text-[9px] font-racing">
        <span className="text-zinc-500">{formatSpeedShort(corner.entrySpeed)}</span>
        <span className="text-zinc-700">→</span>
        <span className={`font-bold ${colors.accent}`}>{formatSpeedShort(corner.apexSpeed)}</span>
        <span className="text-zinc-700">→</span>
        <span className="text-zinc-500">{formatSpeedShort(corner.exitSpeed)}</span>

        {/* Delta */}
        {corner.deltaMs !== null && corner.deltaMs !== undefined && (
          <span className={`ml-auto text-[8px] font-bold font-racing flex items-center gap-0.5 ${
            corner.deltaMs < 0 ? 'text-emerald-400' : 'text-orange-400'
          }`}>
            {corner.deltaMs < 0 
              ? <TrendingDown className="w-2.5 h-2.5" /> 
              : <TrendingUp className="w-2.5 h-2.5" />}
            {Math.abs(corner.deltaMs / 1000).toFixed(2)}s
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Sector summary bar shown at top of each tab
 */
function SectorSummary({ sectorNum, corners, sectorMeta }) {
  const colors = SECTOR_COLORS[sectorNum];
  const scored = corners.filter(c => c.score !== null && c.score !== undefined);
  const avgScore = scored.length > 0
    ? (scored.reduce((sum, c) => sum + c.score, 0) / scored.length).toFixed(1)
    : null;
  
  const worstCorner = scored.length > 0
    ? scored.reduce((worst, c) => (c.score < worst.score ? c : worst), scored[0])
    : null;

  // Sector Difficulty Index (mean of importanceScore, 0-1 scale)
  const withImportance = corners.filter(c => typeof c.importanceScore === 'number');
  const sectorDifficulty = withImportance.length > 0
    ? withImportance.reduce((sum, c) => sum + c.importanceScore, 0) / withImportance.length
    : null;

  // Sector Risk Index (mean of riskLevel, 0-1 scale)
  const withRisk = corners.filter(c => typeof c.riskLevel === 'number');
  const sectorRisk = withRisk.length > 0
    ? withRisk.reduce((sum, c) => sum + c.riskLevel, 0) / withRisk.length
    : null;

  // Corner type distribution
  const typeDistribution = getTypeDistribution(sectorMeta.corners);

  const diffStyle = sectorDifficulty !== null ? getDifficultyStyle(sectorDifficulty) : null;
  const riskStyle = sectorRisk !== null ? getRiskStyle(sectorRisk) : null;

  return (
    <div className={`rounded-lg p-3 mb-3 bg-gradient-to-r ${colors.header} border border-white/5`}>
      {/* Row 1: Sector info + metrics */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <div className="text-xs font-bold text-white/90">{sectorMeta.subtitle}</div>
            <div className="text-[10px] text-white/40 mt-0.5">
              {sectorMeta.corners.length} corners • {scored.length} analysed
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Difficulty Index */}
          {diffStyle && (
            <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold ${diffStyle.bg}`}>
              <Gauge className={`w-3 h-3 ${diffStyle.color}`} />
              <span className={diffStyle.color}>{diffStyle.label}</span>
              <span className="text-white/30 font-racing">{(sectorDifficulty * 100).toFixed(0)}</span>
            </div>
          )}

          {/* Risk Index */}
          {riskStyle && (
            <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold ${riskStyle.bg}`}>
              <ShieldAlert className={`w-3 h-3 ${riskStyle.color}`} />
              <span className={riskStyle.color}>{riskStyle.label}</span>
              <span className="text-white/30 font-racing">{(sectorRisk * 100).toFixed(0)}</span>
            </div>
          )}

          {/* Avg Score */}
          {avgScore && (
            <div className="text-center">
              <div className={`text-sm font-black font-racing ${colors.accent}`}>{avgScore}</div>
              <div className="text-[8px] text-white/30 uppercase tracking-wider">Avg</div>
            </div>
          )}

          {/* Worst Corner Flag */}
          {worstCorner && worstCorner.score < 75 && (
            <div className="flex items-center gap-1 px-2 py-1 bg-orange-500/10 border border-orange-500/20 rounded text-[9px] text-orange-400">
              <AlertTriangle className="w-3 h-3" />
              <span className="font-bold">{worstCorner.name}</span>
              <span className="text-orange-300 font-racing">{worstCorner.score.toFixed(0)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Corner Type Distribution */}
      <div className="flex items-center gap-1 mt-2 pt-2 border-t border-white/5 flex-wrap">
        <span className="text-[8px] text-white/30 uppercase tracking-wider mr-1 shrink-0">Types</span>
        {typeDistribution.map(({ type, count, meta }) => (
          <span
            key={type}
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[9px] font-bold ${meta.color}`}
            title={`${meta.label}: ${count} corner${count !== 1 ? 's' : ''}`}
          >
            <span>{getTypeIcon(type)}</span>
            <span>{meta.short}</span>
            <span className="text-white/30 font-racing">{count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Main exported component
 */
export default function SectorCornerTabs({
  cornerCards = [],
  cornerMap = [],
  activeCornerId = null,
  currentLapDistPct = 0,
  cornerPerformances = [],
  cornerTimelines = null,
  coachingHooks = null,
}) {
  // Determine which sector the driver is currently in
  const activeSector = useMemo(() => {
    if (currentLapDistPct < 0.490) return '1';
    if (currentLapDistPct < 0.845) return '2';
    return '3';
  }, [currentLapDistPct]);

  const [activeTab, setActiveTab] = useState(activeSector);
  const [focusedCornerId, setFocusedCornerId] = useState(null);

  // Unified corner-focus handler: switch sector + highlight corner
  const handleCornerFocus = useCallback((cornerId, sector) => {
    if (sector) setActiveTab(String(sector));
    setFocusedCornerId(cornerId);
  }, []);

  // Click handler for heatmap sector-only click (labels etc.)
  const handleHeatmapSectorClick = useCallback((sectorNum) => {
    setActiveTab(String(sectorNum));
    setFocusedCornerId(null); // Clear corner focus on sector-level nav
  }, []);

  // Click handler for grid corner rows
  const handleGridCornerClick = useCallback((cornerId) => {
    setFocusedCornerId(prev => prev === cornerId ? null : cornerId);
  }, []);

  // Close deep-dive panel
  const handleDeepDiveClose = useCallback(() => {
    setFocusedCornerId(null);
  }, []);

  // Resolve focused corner data across all layers
  const focusedCornerData = useMemo(() => {
    if (!focusedCornerId) return null;

    const card = cornerCards.find(c => c.id === focusedCornerId) || null;
    const def = cornerMap.find(c => c.id === focusedCornerId) || null;
    const perf = cornerPerformances.find(p => 
      p.cornerId === focusedCornerId || p.cornerName === card?.name
    ) || null;
    const tl = cornerTimelines?.[focusedCornerId] || null;
    const ch = coachingHooks?.[focusedCornerId] || 
              (Array.isArray(coachingHooks) ? coachingHooks.find(h => h._cornerID === focusedCornerId) : null);

    return { card, def, perf, timeline: tl, coaching: ch };
  }, [focusedCornerId, cornerCards, cornerMap, cornerPerformances, cornerTimelines, coachingHooks]);

  // Group cornerCards by sector
  const sectorGroups = useMemo(() => {
    const groups = { 1: [], 2: [], 3: [] };
    
    for (const card of cornerCards) {
      // Find corner definition in the map
      const def = cornerMap.find(c => c.id === card.id);
      const sector = def?.sector || card.sector || 1;
      if (groups[sector]) {
        groups[sector].push({ ...card, sector, type: def?.type || card.type || 'unknown' });
      }
    }
    
    return groups;
  }, [cornerCards, cornerMap]);

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="w-full bg-zinc-900/60 border border-zinc-800/50 p-1 h-auto">
        {[1, 2, 3].map((sectorNum) => {
          const colors = SECTOR_COLORS[sectorNum];
          const meta = NORDSCHLEIFE_SECTORS[sectorNum];
          const isDriverHere = activeSector === String(sectorNum);
          
          return (
            <TabsTrigger 
              key={sectorNum} 
              value={String(sectorNum)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold uppercase tracking-wider border border-transparent transition-all ${colors.tab}`}
            >
              <span className="hidden sm:inline">{meta.name}</span>
              <span className="sm:hidden">S{sectorNum}</span>
              
              {/* Corner count badge */}
              <span className={`text-[9px] font-racing px-1.5 py-0.5 rounded-full ${colors.count}`}>
                {meta.corners.length}
              </span>

              {/* Driver position indicator */}
              {isDriverHere && (
                <Navigation className="w-3 h-3 animate-pulse" />
              )}
            </TabsTrigger>
          );
        })}
      </TabsList>

      {/* Schematic Track Map — clickable corner pins */}
      <div className="mt-2 mb-1 rounded-lg bg-zinc-900/40 border border-zinc-800/40 p-2">
        <SchematicTrackMap
          cornerMap={cornerMap}
          cornerCards={cornerCards}
          currentLapDistPct={currentLapDistPct}
          focusedCornerId={focusedCornerId}
          onCornerClick={handleCornerFocus}
        />
      </div>

      {/* Lap Difficulty Heatmap — full-lap gradient bar */}
      <SectorDifficultyHeatmap
        cornerMap={cornerMap}
        cornerCards={cornerCards}
        currentLapDistPct={currentLapDistPct}
        onSectorClick={handleHeatmapSectorClick}
        onCornerClick={handleCornerFocus}
        focusedCornerId={focusedCornerId}
      />

      {[1, 2, 3].map((sectorNum) => {
        const meta = NORDSCHLEIFE_SECTORS[sectorNum];
        const sectorCorners = sectorGroups[sectorNum] || [];

        return (
          <TabsContent key={sectorNum} value={String(sectorNum)} className="mt-2">
            <SectorSummary 
              sectorNum={sectorNum} 
              corners={sectorCorners} 
              sectorMeta={meta} 
            />

            {/* Corner Deep Dive — shown when a corner in this sector is focused */}
            {focusedCornerData?.card && focusedCornerData.def?.sector === sectorNum && (
              <div className="mb-2">
                <CornerDeepDive
                  corner={focusedCornerData.card}
                  cornerDef={focusedCornerData.def}
                  performance={focusedCornerData.perf}
                  timeline={focusedCornerData.timeline}
                  coaching={focusedCornerData.coaching}
                  onClose={handleDeepDiveClose}
                />
              </div>
            )}
            
            {/* Corner Grid — 2 columns for density */}
            <div 
              className="grid grid-cols-2 gap-1.5 max-h-[420px] overflow-y-auto pr-1 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-zinc-700"
              style={{ scrollbarWidth: 'thin' }}
            >
              {sectorCorners.map((corner) => (
                <CornerRow
                  key={corner.id}
                  corner={corner}
                  isActive={activeCornerId === corner.id}
                  isFocused={focusedCornerId === corner.id}
                  sectorColor={sectorNum}
                  onClick={handleGridCornerClick}
                />
              ))}

              {sectorCorners.length === 0 && (
                <div className="col-span-2 flex flex-col items-center justify-center py-12 text-zinc-600">
                  <Navigation className="w-6 h-6 mb-2 opacity-20" />
                  <p className="text-[10px] font-bold uppercase">No corner data yet</p>
                  <p className="text-[9px] text-zinc-700 mt-1">Complete a lap to populate this sector</p>
                </div>
              )}
            </div>

            {/* Sector distance bar */}
            <div className="mt-3 flex items-center gap-2 px-1">
              <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden relative">
                {/* Sector range highlight */}
                <div 
                  className={`absolute h-full ${
                    sectorNum === 1 ? 'bg-blue-500/30' : sectorNum === 2 ? 'bg-amber-500/30' : 'bg-emerald-500/30'
                  }`}
                  style={{
                    left: `${meta.distRange[0] * 100}%`,
                    width: `${(meta.distRange[1] - meta.distRange[0]) * 100}%`
                  }}
                />
                {/* Driver position marker */}
                <div 
                  className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.8)] transition-all duration-300"
                  style={{ left: `${Math.min(currentLapDistPct * 100, 99)}%` }}
                />
              </div>
              <span className="text-[9px] text-zinc-500 font-mono shrink-0">
                {(currentLapDistPct * 100).toFixed(0)}%
              </span>
            </div>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

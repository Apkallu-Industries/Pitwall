import React, { useMemo, useCallback } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";

/**
 * SectorDifficultyHeatmap
 * 
 * A compact horizontal bar that visualises per-corner difficulty across the
 * entire lap.  Each corner occupies a segment proportional to its track
 * position (startPct → endPct).  Gaps between corners are rendered as
 * neutral "straight" segments.
 * 
 * Features:
 *  - Difficulty-to-colour mapping (emerald → amber → orange → red)
 *  - Sector boundary markers
 *  - Driver position pip with pulse animation
 *  - Click any segment to jump to its sector tab
 *  - Hover tooltip with corner name + difficulty label
 */

// ── colour ramp ─────────────────────────────────────────────
const DIFFICULTY_COLORS = [
  { threshold: 0.0, bg: '#065f46', border: '#059669' },   // emerald-900 → Flow
  { threshold: 0.2, bg: '#047857', border: '#10b981' },   // emerald-700
  { threshold: 0.4, bg: '#92400e', border: '#d97706' },   // amber-800 → Medium
  { threshold: 0.6, bg: '#9a3412', border: '#ea580c' },   // orange-800 → Hard
  { threshold: 0.8, bg: '#991b1b', border: '#dc2626' },   // red-800 → Brutal
];

function difficultyToColor(value) {
  if (value === null || value === undefined) return { bg: '#27272a', border: '#3f3f46' }; // zinc-800
  for (let i = DIFFICULTY_COLORS.length - 1; i >= 0; i--) {
    if (value >= DIFFICULTY_COLORS[i].threshold) return DIFFICULTY_COLORS[i];
  }
  return DIFFICULTY_COLORS[0];
}

function difficultyLabel(value) {
  if (value === null || value === undefined) return 'No data';
  if (value >= 0.8) return 'Brutal';
  if (value >= 0.6) return 'Hard';
  if (value >= 0.4) return 'Medium';
  return 'Flow';
}

const SECTOR_BORDER_POSITIONS = [0.490, 0.845]; // S1→S2, S2→S3

const SECTOR_LABELS = {
  1: { label: 'S1', pos: 0.245 },
  2: { label: 'S2', pos: 0.6675 },
  3: { label: 'S3', pos: 0.9225 },
};

/**
 * @param {Object} props
 * @param {Array}  props.cornerMap        — Full corner definition array (e.g. NORDSCHLEIFE_CORNER_MAP)
 * @param {Array}  props.cornerCards      — Runtime corner data with importanceScore
 * @param {number} props.currentLapDistPct — Driver's current position (0-1)
 * @param {function} props.onSectorClick  — Called with sector number (1|2|3) when a segment is clicked
 * @param {function} props.onCornerClick  — Called with (cornerId, sector) for jump-to-corner
 * @param {string}  props.focusedCornerId — Currently focused corner (highlight ring)
 */
export default function SectorDifficultyHeatmap({
  cornerMap = [],
  cornerCards = [],
  currentLapDistPct = 0,
  onSectorClick,
  onCornerClick,
  focusedCornerId = null,
}) {
  // Build a lookup: corner id → importanceScore
  const difficultyMap = useMemo(() => {
    const map = {};
    for (const card of cornerCards) {
      if (typeof card.importanceScore === 'number') {
        map[card.id] = card.importanceScore;
      }
    }
    return map;
  }, [cornerCards]);

  // Build segments: corners + gaps
  const segments = useMemo(() => {
    if (cornerMap.length === 0) return [];

    const result = [];
    let cursor = 0;

    for (const corner of cornerMap) {
      // Fill gap before this corner
      if (corner.startPct > cursor + 0.001) {
        result.push({
          type: 'gap',
          startPct: cursor,
          endPct: corner.startPct,
          sector: corner.sector,
        });
      }

      result.push({
        type: 'corner',
        id: corner.id,
        name: corner.name,
        cornerType: corner.type,
        startPct: corner.startPct,
        endPct: corner.endPct,
        sector: corner.sector,
        difficulty: difficultyMap[corner.id] ?? null,
      });

      cursor = corner.endPct;
    }

    // Trailing gap to 100%
    if (cursor < 0.999) {
      result.push({
        type: 'gap',
        startPct: cursor,
        endPct: 1.0,
        sector: 3,
      });
    }

    return result;
  }, [cornerMap, difficultyMap]);

  const handleSegmentClick = useCallback((cornerId, sector) => {
    onCornerClick?.(cornerId, sector);
    onSectorClick?.(sector);
  }, [onSectorClick, onCornerClick]);

  if (segments.length === 0) return null;

  return (
    <TooltipProvider delayDuration={100}>
      <div className="relative w-full mt-1 mb-2 select-none" role="img" aria-label="Sector difficulty heatmap">
        {/* Legend row */}
        <div className="flex items-center justify-between mb-1 px-0.5">
          <span className="text-[8px] text-white/25 uppercase tracking-widest font-bold">Lap Difficulty</span>
          <div className="flex items-center gap-1.5">
            {['Flow', 'Medium', 'Hard', 'Brutal'].map((label, i) => {
              const colors = DIFFICULTY_COLORS[i === 0 ? 0 : i === 1 ? 2 : i === 2 ? 3 : 4];
              return (
                <div key={label} className="flex items-center gap-0.5">
                  <div
                    className="w-2 h-2 rounded-[2px]"
                    style={{ backgroundColor: colors.bg, border: `1px solid ${colors.border}` }}
                  />
                  <span className="text-[7px] text-white/30">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Heatmap bar */}
        <div className="relative w-full h-3 rounded-full overflow-hidden bg-zinc-900/80 border border-zinc-800/60">
          {/* Segments */}
          {segments.map((seg, i) => {
            const widthPct = (seg.endPct - seg.startPct) * 100;
            const leftPct = seg.startPct * 100;
            const colors = seg.type === 'gap'
              ? { bg: '#18181b', border: '#27272a' } // zinc-900
              : difficultyToColor(seg.difficulty);

            const isFocused = seg.type === 'corner' && focusedCornerId === seg.id;

            const segElement = (
              <div
                key={i}
                className={`absolute top-0 h-full transition-all duration-200 ${
                  seg.type === 'corner' ? 'cursor-pointer hover:opacity-80' : ''
                } ${isFocused ? 'z-[5]' : ''}`}
                style={{
                  left: `${leftPct}%`,
                  width: `${Math.max(widthPct, 0.15)}%`,
                  backgroundColor: isFocused ? colors.border : colors.bg,
                  borderRight: i < segments.length - 1 ? `0.5px solid ${colors.border}20` : 'none',
                  boxShadow: isFocused ? `0 0 6px ${colors.border}80` : 'none',
                }}
                onClick={seg.type === 'corner' ? () => handleSegmentClick(seg.id, seg.sector) : undefined}
              />
            );

            if (seg.type === 'corner') {
              return (
                <Tooltip key={i}>
                  <TooltipTrigger asChild>
                    {segElement}
                  </TooltipTrigger>
                  <TooltipContent
                    side="top"
                    className="bg-zinc-900 border-zinc-700 px-2 py-1"
                  >
                    <div className="text-[10px] font-bold text-white">{seg.name}</div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <div
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: colors.border }}
                      />
                      <span className="text-[9px] text-white/60">
                        {difficultyLabel(seg.difficulty)}
                        {seg.difficulty !== null && (
                          <span className="text-white/30 ml-1 font-mono">
                            {(seg.difficulty * 100).toFixed(0)}
                          </span>
                        )}
                      </span>
                      <span className="text-[8px] text-white/30">• S{seg.sector}</span>
                    </div>
                  </TooltipContent>
                </Tooltip>
              );
            }

            return segElement;
          })}

          {/* Sector boundary markers */}
          {SECTOR_BORDER_POSITIONS.map((pos) => (
            <div
              key={pos}
              className="absolute top-0 h-full w-px bg-white/20 z-10 pointer-events-none"
              style={{ left: `${pos * 100}%` }}
            />
          ))}

          {/* Driver position pip */}
          <div
            className="absolute top-1/2 -translate-y-1/2 z-20 pointer-events-none transition-all duration-300 ease-out"
            style={{ left: `${Math.min(currentLapDistPct * 100, 99.5)}%` }}
          >
            <div className="relative">
              <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] -ml-[5px]" />
              <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-white/40 animate-ping -ml-[5px]" />
            </div>
          </div>
        </div>

        {/* Sector labels below the bar */}
        <div className="relative w-full h-3 mt-0.5">
          {Object.entries(SECTOR_LABELS).map(([sector, { label, pos }]) => (
            <span
              key={sector}
              className="absolute text-[7px] font-bold text-white/20 uppercase tracking-wider -translate-x-1/2 cursor-pointer hover:text-white/40 transition-colors"
              style={{ left: `${pos * 100}%` }}
              onClick={() => onSectorClick?.(Number(sector))}
            >
              {label}
            </span>
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}

import React, { useMemo } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";

/**
 * SchematicTrackMap
 * 
 * Renders a compact SVG track outline generated from lapDistPct data.
 * No external SVG assets required — the outline is synthesised as a
 * smooth closed loop with corner pins plotted at their true positions.
 * 
 * Works for any track with a cornerMap containing startPct/endPct.
 * 
 * Features:
 *  - Smooth parametric track outline (ellipse-based, rotated for Nordschleife feel)
 *  - Corner pins coloured by difficulty (same ramp as heatmap)
 *  - Sector-coloured outline segments
 *  - Driver position marker
 *  - Click any pin → onCornerClick(cornerId, sector)
 *  - Focused corner gets a highlight ring
 */

const WIDTH = 280;
const HEIGHT = 140;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;
const RX = 120;  // horizontal radius
const RY = 52;   // vertical radius
const ROTATION = -0.15; // slight tilt (radians) for visual interest

/**
 * Convert lapDistPct (0-1) to x,y on an elliptical track outline.
 * The parametric angle maps 0% → top-centre (start/finish).
 */
function pctToXY(pct) {
  // Map pct to angle: 0% = top (−π/2), going clockwise
  const angle = pct * Math.PI * 2 - Math.PI / 2;
  
  // Add subtle organic wobble so it doesn't look like a perfect oval
  const wobble = Math.sin(angle * 3) * 4 + Math.cos(angle * 5) * 2;
  
  const x = CX + (RX + wobble) * Math.cos(angle) * Math.cos(ROTATION) 
              - (RY + wobble * 0.5) * Math.sin(angle) * Math.sin(ROTATION);
  const y = CY + (RX + wobble) * Math.cos(angle) * Math.sin(ROTATION) 
              + (RY + wobble * 0.5) * Math.sin(angle) * Math.cos(ROTATION);
  
  return { x, y };
}

/**
 * Generate a smooth SVG path for the track outline
 */
function generateTrackPath(steps = 200) {
  const points = [];
  for (let i = 0; i <= steps; i++) {
    points.push(pctToXY(i / steps));
  }
  
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
  }
  d += ' Z';
  return d;
}

/**
 * Generate sector-coloured path segments
 */
function generateSectorPaths(sectorBounds) {
  const STEPS_PER_SEGMENT = 80;
  
  return sectorBounds.map(({ startPct, endPct }) => {
    const points = [];
    for (let i = 0; i <= STEPS_PER_SEGMENT; i++) {
      const pct = startPct + (endPct - startPct) * (i / STEPS_PER_SEGMENT);
      points.push(pctToXY(pct));
    }
    
    let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
    }
    return d;
  });
}

// ── Difficulty colour ramp (shared with heatmap) ────────────
function difficultyToFill(value) {
  if (value === null || value === undefined) return '#3f3f46'; // zinc-700
  if (value >= 0.8) return '#dc2626'; // red-600
  if (value >= 0.6) return '#ea580c'; // orange-600
  if (value >= 0.4) return '#d97706'; // amber-600
  if (value >= 0.2) return '#059669'; // emerald-600
  return '#10b981'; // emerald-500
}

function difficultyLabel(value) {
  if (value === null || value === undefined) return 'No data';
  if (value >= 0.8) return 'Brutal';
  if (value >= 0.6) return 'Hard';
  if (value >= 0.4) return 'Medium';
  return 'Flow';
}

const SECTOR_COLORS_SVG = {
  1: '#3b82f6', // blue-500
  2: '#f59e0b', // amber-500
  3: '#10b981', // emerald-500
};

const SECTOR_BOUNDS = [
  { sector: 1, startPct: 0.000, endPct: 0.490 },
  { sector: 2, startPct: 0.490, endPct: 0.845 },
  { sector: 3, startPct: 0.845, endPct: 1.000 },
];

/**
 * @param {Object}   props
 * @param {Array}    props.cornerMap         — Static corner definitions
 * @param {Array}    props.cornerCards       — Runtime corner data with importanceScore
 * @param {number}   props.currentLapDistPct — Driver current position (0-1)
 * @param {string}   props.focusedCornerId   — Currently focused corner
 * @param {function} props.onCornerClick     — Called with (cornerId, sector)
 */
export default function SchematicTrackMap({
  cornerMap = [],
  cornerCards = [],
  currentLapDistPct = 0,
  focusedCornerId = null,
  onCornerClick,
}) {
  // Build difficulty lookup
  const difficultyMap = useMemo(() => {
    const map = {};
    for (const card of cornerCards) {
      if (typeof card.importanceScore === 'number') {
        map[card.id] = card.importanceScore;
      }
    }
    return map;
  }, [cornerCards]);

  // Pre-compute track path and sector paths
  const trackPath = useMemo(() => generateTrackPath(), []);
  const sectorPaths = useMemo(() => generateSectorPaths(SECTOR_BOUNDS), []);

  // Corner pins (use midpoint of startPct/endPct)
  const cornerPins = useMemo(() => {
    return cornerMap.map((corner) => {
      const midPct = (corner.startPct + corner.endPct) / 2;
      const pos = pctToXY(midPct);
      const difficulty = difficultyMap[corner.id] ?? null;
      return {
        ...corner,
        cx: pos.x,
        cy: pos.y,
        difficulty,
        fill: difficultyToFill(difficulty),
      };
    });
  }, [cornerMap, difficultyMap]);

  // Driver position
  const driverPos = useMemo(() => pctToXY(currentLapDistPct), [currentLapDistPct]);

  // Start/finish position
  const sfPos = useMemo(() => pctToXY(0), []);

  // Sector label positions (at midpoint of each sector)
  const sectorLabels = useMemo(() => {
    return SECTOR_BOUNDS.map(({ sector, startPct, endPct }) => {
      const midPct = (startPct + endPct) / 2;
      const pos = pctToXY(midPct);
      // Offset labels slightly outward from track centre
      const angle = midPct * Math.PI * 2 - Math.PI / 2;
      const offsetR = 18;
      return {
        sector,
        x: pos.x + Math.cos(angle) * offsetR * Math.cos(ROTATION) - Math.sin(angle) * offsetR * Math.sin(ROTATION),
        y: pos.y + Math.cos(angle) * offsetR * Math.sin(ROTATION) + Math.sin(angle) * offsetR * Math.cos(ROTATION),
      };
    });
  }, []);

  return (
    <TooltipProvider delayDuration={80}>
      <div className="relative w-full select-none">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full h-auto"
          style={{ maxHeight: '160px' }}
          aria-label="Schematic track map"
        >
          {/* Background track outline (dark) */}
          <path d={trackPath} fill="none" stroke="#27272a" strokeWidth="6" strokeLinecap="round" />

          {/* Sector-coloured outline segments */}
          {sectorPaths.map((d, i) => (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={SECTOR_COLORS_SVG[SECTOR_BOUNDS[i].sector]}
              strokeWidth="3"
              strokeLinecap="round"
              opacity={0.35}
            />
          ))}

          {/* Corner pins */}
          {cornerPins.map((pin) => {
            const isFocused = focusedCornerId === pin.id;
            const pinRadius = isFocused ? 4 : 2;

            return (
              <Tooltip key={pin.id}>
                <TooltipTrigger asChild>
                  <g
                    className="cursor-pointer"
                    onClick={() => onCornerClick?.(pin.id, pin.sector)}
                  >
                    {/* Focus ring */}
                    {isFocused && (
                      <circle
                        cx={pin.cx}
                        cy={pin.cy}
                        r={7}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth="1"
                        opacity={0.6}
                      >
                        <animate
                          attributeName="r"
                          values="5;8;5"
                          dur="1.5s"
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="opacity"
                          values="0.6;0.2;0.6"
                          dur="1.5s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}
                    {/* Pin dot */}
                    <circle
                      cx={pin.cx}
                      cy={pin.cy}
                      r={pinRadius}
                      fill={pin.fill}
                      stroke={isFocused ? '#ffffff' : pin.fill}
                      strokeWidth={isFocused ? 1.5 : 0.5}
                      className="transition-all duration-200"
                    />
                  </g>
                </TooltipTrigger>
                <TooltipContent
                  side="top"
                  className="bg-zinc-900 border-zinc-700 px-2 py-1 z-50"
                >
                  <div className="text-[10px] font-bold text-white">{pin.name}</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <div
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: pin.fill }}
                    />
                    <span className="text-[9px] text-white/60">
                      {difficultyLabel(pin.difficulty)}
                      {pin.difficulty !== null && (
                        <span className="text-white/30 ml-1 font-mono">
                          {(pin.difficulty * 100).toFixed(0)}
                        </span>
                      )}
                    </span>
                    <span className="text-[8px] text-white/30">• S{pin.sector}</span>
                  </div>
                </TooltipContent>
              </Tooltip>
            );
          })}

          {/* Start/Finish marker */}
          <g>
            <line
              x1={sfPos.x - 4}
              y1={sfPos.y - 6}
              x2={sfPos.x + 4}
              y2={sfPos.y - 6}
              stroke="#ffffff"
              strokeWidth="1.5"
              opacity={0.5}
            />
            <text
              x={sfPos.x}
              y={sfPos.y - 9}
              textAnchor="middle"
              className="text-[6px] fill-white/30 font-bold"
              style={{ fontSize: '6px' }}
            >
              S/F
            </text>
          </g>

          {/* Sector labels */}
          {sectorLabels.map(({ sector, x, y }) => (
            <text
              key={sector}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="font-bold pointer-events-none"
              style={{
                fontSize: '7px',
                fill: SECTOR_COLORS_SVG[sector],
                opacity: 0.4,
              }}
            >
              S{sector}
            </text>
          ))}

          {/* Driver position */}
          <g className="pointer-events-none">
            {/* Glow */}
            <circle
              cx={driverPos.x}
              cy={driverPos.y}
              r={6}
              fill="white"
              opacity={0.15}
            >
              <animate
                attributeName="r"
                values="4;7;4"
                dur="1.5s"
                repeatCount="indefinite"
              />
            </circle>
            {/* Pip */}
            <circle
              cx={driverPos.x}
              cy={driverPos.y}
              r={3.5}
              fill="#ffffff"
              stroke="#000000"
              strokeWidth="1"
            />
            {/* Direction indicator (small triangle) */}
            {(() => {
              const angle = currentLapDistPct * Math.PI * 2 - Math.PI / 2;
              const tipX = driverPos.x + Math.cos(angle) * 7;
              const tipY = driverPos.y + Math.sin(angle) * 7;
              return (
                <circle
                  cx={tipX}
                  cy={tipY}
                  r={1.5}
                  fill="white"
                  opacity={0.6}
                />
              );
            })()}
          </g>
        </svg>
      </div>
    </TooltipProvider>
  );
}

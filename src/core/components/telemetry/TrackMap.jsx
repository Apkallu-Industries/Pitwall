import React, { useMemo } from 'react';

/**
 * TrackMap Component
 * Visualizes a track layout from a stream of coordinate [x, y, z] triples.
 * 
 * @param {Array} coordinates - Array of [x, y, z] numbers
 * @param {Object} currentPos - Current [x, y, z] of the car (optional for live tracking)
 * @param {string} className - Optional CSS classes
 */
export default function TrackMap({ coordinates = [], currentPos = null, className = "" }) {
  // 1. Process coordinates to find bounds and create SVG path
  const { pathData, bounds, playerDot } = useMemo(() => {
    if (!coordinates || coordinates.length === 0) {
      return { pathData: "", bounds: null, playerDot: null };
    }

    // Find min/max for scaling (using X and Z for 2D map)
    let minX = Infinity, maxX = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    coordinates.forEach(([x, y, z]) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    });

    const width = maxX - minX;
    const height = maxZ - minZ;
    const padding = Math.max(width, height) * 0.1; // 10% padding

    const bounds = {
      x: minX - padding,
      y: minZ - padding,
      w: width + padding * 2,
      h: height + padding * 2
    };

    // Create SVG path
    const pathData = coordinates.reduce((path, [x, _y, z], i) => {
      // SVGs use (x, y), so we map (x, z)
      return path + `${i === 0 ? 'M' : 'L'} ${x} ${z} `;
    }, "");

    // Project player position
    let playerDot = null;
    if (currentPos && currentPos.x !== undefined) {
       playerDot = { x: currentPos.x, y: currentPos.z };
    }

    return { pathData, bounds, playerDot };
  }, [coordinates, currentPos]);

  if (!bounds) {
    return (
      <div className={`flex items-center justify-center bg-white/5/30 rounded border border-white/10 italic text-white/60 text-xs ${className}`}>
        No map data available
      </div>
    );
  }

  return (
    <div className={`relative bg-black/20 rounded-xl border border-white/10/50 overflow-hidden shadow-inner ${className}`}>
      <svg
        viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
        className="w-full h-full transform scale-y-[-1]" // Flip Y because PMR Z increases "up" (North) but SVG Y increases "down"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Track Outline */}
        <path
          d={pathData}
          fill="none"
          stroke="rgba(255, 255, 255, 0.15)"
          strokeWidth={bounds.w * 0.015}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        
        {/* Track Line */}
        <path
          d={pathData}
          fill="none"
          stroke="white"
          strokeWidth={bounds.w * 0.005}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-80"
        />

        {/* Player Position Indicator */}
        {playerDot && (
          <g>
            {/* Pulsing glow */}
            <circle
              cx={playerDot.x}
              cy={playerDot.y}
              r={bounds.w * 0.015}
              fill="rgba(59, 130, 246, 0.5)"
              className="animate-pulse"
            />
            {/* Core dot */}
            <circle
              cx={playerDot.x}
              cy={playerDot.y}
              r={bounds.w * 0.008}
              fill="#3b82f6"
              stroke="white"
              strokeWidth={bounds.w * 0.002}
            />
          </g>
        )}
      </svg>

      {/* Map Overlay Info */}
      <div className="absolute bottom-2 left-3 flex gap-2">
         <div className="px-1.5 py-0.5 rounded bg-black/60 text-[9px] text-white/80 font-mono border border-white/10">
            {coordinates.length} PTS
         </div>
      </div>
    </div>
  );
}

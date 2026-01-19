// src/components/telemetry/TireHeatmap.jsx
// Tire Temperature Heatmap - 2×2 grid visualization
// Shows inner/mid/outer temps for each tire

import React from 'react';
import { useTireTempSeries } from './useTireTempSeries';

/**
 * Get color based on tire temperature
 * @param {number} temp - Temperature in °C
 * @returns {string} CSS color
 */
function getTempColor(temp) {
  if (temp <= 0) return '#27272a'; // Dark gray - no data
  if (temp < 50) return '#3b82f6'; // Blue - cold
  if (temp < 70) return '#10b981'; // Green - warming
  if (temp < 85) return '#22c55e'; // Light green - optimal
  if (temp < 95) return '#eab308'; // Yellow - hot
  if (temp < 105) return '#f97316'; // Orange - very hot
  return '#ef4444'; // Red - overheating
}

/**
 * Tire cell component with inner/mid/outer segments
 */
function TireCell({ label, temps }) {
  const { inner = 0, mid = 0, outer = 0, avg = 0 } = temps || {};
  const hasData = inner > 0 || mid > 0 || outer > 0;

  return (
    <div className="tire-cell relative flex flex-col items-center rounded-lg p-2 bg-white/10 border border-white/15">
      <div className="text-xs font-semibold text-white/70 mb-1">{label}</div>
      
      {/* 3-segment temperature bar */}
      <div className="flex gap-0.5 w-full h-16 rounded overflow-hidden">
        <div 
          className="flex-1 flex items-center justify-center text-[10px] font-bold text-white/90"
          style={{ backgroundColor: getTempColor(inner) }}
          title="Inner"
        >
          {hasData ? inner : '-'}°
        </div>
        <div 
          className="flex-1 flex items-center justify-center text-[10px] font-bold text-white/90"
          style={{ backgroundColor: getTempColor(mid) }}
          title="Middle"
        >
          {hasData ? mid : '-'}°
        </div>
        <div 
          className="flex-1 flex items-center justify-center text-[10px] font-bold text-white/90"
          style={{ backgroundColor: getTempColor(outer) }}
          title="Outer"
        >
          {hasData ? outer : '-'}°
        </div>
      </div>
      
      {/* Segment labels */}
      <div className="flex w-full justify-between text-[8px] text-white/60 mt-0.5 px-1">
        <span>In</span>
        <span>Mid</span>
        <span>Out</span>
      </div>
    </div>
  );
}

import { useTelemetrySession } from '@shared/hooks/useTelemetrySession';
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';

export function TireHeatmap({ gameId, width = 300, height = 300 }) {
  const { activeAdapter } = useAdapterController();
  const activeGame = gameId || activeAdapter?.id?.toLowerCase() || 'iracing';
  const { frame, state } = useTelemetrySession(activeGame);

  if (state.isLoading || !state.isConnected) {
    return (
      <div className="h-[200px] flex items-center justify-center bg-white/5/30 border border-white/10/50 rounded-lg">
        <span className="text-white/60 italic text-sm">Thermal ingestion offline</span>
      </div>
    );
  }

  const { tyres } = frame;

  // Helper to calculate average for a corner if it's not provided
  const getAvg = (corner) => corner.avg || Math.round((corner.inner + corner.mid + corner.outer) / 3) || 0;

  const avgTemp = (getAvg(tyres.LF) + getAvg(tyres.RF) + getAvg(tyres.LR) + getAvg(tyres.RR)) / 4;
  const frontAvg = (getAvg(tyres.LF) + getAvg(tyres.RF)) / 2;
  const rearAvg = (getAvg(tyres.LR) + getAvg(tyres.RR)) / 2;
  const bias = frontAvg - rearAvg;

  return (
    <div className="tire-heatmap-container">
      <div className="mb-4">
        <h3 className="text-xs font-black uppercase tracking-widest text-white/60">Tire Thermals</h3>
      </div>

      <div
        className="grid grid-cols-2 gap-3"
        style={{ width: `${width}px` }}
      >
        <TireCell label="LF" temps={tyres.LF} />
        <TireCell label="RF" temps={tyres.RF} />
        <TireCell label="LR" temps={tyres.LR} />
        <TireCell label="RR" temps={tyres.RR} />
      </div>

      <div className="mt-4 p-2 bg-black/50 rounded border border-white/5 space-y-1">
        <div className="flex justify-between items-center px-1">
          <span className="text-[10px] text-white/60 uppercase font-bold">Avg Pack Temp</span>
          <span className="text-xs text-white font-mono">{avgTemp.toFixed(1)}°C</span>
        </div>
        <div className="flex justify-between items-center px-1">
          <span className="text-[10px] text-white/60 uppercase font-bold">Heat Bias (F)</span>
          <span className={`text-xs font-mono ${bias > 5 ? 'text-rose-400' : bias < -5 ? 'text-cyan-400' : 'text-white/90'}`}>
            {bias > 0 ? '+' : ''}{bias.toFixed(1)}°C
          </span>
        </div>
      </div>
    </div>
  );
}

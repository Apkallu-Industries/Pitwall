// widgets/lmu/LMUSlipAngleWidget.tsx
// Slip Angle Analysis - AXIS Style
// Time-series: Speed, G-Lat/G-Long/G-Combined, Wheel Angle, Oversteer Angle, Slip Angles F/R
// Scatter plots: G-Lat vs Front/Rear Slip Angles (color-coded by speed)

import React, { useEffect, useState } from 'react';
import { FocusableWidget } from '../../components/FocusableWidget';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface SlipAngleData {
  timestamp: number;
  speed: number;
  gLat: number;
  gLong: number;
  gCombined: number;
  wheelAngle: number;
  oversteerAngle: number;
  slipAngleFront: number;
  slipAngleRear: number;
  slipAngleFrontSmoothed: number;
  slipAngleRearSmoothed: number;
}

export const LMUSlipAngleWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [history, setHistory] = useState<SlipAngleData[]>([]);
  const [maxSamples] = useState(500); // 50 seconds at 10Hz
  const [viewMode, setViewMode] = useState<'timeseries' | 'scatter'>('timeseries');
  const [smoothingWindow] = useState(5);

  // Simple moving average for smoothing
  const smooth = (data: number[], window: number): number[] => {
    return data.map((_, idx) => {
      const start = Math.max(0, idx - window + 1);
      const slice = data.slice(start, idx + 1);
      return slice.reduce((a, b) => a + b, 0) / slice.length;
    });
  };

  useEffect(() => {
    if (!telemetry) return;

    // Calculate slip angles (simplified - actual calculation needs velocity vectors)
    const speed = telemetry.speed || 0;
    const steering = telemetry.steering || 0;
    const gLat = telemetry.gLat || 0;
    const gLong = telemetry.gLong || 0;

    // Simplified slip angle estimation
    const slipFront = speed > 10 ? (steering * 15 - gLat * 2) : 0; // Degrees
    const slipRear = speed > 10 ? (-gLat * 3) : 0; // Degrees
    const oversteer = slipRear - slipFront;

    const dataPoint: SlipAngleData = {
      timestamp: Date.now(),
      speed,
      gLat,
      gLong,
      gCombined: Math.sqrt(gLat * gLat + gLong * gLong),
      wheelAngle: steering * 900, // Assuming 900° rotation
      oversteerAngle: oversteer,
      slipAngleFront: slipFront,
      slipAngleRear: slipRear,
      slipAngleFrontSmoothed: 0, // Will be calculated below
      slipAngleRearSmoothed: 0
    };

    setHistory(prev => {
      const updated = [...prev, dataPoint];
      const trimmed = updated.slice(-maxSamples);
      
      // Apply smoothing
      const frontAngles = trimmed.map(d => d.slipAngleFront);
      const rearAngles = trimmed.map(d => d.slipAngleRear);
      const smoothedFront = smooth(frontAngles, smoothingWindow);
      const smoothedRear = smooth(rearAngles, smoothingWindow);
      
      return trimmed.map((d, i) => ({
        ...d,
        slipAngleFrontSmoothed: smoothedFront[i],
        slipAngleRearSmoothed: smoothedRear[i]
      }));
    });
  }, [telemetry, maxSamples, smoothingWindow]);

  const renderTimeSeries = () => {
    if (history.length < 2) {
      return (
        <div className="flex items-center justify-center h-full text-text-tertiary">
          <div className="text-center">
            <div className="text-2xl mb-2">🎯</div>
            <div className="text-sm">Collecting slip angle data...</div>
          </div>
        </div>
      );
    }

    const width = 900;
    const height = 500;
    const padding = { top: 20, right: 100, bottom: 40, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Scales
    const maxSpeed = Math.max(...history.map(d => d.speed), 1);
    const maxGLat = Math.max(...history.map(d => Math.abs(d.gLat)), 0.5);
    const maxGLong = Math.max(...history.map(d => Math.abs(d.gLong)), 0.5);
    const maxGCombined = Math.max(...history.map(d => d.gCombined), 1);
    const maxWheelAngle = Math.max(...history.map(d => Math.abs(d.wheelAngle)), 100);
    const maxSlipAngle = Math.max(...history.map(d => Math.max(Math.abs(d.slipAngleFront), Math.abs(d.slipAngleRear))), 5);
    const maxOversteer = Math.max(...history.map(d => Math.abs(d.oversteerAngle)), 2);

    const xScale = (index: number) => (index / (history.length - 1)) * chartWidth;
    const yScaleSpeed = (value: number) => chartHeight - (value / maxSpeed) * chartHeight;
    const yScaleG = (value: number) => chartHeight / 2 - (value / maxGLat) * (chartHeight / 2);
    const yScaleGLong = (value: number) => chartHeight / 2 - (value / maxGLong) * (chartHeight / 2);
    const yScaleGCombined = (value: number) => chartHeight - (value / maxGCombined) * chartHeight;
    const yScaleWheel = (value: number) => chartHeight / 2 - (value / maxWheelAngle) * (chartHeight / 2);
    const yScaleSlip = (value: number) => chartHeight / 2 - (value / maxSlipAngle) * (chartHeight / 2);
    const yScaleOversteer = (value: number) => chartHeight / 2 - (value / maxOversteer) * (chartHeight / 2);

    // Generate paths
    const speedPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSpeed(d.speed)}`).join(' ');
    const gLatPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleG(d.gLat)}`).join(' ');
    const gLongPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleGLong(d.gLong)}`).join(' ');
    const gCombinedPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleGCombined(d.gCombined)}`).join(' ');
    const wheelPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleWheel(d.wheelAngle)}`).join(' ');
    const oversteerPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleOversteer(d.oversteerAngle)}`).join(' ');
    const slipFrontPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSlip(d.slipAngleFront)}`).join(' ');
    const slipRearPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSlip(d.slipAngleRear)}`).join(' ');
    const slipFrontSmoothedPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSlip(d.slipAngleFrontSmoothed)}`).join(' ');
    const slipRearSmoothedPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSlip(d.slipAngleRearSmoothed)}`).join(' ');

    return (
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} className="bg-surface-3">
        <g transform={`translate(${padding.left},${padding.top})`}>
          {/* Grid */}
          <line x1={0} y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          {[0, 0.25, 0.5, 0.75, 1].map(ratio => (
            <line
              key={ratio}
              x1={0}
              y1={ratio * chartHeight}
              x2={chartWidth}
              y2={ratio * chartHeight}
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="1"
            />
          ))}

          {/* Data lines */}
          <path d={speedPath} fill="none" stroke="#3b82f6" strokeWidth="1.5" opacity="0.6" />
          <path d={gLatPath} fill="none" stroke="#ef4444" strokeWidth="2" opacity="0.8" />
          <path d={gLongPath} fill="none" stroke="#f97316" strokeWidth="2" opacity="0.8" />
          <path d={gCombinedPath} fill="none" stroke="#a855f7" strokeWidth="1.5" opacity="0.6" />
          <path d={wheelPath} fill="none" stroke="#06b6d4" strokeWidth="1.5" opacity="0.7" />
          <path d={oversteerPath} fill="none" stroke="#fbbf24" strokeWidth="2.5" opacity="0.9" />
          <path d={slipFrontPath} fill="none" stroke="#22c55e" strokeWidth="1" opacity="0.4" />
          <path d={slipRearPath} fill="none" stroke="#ec4899" strokeWidth="1" opacity="0.4" />
          <path d={slipFrontSmoothedPath} fill="none" stroke="#22c55e" strokeWidth="2.5" opacity="0.9" />
          <path d={slipRearSmoothedPath} fill="none" stroke="#ec4899" strokeWidth="2.5" opacity="0.9" />

          {/* Left Y-axis labels */}
          <text x={-10} y={5} fill="#3b82f6" fontSize="9" textAnchor="end">Speed: {maxSpeed.toFixed(0)}</text>
          <text x={-10} y={18} fill="#ef4444" fontSize="9" textAnchor="end">G-Lat: ±{maxGLat.toFixed(2)}</text>
          <text x={-10} y={31} fill="#f97316" fontSize="9" textAnchor="end">G-Long: ±{maxGLong.toFixed(2)}</text>
          <text x={-10} y={44} fill="#a855f7" fontSize="9" textAnchor="end">G-Comb: {maxGCombined.toFixed(2)}</text>

          {/* Right Y-axis labels */}
          <text x={chartWidth + 10} y={5} fill="#06b6d4" fontSize="9">Wheel: ±{maxWheelAngle.toFixed(0)}°</text>
          <text x={chartWidth + 10} y={18} fill="#fbbf24" fontSize="9">Oversteer: ±{maxOversteer.toFixed(1)}°</text>
          <text x={chartWidth + 10} y={31} fill="#22c55e" fontSize="9">Slip F: ±{maxSlipAngle.toFixed(1)}°</text>
          <text x={chartWidth + 10} y={44} fill="#ec4899" fontSize="9">Slip R: ±{maxSlipAngle.toFixed(1)}°</text>

          {/* Legend */}
          <text x={chartWidth / 2} y={chartHeight + 30} fill="#999" fontSize="10" textAnchor="middle">
            Solid = Smoothed | Thin = Raw | Red/Pink = Lat/Slip | Orange = Long | Yellow = Oversteer
          </text>
        </g>
      </svg>
    );
  };

  const renderScatterPlots = () => {
    if (history.length < 20) {
      return (
        <div className="flex items-center justify-center h-full text-text-tertiary">
          <div className="text-sm">Collecting data...</div>
        </div>
      );
    }

    const width = 400;
    const height = 250;
    const padding = 50;
    const chartWidth = width - 2 * padding;
    const chartHeight = height - 2 * padding;

    const maxGLat = Math.max(...history.map(d => Math.abs(d.gLat)), 1);
    const maxSlipFront = Math.max(...history.map(d => Math.abs(d.slipAngleFront)), 1);
    const maxSlipRear = Math.max(...history.map(d => Math.abs(d.slipAngleRear)), 1);
    const maxSpeed = Math.max(...history.map(d => d.speed), 1);

    return (
      <div className="grid grid-cols-2 gap-4 p-4 h-full">
        {/* G-Lat vs Front Slip Angle */}
        <div className="bg-surface-4 rounded p-3">
          <div className="text-xs text-text-secondary mb-2 font-semibold">G-Lat vs Front Slip Angle</div>
          <svg width="100%" height="220" viewBox={`0 0 ${width} ${height}`}>
            <g transform={`translate(${padding},${padding})`}>
              {/* Axes */}
              <line x1={0} y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
              <line x1={0} y1={0} x2={0} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
              
              {/* Optimal zone overlay */}
              <rect x={chartWidth * 0.2} y={chartHeight * 0.3} width={chartWidth * 0.3} height={chartHeight * 0.4} fill="rgba(34,197,94,0.1)" />
              
              {/* Data points */}
              {history.map((d, i) => (
                <circle
                  key={i}
                  cx={(Math.abs(d.slipAngleFront) / maxSlipFront) * chartWidth}
                  cy={chartHeight - (Math.abs(d.gLat) / maxGLat) * chartHeight}
                  r="2.5"
                  fill={`hsl(${220 - (d.speed / maxSpeed) * 100}, 80%, 50%)`}
                  opacity="0.7"
                />
              ))}
              
              {/* Labels */}
              <text x={chartWidth / 2} y={chartHeight + 35} fill="#ddd" fontSize="11" textAnchor="middle" fontWeight="bold">Front Slip Angle (°)</text>
              <text x={-35} y={chartHeight / 2} fill="#ddd" fontSize="11" textAnchor="middle" fontWeight="bold" transform={`rotate(-90, -35, ${chartHeight / 2})`}>G-Lat (g)</text>
              <text x={chartWidth - 10} y={15} fill="#22c55e" fontSize="9" textAnchor="end">Green = Optimal Zone</text>
            </g>
          </svg>
        </div>

        {/* G-Lat vs Rear Slip Angle */}
        <div className="bg-surface-4 rounded p-3">
          <div className="text-xs text-text-secondary mb-2 font-semibold">G-Lat vs Rear Slip Angle</div>
          <svg width="100%" height="220" viewBox={`0 0 ${width} ${height}`}>
            <g transform={`translate(${padding},${padding})`}>
              {/* Axes */}
              <line x1={0} y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
              <line x1={0} y1={0} x2={0} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
              
              {/* Oversteer warning zone */}
              <rect x={chartWidth * 0.6} y={0} width={chartWidth * 0.4} height={chartHeight} fill="rgba(239,68,68,0.1)" />
              
              {/* Data points */}
              {history.map((d, i) => (
                <circle
                  key={i}
                  cx={(Math.abs(d.slipAngleRear) / maxSlipRear) * chartWidth}
                  cy={chartHeight - (Math.abs(d.gLat) / maxGLat) * chartHeight}
                  r="2.5"
                  fill={`hsl(${220 - (d.speed / maxSpeed) * 100}, 80%, 50%)`}
                  opacity="0.7"
                />
              ))}
              
              {/* Labels */}
              <text x={chartWidth / 2} y={chartHeight + 35} fill="#ddd" fontSize="11" textAnchor="middle" fontWeight="bold">Rear Slip Angle (°)</text>
              <text x={-35} y={chartHeight / 2} fill="#ddd" fontSize="11" textAnchor="middle" fontWeight="bold" transform={`rotate(-90, -35, ${chartHeight / 2})`}>G-Lat (g)</text>
              <text x={chartWidth - 10} y={15} fill="#ef4444" fontSize="9" textAnchor="end">Red = Oversteer Risk</text>
            </g>
          </svg>
        </div>
      </div>
    );
  };

  const latest = history[history.length - 1];

  return (
    <FocusableWidget
      title="SLIP ANGLES"
      info={`${isConnected ? '🟢' : '🔴'} Oversteer: ${latest?.oversteerAngle.toFixed(1) || 0}° | F: ${latest?.slipAngleFrontSmoothed.toFixed(1) || 0}° R: ${latest?.slipAngleRearSmoothed.toFixed(1) || 0}°`}
      toggleKey="s"
    >
      {() => (
        <div className="h-full flex flex-col bg-surface-2">
          {/* Mode toggle */}
          <div className="flex gap-2 p-2 border-b border-border">
            <button
              onClick={() => setViewMode('timeseries')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                viewMode === 'timeseries' ? 'bg-accent text-white' : 'bg-surface-4 text-text-secondary'
              }`}
            >
              📈 Time Series
            </button>
            <button
              onClick={() => setViewMode('scatter')}
              className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                viewMode === 'scatter' ? 'bg-accent text-white' : 'bg-surface-4 text-text-secondary'
              }`}
            >
              📊 Correlation Plots
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {viewMode === 'timeseries' ? renderTimeSeries() : renderScatterPlots()}
          </div>

          {/* Live values */}
          {latest && (
            <div className="grid grid-cols-5 gap-2 p-2 border-t border-border text-xs">
              <div>
                <div className="text-text-tertiary">Speed</div>
                <div className="text-blue-400 font-mono">{latest.speed.toFixed(0)} km/h</div>
              </div>
              <div>
                <div className="text-text-tertiary">G-Lat</div>
                <div className="text-red-400 font-mono">{latest.gLat.toFixed(2)}g</div>
              </div>
              <div>
                <div className="text-text-tertiary">Slip Front</div>
                <div className="text-green-400 font-mono">{latest.slipAngleFrontSmoothed.toFixed(1)}°</div>
              </div>
              <div>
                <div className="text-text-tertiary">Slip Rear</div>
                <div className="text-pink-400 font-mono">{latest.slipAngleRearSmoothed.toFixed(1)}°</div>
              </div>
              <div>
                <div className="text-text-tertiary">Oversteer</div>
                <div className={`font-mono ${Math.abs(latest.oversteerAngle) > 2 ? 'text-yellow-400 font-bold' : 'text-gray-400'}`}>
                  {latest.oversteerAngle.toFixed(1)}°
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </FocusableWidget>
  );
};

// widgets/lmu/LMURakeAngleWidget.tsx
// Rake Angle & Ride Height Analysis - AXIS Style
// Time-series: Speed, Ride Height FL/FR, Rake (degrees)
// Track map with rake color gradient
// Histograms: Overall distribution, Braking, Mid-Throttle, WOT

import React, { useEffect, useState, useMemo } from 'react';
import { FocusableWidget } from '../../components/FocusableWidget';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface RakeData {
  timestamp: number;
  speed: number;
  rideHeightFL: number;
  rideHeightFR: number;
  rideHeightRL: number;
  rideHeightRR: number;
  rake: number; // Front - Rear average (degrees)
  throttle: number;
  brake: number;
  lapDistance: number; // 0-1 for track map
}

type ThrottleZone = 'braking' | 'mid' | 'wot' | 'all';

export const LMURakeAngleWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [history, setHistory] = useState<RakeData[]>([]);
  const [maxSamples] = useState(1000); // More samples for histogram accuracy
  const [selectedZone, setSelectedZone] = useState<ThrottleZone>('all');

  useEffect(() => {
    if (!telemetry) return;

    // Calculate rake from ride heights
    const rhFL = telemetry.rideHeightFL || 50;
    const rhFR = telemetry.rideHeightFR || 50;
    const rhRL = telemetry.rideHeightRL || 60;
    const rhRR = telemetry.rideHeightRR || 60;
    
    const frontAvg = (rhFL + rhFR) / 2;
    const rearAvg = (rhRL + rhRR) / 2;
    
    // Convert mm difference to approximate degrees
    // Assuming ~2.5m wheelbase: rake_degrees = atan((rear-front)/wheelbase) * 180/PI
    const rakeDegrees = Math.atan2((rearAvg - frontAvg), 2500) * (180 / Math.PI);

    const dataPoint: RakeData = {
      timestamp: Date.now(),
      speed: telemetry.speed || 0,
      rideHeightFL: rhFL,
      rideHeightFR: rhFR,
      rideHeightRL: rhRL,
      rideHeightRR: rhRR,
      rake: rakeDegrees,
      throttle: telemetry.throttle || 0,
      brake: telemetry.brake || 0,
      lapDistance: telemetry.lapDistance || 0
    };

    setHistory(prev => {
      const updated = [...prev, dataPoint];
      return updated.slice(-maxSamples);
    });
  }, [telemetry, maxSamples]);

  // Filter data by throttle zone
  const filteredData = useMemo(() => {
    switch (selectedZone) {
      case 'braking':
        return history.filter(d => d.brake > 50);
      case 'mid':
        return history.filter(d => d.throttle > 20 && d.throttle < 90 && d.brake < 10);
      case 'wot':
        return history.filter(d => d.throttle > 95);
      default:
        return history;
    }
  }, [history, selectedZone]);

  const renderTimeSeries = () => {
    if (history.length < 2) {
      return (
        <div className="flex items-center justify-center h-full text-text-tertiary">
          <div className="text-center">
            <div className="text-2xl mb-2">📐</div>
            <div className="text-sm">Collecting ride height data...</div>
          </div>
        </div>
      );
    }

    const width = 900;
    const height = 300;
    const padding = { top: 20, right: 80, bottom: 30, left: 60 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const maxSpeed = Math.max(...history.map(d => d.speed), 1);
    const maxRideHeight = Math.max(...history.map(d => Math.max(d.rideHeightFL, d.rideHeightFR, d.rideHeightRL, d.rideHeightRR)), 100);
    const minRideHeight = Math.min(...history.map(d => Math.min(d.rideHeightFL, d.rideHeightFR, d.rideHeightRL, d.rideHeightRR)), 0);
    const maxRake = Math.max(...history.map(d => Math.abs(d.rake)), 1);

    const xScale = (index: number) => (index / (history.length - 1)) * chartWidth;
    const yScaleSpeed = (value: number) => chartHeight - (value / maxSpeed) * chartHeight;
    const yScaleRideHeight = (value: number) => chartHeight - ((value - minRideHeight) / (maxRideHeight - minRideHeight)) * chartHeight;
    const yScaleRake = (value: number) => chartHeight / 2 - (value / maxRake) * (chartHeight / 2);

    const speedPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleSpeed(d.speed)}`).join(' ');
    const rhFLPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightFL)}`).join(' ');
    const rhFRPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightFR)}`).join(' ');
    const rhRLPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightRL)}`).join(' ');
    const rhRRPath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRideHeight(d.rideHeightRR)}`).join(' ');
    const rakePath = history.map((d, i) => `${i === 0 ? 'M' : 'L'}${xScale(i)},${yScaleRake(d.rake)}`).join(' ');

    return (
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} className="bg-surface-3">
        <g transform={`translate(${padding.left},${padding.top})`}>
          {/* Grid */}
          <line x1={0} y1={chartHeight / 2} x2={chartWidth} y2={chartHeight / 2} stroke="rgba(255,255,255,0.3)" strokeWidth="1" />
          {[0, 0.25, 0.5, 0.75, 1].map(ratio => (
            <line key={ratio} x1={0} y1={ratio * chartHeight} x2={chartWidth} y2={ratio * chartHeight} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
          ))}

          {/* Data lines */}
          <path d={speedPath} fill="none" stroke="#3b82f6" strokeWidth="1.5" opacity="0.6" />
          <path d={rhFLPath} fill="none" stroke="#22c55e" strokeWidth="1.5" opacity="0.7" />
          <path d={rhFRPath} fill="none" stroke="#10b981" strokeWidth="1.5" opacity="0.7" strokeDasharray="3,3" />
          <path d={rhRLPath} fill="none" stroke="#ef4444" strokeWidth="1.5" opacity="0.7" />
          <path d={rhRRPath} fill="none" stroke="#dc2626" strokeWidth="1.5" opacity="0.7" strokeDasharray="3,3" />
          <path d={rakePath} fill="none" stroke="#fbbf24" strokeWidth="3" opacity="0.9" />

          {/* Labels */}
          <text x={-10} y={10} fill="#3b82f6" fontSize="10" textAnchor="end">Speed: {maxSpeed.toFixed(0)} km/h</text>
          <text x={-10} y={25} fill="#22c55e" fontSize="10" textAnchor="end">RH: {minRideHeight.toFixed(0)}-{maxRideHeight.toFixed(0)} mm</text>
          <text x={chartWidth + 10} y={10} fill="#fbbf24" fontSize="10">Rake: ±{maxRake.toFixed(2)}°</text>
          
          {/* Legend */}
          <g transform={`translate(10, ${chartHeight - 20})`}>
            <text fill="#22c55e" fontSize="9">FL(solid)</text>
            <text x={60} fill="#10b981" fontSize="9">FR(dash)</text>
            <text x={120} fill="#ef4444" fontSize="9">RL(solid)</text>
            <text x={180} fill="#dc2626" fontSize="9">RR(dash)</text>
          </g>
        </g>
      </svg>
    );
  };

  const renderHistograms = () => {
    if (filteredData.length < 10) {
      return (
        <div className="flex items-center justify-center h-full text-text-tertiary">
          <div className="text-sm">Insufficient data for zone: {selectedZone}</div>
        </div>
      );
    }

    // Calculate histogram bins
    const rakeValues = filteredData.map(d => d.rake);
    const minRake = Math.min(...rakeValues);
    const maxRake = Math.max(...rakeValues);
    const binCount = 30;
    const binWidth = (maxRake - minRake) / binCount;
    
    const bins = Array(binCount).fill(0);
    rakeValues.forEach(value => {
      const binIndex = Math.min(Math.floor((value - minRake) / binWidth), binCount - 1);
      bins[binIndex]++;
    });

    const maxBinValue = Math.max(...bins, 1);

    const width = 350;
    const height = 250;
    const padding = { top: 30, right: 20, bottom: 40, left: 50 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    return (
      <div className="p-4">
        <div className="bg-surface-4 rounded p-3 mb-4">
          <div className="text-sm text-text-secondary mb-3 font-semibold">
            Rake Distribution - {selectedZone.toUpperCase()}
          </div>
          <svg width="100%" height="280" viewBox={`0 0 ${width} ${height}`}>
            <g transform={`translate(${padding.left},${padding.top})`}>
              {/* Axes */}
              <line x1={0} y1={chartHeight} x2={chartWidth} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
              <line x1={0} y1={0} x2={0} y2={chartHeight} stroke="#666" strokeWidth="1.5" />
              
              {/* Bars */}
              {bins.map((count, i) => {
                const barWidth = chartWidth / binCount;
                const barHeight = (count / maxBinValue) * chartHeight;
                const x = i * barWidth;
                const y = chartHeight - barHeight;
                const rakeValue = minRake + (i + 0.5) * binWidth;
                
                // Color based on rake value
                const color = rakeValue > 0.5 ? '#22c55e' : rakeValue < -0.5 ? '#ef4444' : '#fbbf24';
                
                return (
                  <rect
                    key={i}
                    x={x}
                    y={y}
                    width={Math.max(barWidth - 1, 1)}
                    height={barHeight}
                    fill={color}
                    opacity="0.7"
                  />
                );
              })}
              
              {/* Labels */}
              <text x={chartWidth / 2} y={chartHeight + 30} fill="#ddd" fontSize="11" textAnchor="middle" fontWeight="bold">
                Rake (degrees)
              </text>
              <text x={-35} y={chartHeight / 2} fill="#ddd" fontSize="11" textAnchor="middle" fontWeight="bold" transform={`rotate(-90, -35, ${chartHeight / 2})`}>
                Frequency
              </text>
              
              {/* Value range */}
              <text x={5} y={chartHeight + 15} fill="#999" fontSize="9">{minRake.toFixed(2)}°</text>
              <text x={chartWidth - 30} y={chartHeight + 15} fill="#999" fontSize="9">{maxRake.toFixed(2)}°</text>
            </g>
          </svg>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="bg-surface-4 rounded p-2">
            <div className="text-text-tertiary">Mean Rake</div>
            <div className="text-accent font-mono text-lg">{(rakeValues.reduce((a, b) => a + b, 0) / rakeValues.length).toFixed(2)}°</div>
          </div>
          <div className="bg-surface-4 rounded p-2">
            <div className="text-text-tertiary">Min / Max</div>
            <div className="text-red-400 font-mono">{minRake.toFixed(2)}°</div>
            <div className="text-green-400 font-mono">{maxRake.toFixed(2)}°</div>
          </div>
          <div className="bg-surface-4 rounded p-2">
            <div className="text-text-tertiary">Sample Count</div>
            <div className="text-blue-400 font-mono text-lg">{filteredData.length}</div>
          </div>
        </div>
      </div>
    );
  };

  const latest = history[history.length - 1];

  return (
    <FocusableWidget
      title="RAKE & RIDE HEIGHT"
      info={`${isConnected ? '🟢' : '🔴'} Rake: ${latest?.rake.toFixed(2) || 0}° | FL: ${latest?.rideHeightFL.toFixed(0) || 0}mm FR: ${latest?.rideHeightFR.toFixed(0) || 0}mm`}
      toggleKey="r"
    >
      {() => (
        <div className="h-full flex flex-col bg-surface-2">
          {/* Zone selector */}
          <div className="flex gap-2 p-2 border-b border-border">
            {(['all', 'braking', 'mid', 'wot'] as ThrottleZone[]).map(zone => (
              <button
                key={zone}
                onClick={() => setSelectedZone(zone)}
                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                  selectedZone === zone ? 'bg-accent text-white' : 'bg-surface-4 text-text-secondary'
                }`}
              >
                {zone === 'all' && '📊 All Data'}
                {zone === 'braking' && '🔴 Braking'}
                {zone === 'mid' && '🟡 Mid-Throttle'}
                {zone === 'wot' && '🟢 WOT'}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="grid grid-cols-2 gap-4 p-4 flex-1 overflow-auto">
            {/* Time series */}
            <div className="bg-surface-3 rounded overflow-hidden">
              {renderTimeSeries()}
            </div>

            {/* Histogram */}
            <div className="bg-surface-3 rounded overflow-auto">
              {renderHistograms()}
            </div>
          </div>

          {/* Live values */}
          {latest && (
            <div className="grid grid-cols-5 gap-2 p-2 border-t border-border text-xs">
              <div>
                <div className="text-text-tertiary">Rake</div>
                <div className="text-yellow-400 font-mono font-bold">{latest.rake.toFixed(2)}°</div>
              </div>
              <div>
                <div className="text-text-tertiary">FL</div>
                <div className="text-green-400 font-mono">{latest.rideHeightFL.toFixed(0)} mm</div>
              </div>
              <div>
                <div className="text-text-tertiary">FR</div>
                <div className="text-green-400 font-mono">{latest.rideHeightFR.toFixed(0)} mm</div>
              </div>
              <div>
                <div className="text-text-tertiary">RL</div>
                <div className="text-red-400 font-mono">{latest.rideHeightRL.toFixed(0)} mm</div>
              </div>
              <div>
                <div className="text-text-tertiary">RR</div>
                <div className="text-red-400 font-mono">{latest.rideHeightRR.toFixed(0)} mm</div>
              </div>
            </div>
          )}
        </div>
      )}
    </FocusableWidget>
  );
};

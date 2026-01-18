// widgets/lmu/LMULapTimingWidget.tsx
import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';
import { FocusableWidget } from '../../components/FocusableWidget';

export const LMULapTimingWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [currentLap, setCurrentLap] = useState(0);
  const [lastLapTime, setLastLapTime] = useState(0);
  const [bestLapTime, setBestLapTime] = useState(0);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      setCurrentLap(telemetry.summary.Lap || 0);
      // LMU REST API returns -1 for invalid lap times
      const lastLap = telemetry.summary.LapLastLapTime;
      const bestLap = telemetry.summary.LapBestLapTime;
      setLastLapTime(lastLap && lastLap > 0 ? lastLap : 0);
      setBestLapTime(bestLap && bestLap > 0 ? bestLap : 0);
    }
  }, [isConnected, telemetry]);

  const formatTime = (seconds: number) => {
    if (seconds === 0) return '--:--.---';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toFixed(3).padStart(6, '0')}`;
  };

  const getDeltaColor = () => {
    if (lastLapTime === 0 || bestLapTime === 0) return 'text-text-secondary';
    if (lastLapTime === bestLapTime) return 'text-green-500';
    if (lastLapTime < bestLapTime + 0.5) return 'text-yellow-500';
    return 'text-red-500';
  };

  const widgetInfo = `Lap ${currentLap}`;

  return (
    <FocusableWidget title="LAP TIMING" toggleKey="t" info={widgetInfo}>
      {() => (
        <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex flex-col">
          {/* Connection status */}
          <div className="absolute top-2 right-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
          </div>

          {/* Current Lap Number */}
          <div className="text-center mb-4">
            <div className="text-sm text-text-tertiary">LAP</div>
            <div className="text-4xl font-bold font-orbitron text-accent-primary">
              {currentLap}
            </div>
          </div>

          {/* Timing Grid */}
          <div className="flex-1 flex flex-col gap-3">
            {/* Last Lap Time */}
            <div className="bg-surface-3 rounded p-3">
              <div className="text-xs text-text-tertiary mb-1">LAST</div>
              <div className={`text-2xl font-bold font-mono ${getDeltaColor()}`}>
                {formatTime(lastLapTime)}
              </div>
            </div>

            {/* Best Lap Time */}
            <div className="bg-surface-3 rounded p-3">
              <div className="text-xs text-text-tertiary mb-1">BEST</div>
              <div className="text-2xl font-bold font-mono text-green-500">
                {formatTime(bestLapTime)}
              </div>
            </div>

            {/* Delta */}
            {lastLapTime && bestLapTime && lastLapTime !== bestLapTime && (
              <div className="text-center text-sm">
                <span className="text-text-tertiary">Δ </span>
                <span className={getDeltaColor()}>
                  +{(lastLapTime - bestLapTime).toFixed(3)}s
                </span>
              </div>
            )}
          </div>

          {!isConnected && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
              <span className="text-text-secondary text-sm">Waiting for LMU...</span>
            </div>
          )}
        </div>
      )}
    </FocusableWidget>
  );
};

export default LMULapTimingWidget;

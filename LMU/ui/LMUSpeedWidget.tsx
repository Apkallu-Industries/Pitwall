// widgets/lmu/LMUSpeedWidget.tsx
import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMUSpeedWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [speed, setSpeed] = useState(0);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      // Speed is already in km/h from telemetry server
      setSpeed(Math.round(telemetry.summary.Speed || 0));
    }
  }, [isConnected, telemetry]);

  return (
    <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex flex-col items-center justify-center">
      {/* Connection status indicator */}
      <div className="absolute top-2 right-2">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
      </div>

      {/* Speed display */}
      <div className="text-center">
        <div className="text-7xl font-bold font-orbitron text-accent-primary mb-2">
          {speed}
        </div>
        <div className="text-lg text-text-secondary font-semibold">
          km/h
        </div>
      </div>

      {/* Speed bar indicator */}
      <div className="w-full mt-4">
        <div className="h-2 bg-surface-3 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-green-500 via-yellow-500 to-red-500 transition-all duration-100"
            style={{ width: `${Math.min((speed / 300) * 100, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-text-tertiary mt-1">
          <span>0</span>
          <span>150</span>
          <span>300+</span>
        </div>
      </div>

      {!isConnected && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
          <span className="text-text-secondary text-sm">Waiting for LMU...</span>
        </div>
      )}
    </div>
  );
};

export default LMUSpeedWidget;

// widgets/lmu/LMUThrottleBrakeWidget.tsx
import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMUThrottleBrakeWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [throttle, setThrottle] = useState(0);
  const [brake, setBrake] = useState(0);
  const [clutch, setClutch] = useState(0);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      // Convert 0-1 range to 0-100 percentage
      setThrottle((telemetry.summary.Throttle || 0) * 100);
      setBrake((telemetry.summary.Brake || 0) * 100);
      setClutch((telemetry.summary.Clutch || 0) * 100);
    }
  }, [isConnected, telemetry]);

  return (
    <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex gap-3">
      {/* Connection status */}
      <div className="absolute top-2 right-2">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
      </div>

      {/* Throttle Bar */}
      <div className="flex-1 flex flex-col">
        <div className="text-center text-xs text-text-secondary font-semibold mb-2">
          THROTTLE
        </div>
        <div className="flex-1 bg-surface-3 rounded-lg relative overflow-hidden">
          <div
            className="absolute bottom-0 w-full bg-gradient-to-t from-green-500 to-green-400 transition-all duration-100"
            style={{ height: `${throttle}%` }}
          />
        </div>
        <div className="text-center text-xl font-bold font-orbitron text-green-500 mt-2">
          {Math.round(throttle)}%
        </div>
      </div>

      {/* Brake Bar */}
      <div className="flex-1 flex flex-col">
        <div className="text-center text-xs text-text-secondary font-semibold mb-2">
          BRAKE
        </div>
        <div className="flex-1 bg-surface-3 rounded-lg relative overflow-hidden">
          <div
            className="absolute bottom-0 w-full bg-gradient-to-t from-red-500 to-red-400 transition-all duration-100"
            style={{ height: `${brake}%` }}
          />
        </div>
        <div className="text-center text-xl font-bold font-orbitron text-red-500 mt-2">
          {Math.round(brake)}%
        </div>
      </div>

      {/* Clutch Bar */}
      <div className="flex-1 flex flex-col">
        <div className="text-center text-xs text-text-secondary font-semibold mb-2">
          CLUTCH
        </div>
        <div className="flex-1 bg-surface-3 rounded-lg relative overflow-hidden">
          <div
            className="absolute bottom-0 w-full bg-gradient-to-t from-blue-500 to-blue-400 transition-all duration-100"
            style={{ height: `${clutch}%` }}
          />
        </div>
        <div className="text-center text-xl font-bold font-orbitron text-blue-500 mt-2">
          {Math.round(clutch)}%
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

export default LMUThrottleBrakeWidget;

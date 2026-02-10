// widgets/lmu/LMUSteeringWidget.tsx
import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

export const LMUSteeringWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [steering, setSteering] = useState(0);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      // LMU steering range: -1 (full left) to +1 (full right)
      const steeringValue = telemetry.summary.Steering || 0;
      setSteering(steeringValue);
    }
  }, [isConnected, telemetry]);

  const steeringDegrees = Math.round(steering * 450); // 900° total rotation (450° each side)
  const steeringPercentage = ((steering + 1) / 2) * 100; // Convert -1..1 to 0..100

  return (
    <div className="h-full bg-surface-2 rounded-lg border border-border-color p-4 flex flex-col items-center justify-center">
      {/* Connection status */}
      <div className="absolute top-2 right-2">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'} animate-pulse`}></div>
      </div>

      {/* Title */}
      <div className="text-sm text-text-secondary font-semibold mb-4">
        STEERING ANGLE
      </div>

      {/* Steering wheel visualization */}
      <div className="relative w-32 h-32 mb-4">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {/* Outer ring */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-surface-3"
          />
          {/* Center hub */}
          <circle
            cx="50"
            cy="50"
            r="15"
            fill="currentColor"
            className="text-surface-3"
          />
          {/* Spoke indicating direction */}
          <line
            x1="50"
            y1="50"
            x2="50"
            y2="10"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            className="text-accent-primary transition-transform duration-100"
            style={{ transformOrigin: 'center', transform: `rotate(${steeringDegrees}deg)` }}
          />
        </svg>
      </div>

      {/* Angle display */}
      <div className="text-4xl font-bold font-orbitron text-accent-primary mb-2">
        {steeringDegrees > 0 ? '+' : ''}{steeringDegrees}°
      </div>

      {/* Direction bar */}
      <div className="w-full">
        <div className="h-2 bg-surface-3 rounded-full relative overflow-hidden">
          {/* Center mark */}
          <div className="absolute left-1/2 top-0 w-px h-full bg-text-tertiary" />
          {/* Position indicator */}
          <div
            className="absolute top-0 h-full w-1 bg-accent-primary transition-all duration-100"
            style={{ left: `calc(${steeringPercentage}% - 2px)` }}
          />
        </div>
        <div className="flex justify-between text-xs text-text-tertiary mt-1">
          <span>L</span>
          <span>CENTER</span>
          <span>R</span>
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

export default LMUSteeringWidget;

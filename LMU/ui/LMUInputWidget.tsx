/**
 * @file LMUInputWidget.tsx
 * @description LMU-native driver input widget
 * Shows throttle, brake, steering - uses WebSocket telemetry feed
 * NOTE: Input values require UDP plugin to send data
 * 
 * @author Apkallu Industries
 * @created 2025-11-04
 */

import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface LMUInputData {
  throttle: number;  // 0.0 to 1.0
  brake: number;     // 0.0 to 1.0
  steering: number;  // -1.0 to 1.0
  clutch: number;    // 0.0 to 1.0
}

export const LMUInputWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [input, setInput] = useState<LMUInputData | null>(null);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      // Input values will be 0 until UDP plugin sends data
      setInput({
        throttle: telemetry.summary.Throttle ?? 0,
        brake: telemetry.summary.Brake ?? 0,
        steering: telemetry.summary.Steering ?? 0,
        clutch: telemetry.summary.Clutch ?? 0,
      });
    }
  }, [isConnected, telemetry]);

  if (!isConnected || !input) {
    return (
      <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
        <h3 className="text-lg font-orbitron text-text-secondary mb-2">Driver Input</h3>
        <div className="text-center text-text-muted py-4">
          No LMU session active
        </div>
      </div>
    );
  }

  const throttlePercent = input.throttle * 100;
  const brakePercent = input.brake * 100;
  const clutchPercent = input.clutch * 100;
  const steeringPercent = ((input.steering + 1) / 2) * 100; // Convert -1..1 to 0..100

  return (
    <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
      <h3 className="text-lg font-orbitron text-text-secondary mb-3">Driver Input</h3>
      
      <div className="space-y-4">
        {/* Throttle */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-text-muted uppercase tracking-wide">Throttle</span>
            <span className="text-sm font-orbitron text-green-400 font-semibold">
              {Math.round(throttlePercent)}%
            </span>
          </div>
          <div className="w-full bg-surface-2 rounded-full h-3 overflow-hidden">
            <div
              className="h-full bg-green-500 transition-all duration-100"
              style={{ width: `${throttlePercent}%` }}
            />
          </div>
        </div>

        {/* Brake */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-text-muted uppercase tracking-wide">Brake</span>
            <span className="text-sm font-orbitron text-red-400 font-semibold">
              {Math.round(brakePercent)}%
            </span>
          </div>
          <div className="w-full bg-surface-2 rounded-full h-3 overflow-hidden">
            <div
              className="h-full bg-red-500 transition-all duration-100"
              style={{ width: `${brakePercent}%` }}
            />
          </div>
        </div>

        {/* Steering */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-text-muted uppercase tracking-wide">Steering</span>
            <span className="text-sm font-orbitron text-blue-400 font-semibold">
              {input.steering > 0 ? 'R' : input.steering < 0 ? 'L' : 'C'} {Math.abs(Math.round(input.steering * 100))}%
            </span>
          </div>
          <div className="relative w-full bg-surface-2 rounded-full h-3 overflow-hidden">
            {/* Center line */}
            <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-text-muted opacity-30" />
            {/* Steering indicator */}
            <div
              className="absolute top-0 bottom-0 w-1 bg-blue-500 transition-all duration-100"
              style={{ left: `${steeringPercent}%`, transform: 'translateX(-50%)' }}
            />
          </div>
        </div>

        {/* Clutch */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-text-muted uppercase tracking-wide">Clutch</span>
            <span className="text-sm font-orbitron text-yellow-400 font-semibold">
              {Math.round(clutchPercent)}%
            </span>
          </div>
          <div className="w-full bg-surface-2 rounded-full h-3 overflow-hidden">
            <div
              className="h-full bg-yellow-500 transition-all duration-100"
              style={{ width: `${clutchPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default LMUInputWidget;

/**
 * @file LMUPitStatusWidget.tsx
 * @description LMU-native pit status widget
 * Shows pit state, limiter, pit count - uses WebSocket telemetry feed
 * 
 * @author Apkallu Industries
 * @created 2025-11-04
 */

import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface LMUPitData {
  inGarageStall: boolean;
  inPitLane: boolean;
  pitLimiter: boolean;
  numPitstops: number;
}

export const LMUPitStatusWidget: React.FC = () => {
  const { telemetry, pitStatus, isConnected } = useLMUWebSocket();
  const [pit, setPit] = useState<LMUPitData | null>(null);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      setPit({
        inGarageStall: telemetry.summary.InGarageStall ?? false,
        inPitLane: telemetry.summary.InPits ?? false,
        pitLimiter: telemetry.summary.SpeedLimiter ?? false,
        numPitstops: telemetry.summary.NumPitstops ?? 0,
      });
    }
  }, [isConnected, telemetry, pitStatus]);

  if (!isConnected || !pit) {
    return (
      <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
        <h3 className="text-lg font-orbitron text-text-secondary mb-2">Pit Status</h3>
        <div className="text-center text-text-muted py-4">
          No LMU session active
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
      <h3 className="text-lg font-orbitron text-text-secondary mb-3">Pit Status</h3>
      
      {/* Pit State Indicators */}
      <div className="space-y-3 mb-4">
        {/* In Garage */}
        <div className="flex items-center justify-between p-2 bg-surface-2 rounded">
          <span className="text-sm text-text-muted uppercase tracking-wide">In Garage</span>
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${pit.inGarageStall ? 'bg-yellow-500 animate-pulse' : 'bg-gray-600'}`} />
            <span className={`text-sm font-orbitron font-semibold ${pit.inGarageStall ? 'text-yellow-400' : 'text-gray-500'}`}>
              {pit.inGarageStall ? 'YES' : 'NO'}
            </span>
          </div>
        </div>

        {/* In Pit Lane */}
        <div className="flex items-center justify-between p-2 bg-surface-2 rounded">
          <span className="text-sm text-text-muted uppercase tracking-wide">Pit Lane</span>
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${pit.inPitLane ? 'bg-blue-500 animate-pulse' : 'bg-gray-600'}`} />
            <span className={`text-sm font-orbitron font-semibold ${pit.inPitLane ? 'text-blue-400' : 'text-gray-500'}`}>
              {pit.inPitLane ? 'YES' : 'NO'}
            </span>
          </div>
        </div>

        {/* Pit Limiter */}
        <div className="flex items-center justify-between p-2 bg-surface-2 rounded">
          <span className="text-sm text-text-muted uppercase tracking-wide">Limiter</span>
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${pit.pitLimiter ? 'bg-red-500 animate-pulse' : 'bg-gray-600'}`} />
            <span className={`text-sm font-orbitron font-semibold ${pit.pitLimiter ? 'text-red-400' : 'text-gray-500'}`}>
              {pit.pitLimiter ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>
      </div>

      {/* Pitstop Count */}
      <div className="bg-surface-2 p-3 rounded-lg text-center">
        <div className="text-xs text-text-muted uppercase tracking-wide mb-1">Total Pitstops</div>
        <div className="text-3xl font-orbitron font-bold text-accent-gold">
          {pit.numPitstops}
        </div>
      </div>

      {/* Alert */}
      {pit.inPitLane && (
        <div className="mt-3 p-2 bg-yellow-500/20 border border-yellow-500/50 rounded text-center">
          <span className="text-xs font-semibold text-yellow-400 uppercase tracking-wide">
            ⚠️ IN PIT LANE
          </span>
        </div>
      )}
    </div>
  );
};

export default LMUPitStatusWidget;

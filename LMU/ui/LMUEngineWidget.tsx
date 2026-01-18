/**
 * @file LMUEngineWidget.tsx
 * @description LMU-native engine telemetry widget
 * Shows speed, RPM, gear - uses WebSocket telemetry feed
 * NOTE: RPM and Gear require UDP plugin to send data
 * 
 * @author Apkallu Industries
 * @created 2025-11-04
 */

import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface LMUEngineData {
  speed: number;       // km/h
  rpm: number;
  gear: number;
  maxRpm: number;
}

export const LMUEngineWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [engine, setEngine] = useState<LMUEngineData | null>(null);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      setEngine({
        speed: telemetry.summary.Speed ?? 0, // Already in km/h
        rpm: telemetry.summary.RPM ?? 0,     // Will be 0 until UDP active
        gear: telemetry.summary.Gear ?? 0,   // Will be 0 until UDP active
        maxRpm: 8000, // Default, not available in REST API
      });
    }
  }, [isConnected, telemetry]);

  if (!isConnected || !engine) {
    return (
      <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
        <h3 className="text-lg font-orbitron text-text-secondary mb-2">Engine</h3>
        <div className="text-center text-text-muted py-4">
          No LMU session active
        </div>
      </div>
    );
  }

  const rpmPercent = engine.maxRpm > 0 ? (engine.rpm / engine.maxRpm) * 100 : 0;
  const rpmColor = rpmPercent > 90 ? 'text-red-400' : rpmPercent > 75 ? 'text-yellow-400' : 'text-green-400';

  return (
    <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
      <h3 className="text-lg font-orbitron text-text-secondary mb-3">Engine</h3>
      
      <div className="grid grid-cols-3 gap-4">
        {/* Speed */}
        <div className="text-center">
          <div className="text-xs text-text-muted uppercase tracking-wide mb-1">Speed</div>
          <div className="text-3xl font-orbitron font-bold text-accent-gold">
            {Math.round(engine.speed)}
          </div>
          <div className="text-xs text-text-muted mt-1">km/h</div>
        </div>

        {/* RPM */}
        <div className="text-center">
          <div className="text-xs text-text-muted uppercase tracking-wide mb-1">RPM</div>
          <div className={`text-3xl font-orbitron font-bold ${rpmColor}`}>
            {Math.round(engine.rpm)}
          </div>
          <div className="text-xs text-text-muted mt-1">
            {Math.round(rpmPercent)}%
          </div>
        </div>

        {/* Gear */}
        <div className="text-center">
          <div className="text-xs text-text-muted uppercase tracking-wide mb-1">Gear</div>
          <div className="text-3xl font-orbitron font-bold text-text-primary">
            {engine.gear === 0 ? 'N' : engine.gear === -1 ? 'R' : engine.gear}
          </div>
          <div className="text-xs text-text-muted mt-1">&nbsp;</div>
        </div>
      </div>

      {/* RPM Bar */}
      <div className="mt-4">
        <div className="w-full bg-surface-2 rounded-full h-2 overflow-hidden">
          <div
            className={`h-full transition-all duration-100 ${
              rpmPercent > 90 ? 'bg-red-500' : rpmPercent > 75 ? 'bg-yellow-500' : 'bg-green-500'
            }`}
            style={{ width: `${Math.min(rpmPercent, 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export default LMUEngineWidget;

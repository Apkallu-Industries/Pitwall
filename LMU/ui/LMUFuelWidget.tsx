/**
 * @file LMUFuelWidget.tsx
 * @description LMU-native fuel management widget
 * Shows fuel %, litres, laps remaining - uses WebSocket telemetry feed
 * 
 * @author Apkallu Industries
 * @created 2025-11-04
 */

import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface LMUFuelData {
  fuelFraction: number;        // 0.0 to 1.0
  fuelLitres: number;
  fuelCapacity: number;
  fuelLapsRemaining: number;
  fuelUsedLastLap: number;
}

export const LMUFuelWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [fuel, setFuel] = useState<LMUFuelData | null>(null);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      const fuelFrac = telemetry.summary.Fuel ?? 0;
      const capacity = 100; // Default capacity, LMU REST doesn't provide this
      setFuel({
        fuelFraction: fuelFrac,
        fuelLitres: fuelFrac * capacity,
        fuelCapacity: capacity,
        fuelLapsRemaining: 0, // Not available in REST API
        fuelUsedLastLap: 0,   // Not available in REST API
      });
    }
  }, [isConnected, telemetry]);

  if (!isConnected || !fuel) {
    return (
      <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
        <h3 className="text-lg font-orbitron text-text-secondary mb-2">Fuel</h3>
        <div className="text-center text-text-muted py-4">
          No LMU session active
        </div>
      </div>
    );
  }

  const fuelPercent = fuel.fuelFraction * 100;
  const fuelColor = fuelPercent < 10 ? 'text-red-400' : fuelPercent < 25 ? 'text-yellow-400' : 'text-green-400';
  const barColor = fuelPercent < 10 ? 'bg-red-500' : fuelPercent < 25 ? 'bg-yellow-500' : 'bg-green-500';

  return (
    <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
      <h3 className="text-lg font-orbitron text-text-secondary mb-3">Fuel</h3>
      
      {/* Fuel Percentage */}
      <div className="text-center mb-4">
        <div className={`text-5xl font-orbitron font-bold ${fuelColor}`}>
          {fuelPercent.toFixed(1)}%
        </div>
        <div className="text-sm text-text-muted mt-1">
          {fuel.fuelLitres.toFixed(1)}L / {fuel.fuelCapacity.toFixed(1)}L
        </div>
      </div>

      {/* Fuel Bar */}
      <div className="mb-4">
        <div className="w-full bg-surface-2 rounded-full h-4 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${barColor}`}
            style={{ width: `${Math.min(fuelPercent, 100)}%` }}
          />
        </div>
      </div>

      {/* Fuel Stats */}
      <div className="grid grid-cols-2 gap-3">
        {/* Laps Remaining */}
        <div className="bg-surface-2 p-3 rounded-lg">
          <div className="text-xs text-text-muted uppercase tracking-wide mb-1">Laps Left</div>
          <div className={`text-2xl font-orbitron font-bold ${fuelColor}`}>
            {fuel.fuelLapsRemaining > 0 ? fuel.fuelLapsRemaining.toFixed(1) : '—'}
          </div>
        </div>

        {/* Fuel Usage */}
        <div className="bg-surface-2 p-3 rounded-lg">
          <div className="text-xs text-text-muted uppercase tracking-wide mb-1">Per Lap</div>
          <div className="text-2xl font-orbitron font-bold text-text-primary">
            {fuel.fuelUsedLastLap > 0 ? fuel.fuelUsedLastLap.toFixed(2) : '—'}L
          </div>
        </div>
      </div>

      {/* Warning */}
      {fuelPercent < 10 && (
        <div className="mt-3 p-2 bg-red-500/20 border border-red-500/50 rounded text-center">
          <span className="text-xs font-semibold text-red-400 uppercase tracking-wide">
            ⚠️ LOW FUEL
          </span>
        </div>
      )}
    </div>
  );
};

export default LMUFuelWidget;

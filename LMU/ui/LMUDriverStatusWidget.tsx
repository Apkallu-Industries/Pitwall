/**
 * @file LMUDriverStatusWidget.tsx
 * @description LMU-native driver status widget
 * Shows driver name, car, position - uses WebSocket telemetry feed
 * 
 * @author Apkallu Industries
 * @created 2025-11-04
 */

import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface LMUDriverData {
  driverName: string;
  vehicleName: string;
  position: number;
  className: string;
  classPosition: number;
  lapsCompleted: number;
}

export const LMUDriverStatusWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [driver, setDriver] = useState<LMUDriverData | null>(null);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      setDriver({
        driverName: telemetry.summary.DriverName || 'Unknown Driver',
        vehicleName: telemetry.summary.VehicleName || 'Unknown Car',
        position: telemetry.summary.Place ?? 0,
        className: telemetry.summary.VehicleClass || 'Unknown Class',
        classPosition: telemetry.summary.Place ?? 0, // LMU REST doesn't provide separate class position
        lapsCompleted: telemetry.summary.Lap ?? 0,
      });
    }
  }, [isConnected, telemetry]);

  if (!isConnected || !driver) {
    return (
      <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
        <h3 className="text-lg font-orbitron text-text-secondary mb-2">Driver Status</h3>
        <div className="text-center text-text-muted py-4">
          No LMU session active
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
      <h3 className="text-lg font-orbitron text-text-secondary mb-3">Driver Status</h3>
      
      <div className="space-y-3">
        {/* Driver Name */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-muted uppercase tracking-wide">Driver</span>
          <span className="text-base font-orbitron text-text-primary font-semibold">
            {driver.driverName}
          </span>
        </div>

        {/* Car */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-muted uppercase tracking-wide">Car</span>
          <span className="text-base font-orbitron text-text-primary">
            {driver.vehicleName}
          </span>
        </div>

        {/* Position */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-muted uppercase tracking-wide">Position</span>
          <span className="text-2xl font-orbitron font-bold text-accent-gold">
            P{driver.position}
          </span>
        </div>

        {/* Class Position */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-muted uppercase tracking-wide">Class</span>
          <span className="text-base font-orbitron text-text-primary">
            {driver.className} (P{driver.classPosition})
          </span>
        </div>

        {/* Laps Completed */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-muted uppercase tracking-wide">Lap</span>
          <span className="text-xl font-orbitron text-text-primary font-semibold">
            {driver.lapsCompleted}
          </span>
        </div>
      </div>

      {/* Connection indicator */}
      <div className="mt-3 pt-3 border-t border-border-color">
        <div className="flex items-center justify-center gap-2 text-xs text-green-400">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
          <span>LMU Connected</span>
        </div>
      </div>
    </div>
  );
};

export default LMUDriverStatusWidget;

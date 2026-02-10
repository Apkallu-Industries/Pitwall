// widgets/lmu/LiveStandingsWidget.tsx
// Live standings widget powered by LMU Tools native WebSocket data
// Displays real-time driver positions, gaps, lap times, and pit status
// Supports driver selection for battle/comparison analysis

import React, { useMemo } from 'react';
import { useLMUToolsWebSocket, type LMUToolsDriver } from '../../hooks/useLMUToolsWebSocket';
import { FocusableWidget } from '../../components/FocusableWidget';

interface LiveStandingsWidgetProps {
  classFilter?: string; // Filter by car class (e.g., "GT3", "LMP2")
  highlightPlayer?: boolean;
  showGapToLeader?: boolean;
  maxDrivers?: number;
  enableDriverSelection?: boolean; // Enable click-to-select for battle analysis
}

export function LiveStandingsWidget({
  classFilter,
  highlightPlayer = true,
  showGapToLeader = true,
  maxDrivers = 30,
  enableDriverSelection = false,
}: LiveStandingsWidgetProps) {
  const { drivers, sessionInfo, isConnected, playerDriver } = useLMUToolsWebSocket();

  // Handler for driver row click (optional feature)
  const handleDriverClick = enableDriverSelection ? (driver: LMUToolsDriver) => {
    // This will be implemented when wrapped in DriverSelectionProvider
    console.log('[LiveStandingsWidget] Driver clicked:', driver.driverName);
    // To enable selection, wrap widget in DriverSelectionProvider and use useDriverSelection hook
  } : undefined;

  // Filter and limit drivers
  const filteredDrivers = useMemo(() => {
    let result = drivers;

    // Filter by class if specified
    if (classFilter) {
      result = result.filter(d => d.carClass === classFilter);
    }

    // Limit number of drivers
    return result.slice(0, maxDrivers);
  }, [drivers, classFilter, maxDrivers]);

  // Format lap time (milliseconds to MM:SS.mmm)
  const formatLapTime = (ms: number | null | undefined): string => {
    if (!ms || ms <= 0) return '--:--:---';
    const totalSeconds = ms / 1000;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toFixed(3).padStart(6, '0')}`;
  };

  // Format gap (could be lap-based or time-based)
  const formatGap = (driver: LMUToolsDriver): string => {
    if (driver.position === 1) return 'Leader';
    
    if (showGapToLeader) {
      return driver.gapToLeader || '--';
    }
    
    return driver.gap || '--';
  };

  // Build info string for widget header
  const widgetInfo = `${filteredDrivers.length} cars${classFilter ? ` • ${classFilter}` : ''}`;

  if (!isConnected) {
    return (
      <FocusableWidget title="LIVE STANDINGS" toggleKey="s" info={widgetInfo}>
        {() => (
          <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
              <h3 className="text-sm font-semibold text-gray-300">Waiting for connection</h3>
            </div>
            <p className="text-xs text-gray-500">
              Waiting for LMU Tools connection...
            </p>
          </div>
        )}
      </FocusableWidget>
    );
  }

  if (filteredDrivers.length === 0) {
    return (
      <FocusableWidget title="LIVE STANDINGS" toggleKey="s" info={widgetInfo}>
        {() => (
          <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <h3 className="text-sm font-semibold text-gray-300">No drivers</h3>
            </div>
            <p className="text-xs text-gray-500">
              No drivers found {classFilter ? `in class ${classFilter}` : ''}
            </p>
          </div>
        )}
      </FocusableWidget>
    );
  }

  return (
    <FocusableWidget title="LIVE STANDINGS" toggleKey="s" info={widgetInfo}>
      {() => (
        <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <h3 className="text-sm font-semibold text-gray-300">
                Live Standings
                {classFilter && <span className="ml-2 text-xs text-blue-400">({classFilter})</span>}
              </h3>
            </div>
            
            {sessionInfo && (
              <div className="text-xs text-gray-500">
                {sessionInfo.session}
                {sessionInfo.safetyCarActive && (
                  <span className="ml-2 text-yellow-400 font-bold">🚗 SC</span>
                )}
                {sessionInfo.code80Active && (
                  <span className="ml-2 text-yellow-400 font-bold">⚠️ FCY</span>
                )}
              </div>
            )}
          </div>

          {/* Standings Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-gray-500 border-b border-gray-700">
                  <th className="text-left py-1 px-2">P</th>
                  <th className="text-left py-1 px-2">Driver</th>
                  <th className="text-left py-1 px-2">Car</th>
                  <th className="text-right py-1 px-2">Lap</th>
                  <th className="text-right py-1 px-2">Gap</th>
                  <th className="text-right py-1 px-2">Best</th>
                  <th className="text-right py-1 px-2">Last</th>
                  <th className="text-center py-1 px-2">Pit</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrivers.map((driver) => {
                  const isPlayer = highlightPlayer && driver.isPlayer;
                  const isInPit = driver.pitState && driver.pitState !== 'None';
                  
                  return (
                    <tr
                      key={`${driver.position}-${driver.driverName}`}
                      onClick={() => handleDriverClick?.(driver)}
                      className={`
                        border-b border-gray-700/50 
                        ${isPlayer ? 'bg-blue-900/30 font-semibold' : ''}
                        ${enableDriverSelection ? 'cursor-pointer hover:bg-gray-600/50' : 'hover:bg-gray-700/50'}
                        transition-colors
                      `}
                      title={enableDriverSelection ? 'Click to select for comparison' : undefined}
                    >
                      {/* Position */}
                      <td className="py-1 px-2">
                        <span className={`
                          inline-flex items-center justify-center w-6 h-6 rounded
                          ${driver.position === 1 ? 'bg-yellow-500 text-black font-bold' : ''}
                          ${driver.position === 2 ? 'bg-gray-400 text-black font-bold' : ''}
                          ${driver.position === 3 ? 'bg-orange-700 text-white font-bold' : ''}
                          ${driver.position > 3 ? 'text-gray-300' : ''}
                        `}>
                          {driver.position}
                        </span>
                      </td>

                      {/* Driver Name */}
                      <td className="py-1 px-2 text-gray-200">
                        {driver.driverName}
                        {isPlayer && <span className="ml-1 text-blue-400">★</span>}
                      </td>

                      {/* Car */}
                      <td className="py-1 px-2 text-gray-400 truncate max-w-[120px]">
                        {driver.vehicleName}
                      </td>

                      {/* Lap Number */}
                      <td className="py-1 px-2 text-right text-gray-300">
                        {driver.lapNumber}
                      </td>

                      {/* Gap */}
                      <td className="py-1 px-2 text-right text-gray-400">
                        {formatGap(driver)}
                      </td>

                      {/* Best Lap Time */}
                      <td className="py-1 px-2 text-right text-green-400 font-mono">
                        {formatLapTime(driver.bestLapTime)}
                      </td>

                      {/* Last Lap Time */}
                      <td className="py-1 px-2 text-right text-gray-300 font-mono">
                        {formatLapTime(driver.lastLapTime)}
                      </td>

                      {/* Pit Status */}
                      <td className="py-1 px-2 text-center">
                        {isInPit && (
                          <span className="inline-flex items-center justify-center w-6 h-6 bg-orange-500 text-white text-xs font-bold rounded">
                            P
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Player Summary (if in standings) */}
          {playerDriver && (
            <div className="mt-3 pt-3 border-t border-gray-700">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">Your Position:</span>
                <span className="text-blue-400 font-semibold">
                  P{playerDriver.position} / {drivers.length}
                </span>
              </div>
              {playerDriver.lapsLed > 0 && (
                <div className="flex items-center justify-between text-xs mt-1">
                  <span className="text-gray-400">Laps Led:</span>
                  <span className="text-yellow-400 font-semibold">
                    {playerDriver.lapsLed}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FocusableWidget>
  );
}

// widgets/lmu/BattleBoxWidget.tsx
// Head-to-head driver comparison widget
// Shows real-time gap, lap times, and position delta between two drivers
// Consumes DriverSelectionContext for interactive driver picking

import React, { useMemo } from 'react';
import { useDriverSelection } from '../../contexts/DriverSelectionContext';
import { useLMUToolsWebSocket } from '../../hooks/useLMUToolsWebSocket';

export function BattleBoxWidget() {
  const {
    primaryDriver,
    secondaryDriver,
    selectionMode,
    setSelectionMode,
    clearSelection,
    swapDrivers,
  } = useDriverSelection();

  const { drivers } = useLMUToolsWebSocket();

  // Find full driver data for selected drivers
  const primaryData = useMemo(() => {
    if (!primaryDriver) return null;
    return drivers.find(d => d.driverName === primaryDriver.driverName);
  }, [drivers, primaryDriver]);

  const secondaryData = useMemo(() => {
    if (!secondaryDriver) return null;
    return drivers.find(d => d.driverName === secondaryDriver.driverName);
  }, [drivers, secondaryDriver]);

  // Calculate delta metrics
  const metrics = useMemo(() => {
    if (!primaryData || !secondaryData) return null;

    const positionDelta = secondaryData.position - primaryData.position;
    const timeDelta = secondaryData.timeBehindLeader - primaryData.timeBehindLeader;
    const lastLapDelta = (secondaryData.lastLapTime || 0) - (primaryData.lastLapTime || 0);
    const bestLapDelta = (secondaryData.bestLapTime || 0) - (primaryData.bestLapTime || 0);

    return {
      positionDelta,
      timeDelta,
      lastLapDelta,
      bestLapDelta,
      gap: Math.abs(timeDelta),
      leader: timeDelta < 0 ? 'secondary' : 'primary',
    };
  }, [primaryData, secondaryData]);

  // Format time delta (milliseconds to seconds with sign)
  const formatTimeDelta = (ms: number | null | undefined): string => {
    if (!ms || ms === 0) return '0.000s';
    const seconds = Math.abs(ms) / 1000;
    const sign = ms > 0 ? '+' : '-';
    return `${sign}${seconds.toFixed(3)}s`;
  };

  // Format lap time (milliseconds to MM:SS.mmm)
  const formatLapTime = (ms: number | null | undefined): string => {
    if (!ms || ms <= 0) return '--:--:---';
    const totalSeconds = ms / 1000;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toFixed(3).padStart(6, '0')}`;
  };

  // Empty state - no drivers selected
  if (!primaryDriver && !secondaryDriver) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-300">Battle Box</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectionMode(selectionMode === 'single' ? 'battle' : 'single')}
              className={`text-xs px-2 py-1 rounded transition-colors ${
                selectionMode === 'battle'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
              }`}
            >
              {selectionMode === 'battle' ? '⚔️ Battle Mode' : '👤 Single Mode'}
            </button>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center py-12 text-gray-500">
          <svg className="w-16 h-16 mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <p className="text-sm">Select drivers from standings to start comparison</p>
          <p className="text-xs mt-2 opacity-75">
            {selectionMode === 'battle' ? 'Click two drivers to compare' : 'Click a driver to analyze'}
          </p>
        </div>
      </div>
    );
  }

  // Single driver mode
  if (primaryDriver && !secondaryDriver) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-300">Driver Analysis</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectionMode('battle')}
              className="text-xs px-2 py-1 rounded bg-gray-700 text-gray-400 hover:bg-gray-600 transition-colors"
            >
              ⚔️ Battle Mode
            </button>
            <button
              onClick={clearSelection}
              className="text-xs px-2 py-1 rounded bg-red-900/30 text-red-400 hover:bg-red-900/50 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Single Driver Card */}
        <div className="bg-gray-900/50 p-4 rounded-lg border border-gray-700">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-lg font-bold text-white">{primaryDriver.driverName}</div>
              <div className="text-xs text-gray-400">{primaryDriver.vehicleName}</div>
            </div>
            <div className="text-2xl font-bold text-blue-400">P{primaryDriver.position}</div>
          </div>

          {primaryData && (
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="bg-gray-800/50 p-2 rounded">
                <div className="text-xs text-gray-500">Last Lap</div>
                <div className="text-sm font-mono text-gray-200">{formatLapTime(primaryData.lastLapTime)}</div>
              </div>
              <div className="bg-gray-800/50 p-2 rounded">
                <div className="text-xs text-gray-500">Best Lap</div>
                <div className="text-sm font-mono text-green-400">{formatLapTime(primaryData.bestLapTime)}</div>
              </div>
              <div className="bg-gray-800/50 p-2 rounded">
                <div className="text-xs text-gray-500">Gap to Leader</div>
                <div className="text-sm font-mono text-gray-200">{primaryData.gapToLeader}</div>
              </div>
              <div className="bg-gray-800/50 p-2 rounded">
                <div className="text-xs text-gray-500">Laps Led</div>
                <div className="text-sm font-mono text-yellow-400">{primaryData.lapsLed || 0}</div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-3 text-xs text-gray-500 text-center">
          Select another driver to enable battle comparison
        </div>
      </div>
    );
  }

  // Battle mode - both drivers selected
  return (
    <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-gray-300">⚔️ Battle Box</h3>
        <div className="flex items-center gap-2">
          <button
            onClick={swapDrivers}
            className="text-xs px-2 py-1 rounded bg-gray-700 text-gray-400 hover:bg-gray-600 transition-colors"
            title="Swap drivers"
          >
            ⇄
          </button>
          <button
            onClick={clearSelection}
            className="text-xs px-2 py-1 rounded bg-red-900/30 text-red-400 hover:bg-red-900/50 transition-colors"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Driver Comparison Cards */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        {/* Primary Driver */}
        <div className={`bg-gray-900/50 p-3 rounded-lg border ${
          metrics?.leader === 'primary' ? 'border-green-500' : 'border-gray-700'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-bold text-white truncate">{primaryDriver?.driverName}</div>
            <div className="text-lg font-bold text-blue-400">P{primaryDriver?.position}</div>
          </div>
          <div className="text-xs text-gray-400 truncate">{primaryDriver?.vehicleName}</div>
          {metrics?.leader === 'primary' && (
            <div className="mt-2 text-xs text-green-400 font-semibold">👑 Leading</div>
          )}
        </div>

        {/* Secondary Driver */}
        <div className={`bg-gray-900/50 p-3 rounded-lg border ${
          metrics?.leader === 'secondary' ? 'border-green-500' : 'border-gray-700'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-bold text-white truncate">{secondaryDriver?.driverName}</div>
            <div className="text-lg font-bold text-orange-400">P{secondaryDriver?.position}</div>
          </div>
          <div className="text-xs text-gray-400 truncate">{secondaryDriver?.vehicleName}</div>
          {metrics?.leader === 'secondary' && (
            <div className="mt-2 text-xs text-green-400 font-semibold">👑 Leading</div>
          )}
        </div>
      </div>

      {/* Delta Metrics */}
      {metrics && (
        <div className="space-y-2">
          {/* Gap */}
          <div className="bg-gray-900/50 p-3 rounded-lg">
            <div className="text-xs text-gray-500 mb-1">Time Gap</div>
            <div className="text-2xl font-mono font-bold text-center text-yellow-400">
              {formatTimeDelta(metrics.timeDelta)}
            </div>
            <div className="text-xs text-gray-500 text-center mt-1">
              ({Math.abs(metrics.positionDelta)} position{Math.abs(metrics.positionDelta) !== 1 ? 's' : ''})
            </div>
          </div>

          {/* Lap Time Comparison */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-gray-900/50 p-2 rounded">
              <div className="text-xs text-gray-500">Last Lap Δ</div>
              <div className={`text-sm font-mono ${
                metrics.lastLapDelta < 0 ? 'text-green-400' : 'text-red-400'
              }`}>
                {formatTimeDelta(metrics.lastLapDelta)}
              </div>
            </div>
            <div className="bg-gray-900/50 p-2 rounded">
              <div className="text-xs text-gray-500">Best Lap Δ</div>
              <div className={`text-sm font-mono ${
                metrics.bestLapDelta < 0 ? 'text-green-400' : 'text-red-400'
              }`}>
                {formatTimeDelta(metrics.bestLapDelta)}
              </div>
            </div>
          </div>

          {/* Detailed Stats */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-gray-900/50 p-2 rounded">
              <div className="text-gray-500">Last Lap</div>
              <div className="font-mono text-gray-200">{formatLapTime(primaryData?.lastLapTime)}</div>
              <div className="font-mono text-gray-400 mt-1">{formatLapTime(secondaryData?.lastLapTime)}</div>
            </div>
            <div className="bg-gray-900/50 p-2 rounded">
              <div className="text-gray-500">Best Lap</div>
              <div className="font-mono text-green-400">{formatLapTime(primaryData?.bestLapTime)}</div>
              <div className="font-mono text-green-300 mt-1">{formatLapTime(secondaryData?.bestLapTime)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

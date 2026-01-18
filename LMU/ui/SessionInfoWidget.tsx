// widgets/lmu/SessionInfoWidget.tsx
// Session information widget powered by LMU Tools native WebSocket data
// Displays session type, time remaining, track info, and flag status

import React from 'react';
import { useLMUToolsWebSocket } from '../../hooks/useLMUToolsWebSocket';

export function SessionInfoWidget() {
  const { sessionInfo, isConnected } = useLMUToolsWebSocket();

  // Format time remaining (seconds to MM:SS or HH:MM:SS)
  const formatTimeRemaining = (seconds: number | null | undefined): string => {
    if (!seconds || seconds <= 0) return '--:--';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isConnected) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
          <h3 className="text-sm font-semibold text-gray-300">Session Info</h3>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Waiting for LMU Tools connection...
        </p>
      </div>
    );
  }

  if (!sessionInfo) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          <h3 className="text-sm font-semibold text-gray-300">Session Info</h3>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          No active session
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <h3 className="text-sm font-semibold text-gray-300">Session Info</h3>
        </div>
        
        {/* Flag Status */}
        <div className="flex items-center gap-2">
          {sessionInfo.sessionHasGreenFlag && (
            <span className="text-xs bg-green-600 text-white px-2 py-1 rounded font-bold">
              🏁 GREEN
            </span>
          )}
          {sessionInfo.sessionHasRedFlag && (
            <span className="text-xs bg-red-600 text-white px-2 py-1 rounded font-bold animate-pulse">
              🚩 RED FLAG
            </span>
          )}
          {sessionInfo.safetyCarActive && (
            <span className="text-xs bg-yellow-500 text-black px-2 py-1 rounded font-bold">
              🚗 SAFETY CAR
            </span>
          )}
          {sessionInfo.code80Active && (
            <span className="text-xs bg-yellow-500 text-black px-2 py-1 rounded font-bold">
              ⚠️ FCY (CODE 80)
            </span>
          )}
        </div>
      </div>

      {/* Session Details Grid */}
      <div className="grid grid-cols-2 gap-4">
        {/* Session Type */}
        <div className="bg-gray-900/50 p-3 rounded">
          <div className="text-xs text-gray-500 mb-1">Session Type</div>
          <div className="text-lg font-bold text-blue-400">
            {sessionInfo.session}
          </div>
        </div>

        {/* Time/Laps Remaining */}
        <div className="bg-gray-900/50 p-3 rounded">
          <div className="text-xs text-gray-500 mb-1">
            {sessionInfo.isTimedSession ? 'Time Remaining' : 'Laps Remaining'}
          </div>
          <div className="text-lg font-bold text-green-400 font-mono">
            {sessionInfo.isTimedSession
              ? formatTimeRemaining(sessionInfo.sessionTimeRemaining)
              : sessionInfo.sessionLapsRemaining || '--'
            }
          </div>
        </div>

        {/* Track Name */}
        <div className="col-span-2 bg-gray-900/50 p-3 rounded">
          <div className="text-xs text-gray-500 mb-1">Track</div>
          <div className="text-sm font-semibold text-gray-200">
            {sessionInfo.trackName}
            {sessionInfo.trackConfig && (
              <span className="text-gray-400 ml-2">({sessionInfo.trackConfig})</span>
            )}
          </div>
        </div>

        {/* Air Temperature */}
        <div className="bg-gray-900/50 p-3 rounded">
          <div className="text-xs text-gray-500 mb-1">Air Temp</div>
          <div className="text-sm font-bold text-cyan-400">
            {sessionInfo.airTemp?.toFixed(1) || '--'}°C
          </div>
        </div>

        {/* Track Temperature */}
        <div className="bg-gray-900/50 p-3 rounded">
          <div className="text-xs text-gray-500 mb-1">Track Temp</div>
          <div className="text-sm font-bold text-orange-400">
            {sessionInfo.trackTemp?.toFixed(1) || '--'}°C
          </div>
        </div>
      </div>

      {/* Yellow Flag Sector Info */}
      {sessionInfo.yellowFlagState > 0 && (
        <div className="mt-3 p-2 bg-yellow-500/10 border border-yellow-500/30 rounded">
          <div className="flex items-center gap-2">
            <span className="text-yellow-400 text-lg">⚠️</span>
            <span className="text-xs text-yellow-400 font-semibold">
              Yellow Flag - Sector {sessionInfo.yellowFlagState}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

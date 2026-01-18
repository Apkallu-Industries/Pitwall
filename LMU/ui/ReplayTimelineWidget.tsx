// widgets/lmu/ReplayTimelineWidget.tsx
// Interactive replay timeline with coaching tips and segment markers
// CATH-003d: Includes health marker overlay for pipeline diagnostics
// Syncs with LMU Tools replayMetrics for scrubbing and playback control

import React, { useMemo } from 'react';
import { useReplayCoaching, SmartTipMode } from '../../contexts/ReplayCoachingContext';

export function ReplayTimelineWidget() {
  const {
    isReplayMode,
    isReplayActive,
    replayLength,
    currentReplayTime,
    playbackSpeed,
    coachingTips,
    segments,
    voiceEnabled,
    smartTipMode,
    isReplayPaused,
    setPlaybackSpeed,
    seekToTime,
    toggleVoice,
    setSmartTipMode,
    togglePlayPause,
    // Health Overlay (CATH-003d)
    healthMarkers,
    showHealthMarkers,
    toggleHealthMarkers,
    // Alert Overlay (CATH-003d extension)
    alertMarkers,
    showAlertMarkers,
    toggleAlertMarkers,
  } = useReplayCoaching();

  // Format time (milliseconds to MM:SS.mmm)
  const formatTime = (ms: number): string => {
    const totalSeconds = ms / 1000;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toFixed(1).padStart(4, '0')}`;
  };

  // Calculate timeline percentage
  const progressPercent = useMemo(() => {
    if (replayLength === 0) return 0;
    return (currentReplayTime / replayLength) * 100;
  }, [currentReplayTime, replayLength]);

  // Group tips by severity for visualization
  const tipMarkers = useMemo(() => {
    return coachingTips.map(tip => ({
      ...tip,
      position: (tip.timestamp / replayLength) * 100,
    }));
  }, [coachingTips, replayLength]);

  // Segment markers for timeline
  const segmentMarkers = useMemo(() => {
    return segments.map(seg => ({
      ...seg,
      startPosition: (seg.startTime / replayLength) * 100,
      endPosition: (seg.endTime / replayLength) * 100,
    }));
  }, [segments, replayLength]);

  // Health markers for timeline (CATH-003d)
  const healthMarkerPositions = useMemo(() => {
    if (!showHealthMarkers || replayLength === 0) return [];
    
    return healthMarkers.map(marker => ({
      ...marker,
      position: (marker.timestamp / replayLength) * 100,
    }));
  }, [healthMarkers, showHealthMarkers, replayLength]);

  // Alert markers for timeline (CATH-003d extension)
  const alertMarkerPositions = useMemo(() => {
    if (!showAlertMarkers || replayLength === 0) return [];
    
    return alertMarkers.map(marker => ({
      ...marker,
      position: (marker.timestamp / replayLength) * 100,
    }));
  }, [alertMarkers, showAlertMarkers, replayLength]);

  // Handle timeline click to seek
  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percent = (clickX / rect.width) * 100;
    const targetTime = (percent / 100) * replayLength;
    
    seekToTime(targetTime);
  };

  // Playback speed presets
  const speedPresets = [0.25, 0.5, 1, 2, 4];

  if (!isReplayMode) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
          <h3 className="text-sm font-semibold text-gray-300">Replay Timeline</h3>
        </div>
        <div className="flex flex-col items-center justify-center py-8 text-gray-500">
          <svg className="w-12 h-12 mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm">No active replay</p>
          <p className="text-xs mt-2 opacity-75">Load a replay in LMU to start coaching mode</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isReplayActive ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`}></div>
          <h3 className="text-sm font-semibold text-gray-300">
            {isReplayActive ? '▶ Replay Active' : '⏸ Replay Paused'}
          </h3>
        </div>
        
        <div className="text-xs text-gray-400">
          {formatTime(currentReplayTime)} / {formatTime(replayLength)}
        </div>
      </div>

      {/* Timeline Bar */}
      <div className="mb-4">
        <div
          className="relative h-8 bg-gray-900 rounded-lg cursor-pointer overflow-hidden"
          onClick={handleTimelineClick}
        >
          {/* Segment Background Highlights */}
          {segmentMarkers.map((seg, idx) => (
            <div
              key={idx}
              className="absolute top-0 bottom-0 opacity-30"
              style={{
                left: `${seg.startPosition}%`,
                width: `${seg.endPosition - seg.startPosition}%`,
                backgroundColor: seg.highlightColor || '#3b82f6',
              }}
              title={seg.description}
            />
          ))}

          {/* Progress Bar */}
          <div
            className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-blue-600 to-blue-400"
            style={{ width: `${progressPercent}%` }}
          />

          {/* Coaching Tip Markers */}
          {tipMarkers.map((tip) => (
            <div
              key={tip.id}
              className="absolute top-0 bottom-0 w-1 hover:w-2 transition-all cursor-pointer"
              style={{
                left: `${tip.position}%`,
                backgroundColor:
                  tip.severity === 'critical' ? '#ef4444' :
                  tip.severity === 'warning' ? '#f59e0b' :
                  '#10b981',
              }}
              title={`${tip.category}: ${tip.message}`}
              onClick={(e) => {
                e.stopPropagation();
                seekToTime(tip.timestamp);
              }}
            >
              <div className="absolute -top-2 left-0 text-xs opacity-0 hover:opacity-100">
                {tip.icon || '📍'}
              </div>
            </div>
          ))}

          {/* Health Markers (CATH-003d) */}
          {healthMarkerPositions.map((marker) => (
            <div
              key={marker.id}
              className={`absolute top-0 bottom-0 w-0.5 cursor-pointer transition-all hover:w-1
                ${marker.severity === 'critical' ? 'bg-red-500' : 
                  marker.severity === 'warning' ? 'bg-amber-500' : 'bg-blue-400'}
                ${marker.backoffExhausted ? 'animate-pulse' : ''}
              `}
              style={{ left: `${marker.position}%` }}
              title={marker.tooltip}
              onClick={(e) => {
                e.stopPropagation();
                seekToTime(marker.timestamp);
              }}
            >
              {/* Top indicator dot */}
              <div className={`absolute -top-1 -left-0.5 w-1.5 h-1.5 rounded-full
                ${marker.severity === 'critical' ? 'bg-red-500' : 
                  marker.severity === 'warning' ? 'bg-amber-500' : 'bg-blue-400'}
              `}>
                {marker.backoffExhausted && (
                  <span className="absolute -top-3 -left-1 text-xs">⚡</span>
                )}
              </div>
            </div>
          ))}

          {/* Alert Markers (CATH-003d extension) - Diamond shape for ops alerts */}
          {alertMarkerPositions.map((marker) => {
            // Category-specific icons for differentiation
            const categoryIcons: Record<string, string> = {
              hardware: '🔧',
              software: '💻',
              network: '🌐',
              performance: '📊',
              user_error: '👤',
              sim_bug: '🐛',
            };
            const icon = categoryIcons[marker.category] || '⚠️';
            
            return (
              <div
                key={marker.id}
                className={`absolute top-1/2 -translate-y-1/2 cursor-pointer transition-all group
                  ${marker.status === 'resolved' ? 'opacity-50' : ''}
                  ${marker.status === 'false_positive' ? 'opacity-30' : ''}
                `}
                style={{ left: `${marker.position}%` }}
                title={marker.tooltip}
                onClick={(e) => {
                  e.stopPropagation();
                  seekToTime(marker.timestamp);
                }}
              >
                {/* Diamond-shaped marker */}
                <div className={`w-3 h-3 transform rotate-45 -ml-1.5 
                  ${marker.severity === 'critical' ? 'bg-red-600 ring-1 ring-red-400' : 
                    marker.severity === 'warning' ? 'bg-orange-500 ring-1 ring-orange-400' : 
                    'bg-cyan-500 ring-1 ring-cyan-400'}
                  ${marker.replayable ? 'ring-2 ring-white/30' : ''}
                  group-hover:scale-125 transition-transform
                `}>
                </div>
                {/* Floating icon above */}
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                  {icon}
                </span>
                {/* Bottom status dot for acknowledged alerts */}
                {marker.status === 'acknowledged' && (
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 bg-yellow-400 rounded-full" />
                )}
              </div>
            );
          })}

          {/* Current Time Indicator */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg"
            style={{ left: `${progressPercent}%` }}
          >
            <div className="absolute -top-1 -left-1.5 w-3 h-3 bg-white rounded-full shadow-lg" />
          </div>
        </div>

        {/* Segment Labels */}
        {segmentMarkers.length > 0 && (
          <div className="relative h-5 mt-1">
            {segmentMarkers.map((seg, idx) => (
              <div
                key={idx}
                className="absolute text-xs text-gray-400 truncate"
                style={{
                  left: `${seg.startPosition}%`,
                  maxWidth: `${seg.endPosition - seg.startPosition}%`,
                }}
              >
                {seg.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Playback Controls */}
      <div className="flex items-center justify-between">
        {/* Speed Control */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">Speed:</span>
          <div className="flex gap-1">
            {speedPresets.map(speed => (
              <button
                key={speed}
                onClick={() => setPlaybackSpeed(speed)}
                className={`text-xs px-2 py-1 rounded transition-colors ${
                  playbackSpeed === speed
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                }`}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Play/Pause Button */}
          <button
            onClick={togglePlayPause}
            className={`flex items-center gap-1 px-3 py-1 rounded text-xs transition-colors ${
              isReplayPaused
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
            title={isReplayPaused ? 'Resume replay (Spacebar)' : 'Pause replay (Spacebar)'}
          >
            {isReplayPaused ? (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            )}
            <span>{isReplayPaused ? 'Play' : 'Pause'}</span>
          </button>

          {/* Smart Tip Mode */}
          <button
            onClick={() => {
              const modes = [SmartTipMode.Off, SmartTipMode.AutoPause, SmartTipMode.HighlightsOnly];
              const currentIndex = modes.indexOf(smartTipMode);
              const nextMode = modes[(currentIndex + 1) % modes.length];
              setSmartTipMode(nextMode);
            }}
            className={`flex items-center gap-1 px-3 py-1 rounded text-xs transition-colors ${
              smartTipMode !== SmartTipMode.Off
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
            }`}
            title={`Smart Tip Mode: ${smartTipMode === SmartTipMode.Off ? 'Off' : smartTipMode === SmartTipMode.AutoPause ? 'Auto-Pause' : 'Highlights Only'} (Press T to cycle)`}
          >
            {smartTipMode === SmartTipMode.AutoPause ? '⏸️' : smartTipMode === SmartTipMode.HighlightsOnly ? '⚡' : '🎯'}
            <span className="text-xs">
              {smartTipMode === SmartTipMode.Off && 'Normal'}
              {smartTipMode === SmartTipMode.AutoPause && 'Auto-Pause'}
              {smartTipMode === SmartTipMode.HighlightsOnly && 'Highlights'}
            </span>
          </button>

          {/* Voice Toggle */}
          <button
            onClick={toggleVoice}
            className={`flex items-center gap-1 px-3 py-1 rounded text-xs transition-colors ${
              voiceEnabled
                ? 'bg-cyan-600 text-white hover:bg-cyan-700'
                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
            }`}
            title={voiceEnabled ? 'Voice coaching enabled - Click to mute' : 'Voice coaching disabled - Click to enable'}
          >
            {voiceEnabled ? (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM14.657 2.929a1 1 0 011.414 0A9.972 9.972 0 0119 10a9.972 9.972 0 01-2.929 7.071 1 1 0 01-1.414-1.414A7.971 7.971 0 0017 10c0-2.21-.894-4.208-2.343-5.657a1 1 0 010-1.414zm-2.829 2.828a1 1 0 011.415 0A5.983 5.983 0 0115 10a5.984 5.984 0 01-1.757 4.243 1 1 0 01-1.415-1.415A3.984 3.984 0 0013 10a3.983 3.983 0 00-1.172-2.828 1 1 0 010-1.415z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M9.383 3.076A1 1 0 0110 4v12a1 1 0 01-1.707.707L4.586 13H2a1 1 0 01-1-1V8a1 1 0 011-1h2.586l3.707-3.707a1 1 0 011.09-.217zM12.293 7.293a1 1 0 011.414 0L15 8.586l1.293-1.293a1 1 0 111.414 1.414L16.414 10l1.293 1.293a1 1 0 01-1.414 1.414L15 11.414l-1.293 1.293a1 1 0 01-1.414-1.414L13.586 10l-1.293-1.293a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            )}
            <span>{voiceEnabled ? 'Voice' : 'Muted'}</span>
          </button>

          {/* Health Markers Toggle (CATH-003d) */}
          <button
            onClick={toggleHealthMarkers}
            className={`flex items-center gap-1 px-3 py-1 rounded text-xs transition-colors ${
              showHealthMarkers
                ? 'bg-red-600/30 text-red-300 hover:bg-red-600/40 border border-red-500/50'
                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
            }`}
            title={showHealthMarkers ? 'Hide pipeline health markers' : 'Show pipeline health markers'}
          >
            🏥
            <span className="hidden sm:inline">
              {showHealthMarkers ? 'Health' : 'Health Off'}
            </span>
            {healthMarkers.length > 0 && showHealthMarkers && (
              <span className="ml-1 px-1.5 py-0.5 bg-red-600/50 rounded-full text-xs">
                {healthMarkers.length}
              </span>
            )}
          </button>

          {/* Alert Markers Toggle (CATH-003d extension) */}
          <button
            onClick={toggleAlertMarkers}
            className={`flex items-center gap-1 px-3 py-1 rounded text-xs transition-colors ${
              showAlertMarkers
                ? 'bg-orange-600/30 text-orange-300 hover:bg-orange-600/40 border border-orange-500/50'
                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
            }`}
            title={showAlertMarkers ? 'Hide ops alert markers' : 'Show ops alert markers'}
          >
            🚨
            <span className="hidden sm:inline">
              {showAlertMarkers ? 'Alerts' : 'Alerts Off'}
            </span>
            {alertMarkers.length > 0 && showAlertMarkers && (
              <span className="ml-1 px-1.5 py-0.5 bg-orange-600/50 rounded-full text-xs">
                {alertMarkers.length}
              </span>
            )}
          </button>

          {/* Coaching Tips Counter */}
          {coachingTips.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <svg className="w-4 h-4 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              {coachingTips.length} tip{coachingTips.length !== 1 ? 's' : ''}
            </div>
          )}
        </div>
      </div>

      {/* Coaching Tip Legend */}
      {tipMarkers.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-700">
          <div className="text-xs text-gray-500 mb-2">Coaching Tips:</div>
          <div className="flex gap-3 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-green-500 rounded"></div>
              <span className="text-gray-400">Info</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-yellow-500 rounded"></div>
              <span className="text-gray-400">Warning</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-red-500 rounded"></div>
              <span className="text-gray-400">Critical</span>
            </div>
          </div>
        </div>
      )}

      {/* Health Markers Legend (CATH-003d) */}
      {showHealthMarkers && healthMarkers.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-700">
          <div className="text-xs text-gray-500 mb-2">🏥 Pipeline Health:</div>
          <div className="flex gap-3 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-2 h-4 bg-blue-400 rounded-sm"></div>
              <span className="text-gray-400">Info</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-4 bg-amber-500 rounded-sm"></div>
              <span className="text-gray-400">Warning</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-4 bg-red-500 rounded-sm"></div>
              <span className="text-gray-400">Critical</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-4 bg-red-500 rounded-sm animate-pulse"></div>
              <span className="text-gray-400">⚡ Backoff</span>
            </div>
          </div>
        </div>
      )}

      {/* Alert Markers Legend (CATH-003d extension) */}
      {showAlertMarkers && alertMarkers.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-700">
          <div className="text-xs text-gray-500 mb-2">🚨 Ops Alerts:</div>
          <div className="flex flex-wrap gap-3 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-cyan-500 rotate-45 rounded-sm"></div>
              <span className="text-gray-400">Info</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-orange-500 rotate-45 rounded-sm"></div>
              <span className="text-gray-400">Warning</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-red-600 rotate-45 rounded-sm"></div>
              <span className="text-gray-400">Critical</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 bg-orange-500 rotate-45 rounded-sm ring-2 ring-white/30"></div>
              <span className="text-gray-400">🎬 Replayable</span>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts */}
      <div className="mt-3 pt-3 border-t border-gray-700">
        <div className="text-xs text-gray-500 mb-2">⌨️ Keyboard Shortcuts:</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-400">
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">Space</kbd> Play/Pause</div>
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">← →</kbd> Seek ±5s</div>
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">Shift+← →</kbd> Seek ±30s</div>
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">↑ ↓</kbd> Prev/Next Tip</div>
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">1-5</kbd> Speed (0.25x-4x)</div>
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">T</kbd> Cycle Smart Mode</div>
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">H</kbd> Next Highlight</div>
          <div><kbd className="px-1 py-0.5 bg-gray-800 rounded">Esc</kbd> Dismiss Tip</div>
        </div>
      </div>
    </div>
  );
}

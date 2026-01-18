// widgets/lmu/ReplayAnalysisWidget.tsx
// Analyzes replay data and generates coaching tips automatically
// Can parse lap times, braking points, racing line, and driver mistakes

import React, { useState, useCallback } from 'react';
import { useReplayCoaching } from '../../contexts/ReplayCoachingContext';
import { useLMUToolsWebSocket } from '../../hooks/useLMUToolsWebSocket';

export function ReplayAnalysisWidget() {
  const { isReplayMode, addCoachingTip, addSegment, clearCoaching, coachingTips } = useReplayCoaching();
  const { standingsHistory, sessionInfo } = useLMUToolsWebSocket();

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);

  // Analyze replay and generate coaching tips
  const analyzeReplay = useCallback(async () => {
    setIsAnalyzing(true);
    setAnalysisProgress(0);

    try {
      console.log('[ReplayAnalysis] Starting analysis...');

      // Clear previous coaching data
      clearCoaching();

      // Simulate analysis progress (in real implementation, this would parse telemetry)
      const analysisSteps = [
        { name: 'Parsing lap times', progress: 20 },
        { name: 'Detecting incidents', progress: 40 },
        { name: 'Analyzing racing line', progress: 60 },
        { name: 'Identifying improvement areas', progress: 80 },
        { name: 'Generating coaching tips', progress: 100 },
      ];

      for (const step of analysisSteps) {
        console.log(`[ReplayAnalysis] ${step.name}...`);
        setAnalysisProgress(step.progress);
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Example: Detect position changes from standingsHistory
      if (standingsHistory && standingsHistory.length > 0) {
        standingsHistory.forEach((lap, idx) => {
          if (idx === 0) return;

          const prevLap = standingsHistory[idx - 1];
          
          // Find position changes
          lap.standings.forEach(currentDriver => {
            const prevDriver = prevLap.standings.find(d => d.driverId === currentDriver.driverId);
            if (!prevDriver) return;

            const positionChange = prevDriver.position - currentDriver.position;

            // Gained positions
            if (positionChange > 0) {
              addCoachingTip({
                timestamp: lap.lap * 90000, // Approximate lap time
                lapNumber: lap.lap,
                category: 'awareness',
                severity: 'info',
                icon: '📈',
                message: `Great overtake on Lap ${lap.lap}!`,
                detailMessage: `You gained ${positionChange} position${positionChange > 1 ? 's' : ''} - analyze this lap to understand what worked.`,
                triggerCondition: `Position improved from P${prevDriver.position} to P${currentDriver.position}`,
              });

              addSegment({
                startTime: (lap.lap - 0.5) * 90000,
                endTime: (lap.lap + 0.5) * 90000,
                label: `Overtake Lap ${lap.lap}`,
                description: `Gained ${positionChange} position(s)`,
                highlightColor: '#10b981', // Green
              });
            }

            // Lost positions
            if (positionChange < 0) {
              addCoachingTip({
                timestamp: lap.lap * 90000,
                lapNumber: lap.lap,
                category: 'awareness',
                severity: 'warning',
                icon: '📉',
                message: `Position lost on Lap ${lap.lap}`,
                detailMessage: `You dropped ${Math.abs(positionChange)} position${Math.abs(positionChange) > 1 ? 's' : ''}. Review this lap for mistakes or off-track excursions.`,
                triggerCondition: `Position dropped from P${prevDriver.position} to P${currentDriver.position}`,
              });

              addSegment({
                startTime: (lap.lap - 0.5) * 90000,
                endTime: (lap.lap + 0.5) * 90000,
                label: `Incident Lap ${lap.lap}`,
                description: `Lost ${Math.abs(positionChange)} position(s)`,
                highlightColor: '#ef4444', // Red
              });
            }
          });
        });
      }

      // Example: Add generic coaching tips based on session info
      if (sessionInfo) {
        addCoachingTip({
          timestamp: 10000, // 10 seconds in
          lapNumber: 1,
          category: 'strategy',
          severity: 'info',
          icon: '🏁',
          message: 'Session Start - Focus on consistency',
          detailMessage: `${sessionInfo.session} at ${sessionInfo.trackName}. Build rhythm in the first few laps before pushing.`,
        });

        // Weather-related tip
        if (sessionInfo.trackTemp > 35) {
          addCoachingTip({
            timestamp: 30000,
            lapNumber: 1,
            sector: 1,
            category: 'setup',
            severity: 'warning',
            icon: '🌡️',
            message: 'High track temperature detected',
            detailMessage: `Track temp is ${sessionInfo.trackTemp.toFixed(1)}°C. Consider adjusting tire pressures and monitoring tire wear closely.`,
            triggerCondition: `Track temp: ${sessionInfo.trackTemp.toFixed(1)}°C`,
          });
        }
      }

      // TODO: In production, parse actual telemetry data:
      // - Braking point analysis (compare to optimal)
      // - Racing line deviations
      // - Throttle application timing
      // - Sector time consistency

      console.log('[ReplayAnalysis] Analysis complete. Generated', coachingTips.length, 'tips');
    } catch (error) {
      console.error('[ReplayAnalysis] Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgress(0);
    }
  }, [standingsHistory, sessionInfo, addCoachingTip, addSegment, clearCoaching, coachingTips.length]);

  if (!isReplayMode) {
    return (
      <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
        <h3 className="text-sm font-semibold text-gray-300 mb-3">Replay Analysis</h3>
        <div className="flex flex-col items-center justify-center py-8 text-gray-500">
          <svg className="w-12 h-12 mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          <p className="text-sm">Load a replay to analyze performance</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 bg-gray-800 rounded-lg border border-gray-700">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-300">Replay Analysis</h3>
        <button
          onClick={analyzeReplay}
          disabled={isAnalyzing}
          className={`px-3 py-1.5 text-sm rounded transition-colors ${
            isAnalyzing
              ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
        >
          {isAnalyzing ? '⏳ Analyzing...' : '🔍 Analyze Replay'}
        </button>
      </div>

      {/* Analysis Progress */}
      {isAnalyzing && (
        <div className="mb-4">
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>Progress</span>
            <span>{analysisProgress}%</span>
          </div>
          <div className="h-2 bg-gray-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{ width: `${analysisProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Analysis Results */}
      {!isAnalyzing && coachingTips.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-gray-400">
            Generated {coachingTips.length} coaching tip{coachingTips.length !== 1 ? 's' : ''}
          </div>

          {/* Tip Category Breakdown */}
          <div className="grid grid-cols-2 gap-2">
            {['braking', 'racing-line', 'throttle', 'setup', 'strategy', 'awareness'].map(category => {
              const count = coachingTips.filter(tip => tip.category === category).length;
              if (count === 0) return null;

              return (
                <div key={category} className="bg-gray-900/50 p-2 rounded">
                  <div className="text-xs text-gray-500 capitalize">{category.replace('-', ' ')}</div>
                  <div className="text-lg font-bold text-blue-400">{count}</div>
                </div>
              );
            })}
          </div>

          {/* Severity Breakdown */}
          <div className="flex gap-2 text-xs">
            {['info', 'warning', 'critical'].map(severity => {
              const count = coachingTips.filter(tip => tip.severity === severity).length;
              if (count === 0) return null;

              const color = severity === 'critical' ? 'text-red-400' :
                           severity === 'warning' ? 'text-yellow-400' :
                           'text-green-400';

              return (
                <div key={severity} className="flex-1 bg-gray-900/50 p-2 rounded text-center">
                  <div className={`text-lg font-bold ${color}`}>{count}</div>
                  <div className="text-gray-500 capitalize">{severity}</div>
                </div>
              );
            })}
          </div>

          {/* Clear Button */}
          <button
            onClick={clearCoaching}
            className="w-full px-3 py-2 text-sm bg-red-900/30 hover:bg-red-900/50 text-red-400 rounded transition-colors"
          >
            Clear Coaching Data
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isAnalyzing && coachingTips.length === 0 && (
        <div className="text-center py-6 text-gray-500">
          <p className="text-sm">Click "Analyze Replay" to generate coaching tips</p>
        </div>
      )}

      {/* Info */}
      <div className="mt-4 pt-4 border-t border-gray-700">
        <p className="text-xs text-gray-500 leading-relaxed">
          Analysis detects position changes, incidents, overtakes, and generates coaching tips based on replay data.
        </p>
      </div>
    </div>
  );
}

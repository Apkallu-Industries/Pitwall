// widgets/lmu/ReplayCoachingOverlay.tsx
// Floating coaching tip overlay that appears during replay playback
// Auto-dismisses or allows user interaction

import React, { useEffect } from 'react';
import { useReplayCoaching } from '../../contexts/ReplayCoachingContext';

export function ReplayCoachingOverlay() {
  const { activeCoachingTip, dismissCoachingTip } = useReplayCoaching();

  // Auto-dismiss after 8 seconds if not interacted with
  useEffect(() => {
    if (!activeCoachingTip) return;

    const timer = setTimeout(() => {
      dismissCoachingTip();
    }, 8000);

    return () => clearTimeout(timer);
  }, [activeCoachingTip, dismissCoachingTip]);

  if (!activeCoachingTip) return null;

  const getCategoryIcon = (category: string): string => {
    switch (category) {
      case 'braking': return '🛑';
      case 'racing-line': return '🏁';
      case 'throttle': return '⚡';
      case 'setup': return '🔧';
      case 'strategy': return '🧠';
      case 'awareness': return '👁️';
      default: return '💡';
    }
  };

  const getSeverityColor = (severity: string): string => {
    switch (severity) {
      case 'critical': return 'border-red-500 bg-red-900/90';
      case 'warning': return 'border-yellow-500 bg-yellow-900/90';
      case 'info': return 'border-green-500 bg-green-900/90';
      default: return 'border-blue-500 bg-blue-900/90';
    }
  };

  return (
    <div className="fixed top-20 right-6 z-50 max-w-md animate-slide-in-right">
      <div className={`rounded-lg border-2 ${getSeverityColor(activeCoachingTip.severity)} backdrop-blur-sm shadow-2xl`}>
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b border-gray-700/50">
          <div className="flex items-center gap-2">
            <span className="text-2xl">{activeCoachingTip.icon || getCategoryIcon(activeCoachingTip.category)}</span>
            <div>
              <div className="text-sm font-bold text-white capitalize">
                {activeCoachingTip.category.replace('-', ' ')}
              </div>
              <div className="text-xs text-gray-300">
                Lap {activeCoachingTip.lapNumber}
                {activeCoachingTip.sector && ` • Sector ${activeCoachingTip.sector}`}
              </div>
            </div>
          </div>
          
          <button
            onClick={dismissCoachingTip}
            className="text-gray-400 hover:text-white transition-colors"
            aria-label="Dismiss"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Message */}
        <div className="p-4">
          <p className="text-white font-semibold mb-2">
            {activeCoachingTip.message}
          </p>
          
          {activeCoachingTip.detailMessage && (
            <p className="text-sm text-gray-300 leading-relaxed">
              {activeCoachingTip.detailMessage}
            </p>
          )}

          {activeCoachingTip.triggerCondition && (
            <div className="mt-3 pt-3 border-t border-gray-700/50">
              <p className="text-xs text-gray-400">
                <span className="font-semibold">Detected:</span> {activeCoachingTip.triggerCondition}
              </p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 p-3 border-t border-gray-700/50 bg-black/30">
          <button
            onClick={dismissCoachingTip}
            className="flex-1 px-3 py-2 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded transition-colors"
          >
            Got it
          </button>
          <button
            onClick={() => {
              // TODO: Open detailed coaching modal
              console.log('[ReplayCoaching] Open detailed view for:', activeCoachingTip.id);
            }}
            className="px-3 py-2 text-sm bg-blue-600 hover:bg-blue-500 text-white rounded transition-colors"
          >
            Learn More
          </button>
        </div>

        {/* Progress bar (auto-dismiss indicator) */}
        <div className="h-1 bg-gray-800">
          <div 
            className="h-full bg-white/50 animate-progress-8s"
            style={{ animationName: 'shrink', animationDuration: '8s', animationTimingFunction: 'linear' }}
          />
        </div>
      </div>
    </div>
  );
}

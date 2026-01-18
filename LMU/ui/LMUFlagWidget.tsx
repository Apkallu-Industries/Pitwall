/**
 * @file LMUFlagWidget.tsx
 * @description LMU-native flag status widget
 * Shows current race flags - uses WebSocket telemetry feed
 * 
 * @author Apkallu Industries
 * @created 2025-11-04
 */

import React, { useState, useEffect } from 'react';
import { useLMUWebSocket } from '../../hooks/useLMUWebSocket';

interface LMUFlagData {
  flag: string;
  flagState: number;
}

export const LMUFlagWidget: React.FC = () => {
  const { telemetry, isConnected } = useLMUWebSocket();
  const [flag, setFlag] = useState<LMUFlagData | null>(null);

  useEffect(() => {
    if (isConnected && telemetry?.summary) {
      setFlag({
        flag: telemetry.summary.GamePhase || 'Green',
        flagState: telemetry.summary.YellowFlagState ?? 0,
      });
    }
  }, [isConnected, telemetry]);

  if (!isConnected || !flag) {
    return (
      <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
        <h3 className="text-lg font-orbitron text-text-secondary mb-2">Race Flags</h3>
        <div className="text-center text-text-muted py-4">
          No LMU session active
        </div>
      </div>
    );
  }

  // Map flag to color
  const getFlagColor = (flagName: string): string => {
    const lower = flagName.toLowerCase();
    if (lower.includes('green')) return 'text-green-400 bg-green-500/20 border-green-500/50';
    if (lower.includes('yellow')) return 'text-yellow-400 bg-yellow-500/20 border-yellow-500/50';
    if (lower.includes('blue')) return 'text-blue-400 bg-blue-500/20 border-blue-500/50';
    if (lower.includes('white')) return 'text-white bg-white/20 border-white/50';
    if (lower.includes('checkered') || lower.includes('chequered')) return 'text-gray-300 bg-gray-500/20 border-gray-500/50';
    if (lower.includes('black')) return 'text-gray-400 bg-gray-900/50 border-gray-700';
    if (lower.includes('red')) return 'text-red-400 bg-red-500/20 border-red-500/50';
    return 'text-text-primary bg-surface-2 border-border-color';
  };

  const getFlagEmoji = (flagName: string): string => {
    const lower = flagName.toLowerCase();
    if (lower.includes('green')) return '🟩';
    if (lower.includes('yellow')) return '🟨';
    if (lower.includes('blue')) return '🟦';
    if (lower.includes('white')) return '⬜';
    if (lower.includes('checkered') || lower.includes('chequered')) return '🏁';
    if (lower.includes('black')) return '⬛';
    if (lower.includes('red')) return '🟥';
    return '🚩';
  };

  const flagColorClass = getFlagColor(flag.flag);
  const flagEmoji = getFlagEmoji(flag.flag);

  return (
    <div className="bg-surface-1 p-4 rounded-lg border border-border-color">
      <h3 className="text-lg font-orbitron text-text-secondary mb-3">Race Flags</h3>
      
      {/* Current Flag */}
      <div className={`p-6 rounded-lg border ${flagColorClass} text-center transition-all duration-300`}>
        <div className="text-6xl mb-3">
          {flagEmoji}
        </div>
        <div className="text-3xl font-orbitron font-bold uppercase tracking-wide">
          {flag.flag}
        </div>
      </div>

      {/* Flag State */}
      <div className="mt-3 text-center text-xs text-text-muted">
        State: {flag.flagState}
      </div>
    </div>
  );
};

export default LMUFlagWidget;

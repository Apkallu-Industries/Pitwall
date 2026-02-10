/**
 * SessionTierSummary - Session achievement panel showing best tier reached
 * 
 * Displays the best lap tier achieved during the session along with 
 * tier threshold targets and delta to next tier.
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Trophy, Clock, Flag } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TierChalice } from '@/components/ui/TierChalice';

// Tier visual configurations
const TIER_CONFIG = {
  platinum: {
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/30',
    gradient: 'from-cyan-500/20 to-transparent',
    glow: 'shadow-[0_0_30px_rgba(34,211,238,0.3)]'
  },
  gold: {
    color: 'text-yellow-400',
    bgColor: 'bg-yellow-500/10',
    borderColor: 'border-yellow-500/30',
    gradient: 'from-yellow-500/20 to-transparent',
    glow: 'shadow-[0_0_20px_rgba(250,204,21,0.2)]'
  },
  silver: {
    color: 'text-zinc-300',
    bgColor: 'bg-zinc-400/10',
    borderColor: 'border-zinc-400/30',
    gradient: 'from-zinc-400/20 to-transparent',
    glow: ''
  },
  bronze: {
    color: 'text-orange-400',
    bgColor: 'bg-orange-500/10',
    borderColor: 'border-orange-500/30',
    gradient: 'from-orange-500/20 to-transparent',
    glow: ''
  },
  none: {
    color: 'text-zinc-500',
    bgColor: 'bg-white/5',
    borderColor: 'border-white/10',
    gradient: 'from-white/5 to-transparent',
    glow: ''
  }
};

/**
 * Format milliseconds to lap time string
 */
function formatLapTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
}

/**
 * SessionTierSummary Component
 * 
 * @param {Object} session - Current session data with bestLap
 * @param {Object} tierInfo - Result from getLapTimeTier
 * @param {Object} thresholds - Result from getTierThresholds
 * @param {Object} benchmark - The track/car benchmark being used
 */
export function SessionTierSummary({ 
  session, 
  tierInfo, 
  thresholds,
  benchmark,
  bestLapTime: propBestLapTime,
  className 
}) {
  const currentTier = tierInfo?.name?.toLowerCase() || 'none';
  const config = TIER_CONFIG[currentTier] || TIER_CONFIG.none;
  const bestLapTime = propBestLapTime || session?.bestLap?.lapTime;

  // Calculate time to next tier
  const getTimeToNextTier = () => {
    if (!bestLapTime || !thresholds) return null;
    
    if (currentTier === 'platinum') return { tier: 'platinum', delta: 0, message: 'World Class!' };
    
    let targetTime, targetTier;
    if (currentTier === 'gold') {
      targetTime = thresholds.platinum?.timeMs;
      targetTier = 'platinum';
    } else if (currentTier === 'silver') {
      targetTime = thresholds.gold?.timeMs;
      targetTier = 'gold';
    } else {
      targetTime = thresholds.silver?.timeMs;
      targetTier = 'silver';
    }
    
    if (!targetTime) return null;
    return { tier: targetTier, delta: bestLapTime - targetTime };
  };

  const nextTierInfo = getTimeToNextTier();

  if (!benchmark) {
    return (
      <Card className={cn('bg-zinc-900/50 border-zinc-800', className)}>
        <CardContent className="p-4">
          <div className="flex items-center gap-3 text-zinc-500">
            <Trophy className="w-5 h-5" />
            <span className="text-sm">No benchmark available for this track/car</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(
      'relative overflow-hidden border',
      config.bgColor,
      config.borderColor,
      config.glow,
      className
    )}>
      {/* Background gradient */}
      <div className={cn(
        'absolute inset-0 bg-gradient-to-br opacity-50',
        config.gradient
      )} />
      
      <CardHeader className="relative pb-2">
        <CardTitle className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-zinc-400" />
            <span className="text-zinc-400 font-medium">Session Achievement</span>
          </div>
          {benchmark.source && (
            <span className="text-[9px] uppercase tracking-wider text-zinc-600">
              via {benchmark.source}
            </span>
          )}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="relative pt-0">
        <div className="flex items-center justify-between">
          {/* Left: Tier + Best Time */}
          <div className="flex items-center gap-4">
            <TierChalice tier={currentTier} size="xl" />
            
            <div className="flex flex-col">
              <span className={cn('text-2xl font-black uppercase tracking-tight', config.color)}>
                {tierInfo?.name || 'Unranked'}
              </span>
              {bestLapTime > 0 && (
                <div className="flex items-center gap-2 mt-1">
                  <Clock className="w-3 h-3 text-zinc-500" />
                  <span className="text-sm font-mono text-white">
                    {formatLapTime(bestLapTime)}
                  </span>
                  {tierInfo?.deltaFormatted && (
                    <span className={cn(
                      'text-xs font-mono',
                      tierInfo.delta <= 0 ? 'text-emerald-400' : 'text-zinc-500'
                    )}>
                      ({tierInfo.deltaFormatted} to platinum)
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Time to Find */}
          {nextTierInfo && nextTierInfo.delta > 0 && (
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                Time to Find
              </span>
              <div className="flex items-center gap-2 mt-1">
                <TierChalice tier={nextTierInfo.tier} size="sm" />
                <span className={cn(
                  'text-xl font-black font-mono',
                  TIER_CONFIG[nextTierInfo.tier]?.color || 'text-white'
                )}>
                  {(nextTierInfo.delta / 1000).toFixed(3)}s
                </span>
              </div>
            </div>
          )}
          
          {/* Platinum achieved */}
          {currentTier === 'platinum' && (
            <div className="flex flex-col items-end">
              <span className="text-cyan-400 text-sm font-bold">🏆 World Class</span>
              <span className="text-[10px] text-cyan-500/60 uppercase tracking-wider">
                Track Titan Elite
              </span>
            </div>
          )}
        </div>

        {/* Tier Thresholds */}
        {thresholds && (
          <div className="mt-4 pt-3 border-t border-white/5">
            <div className="grid grid-cols-4 gap-2 text-center">
              {['platinum', 'gold', 'silver', 'bronze'].map(tier => {
                const threshold = thresholds[tier];
                const isCurrentTier = currentTier === tier;
                const tierConfig = TIER_CONFIG[tier];
                
                return (
                  <div 
                    key={tier}
                    className={cn(
                      'flex flex-col items-center py-2 px-1 rounded-lg transition-all',
                      isCurrentTier ? `${tierConfig.bgColor} ${tierConfig.borderColor} border` : 'opacity-60'
                    )}
                  >
                    <TierChalice tier={tier} size="sm" />
                    <span className={cn(
                      'text-[9px] uppercase font-bold mt-1',
                      tierConfig.color
                    )}>
                      {tier}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400 mt-0.5">
                      {threshold?.label} {threshold?.formatted}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default SessionTierSummary;

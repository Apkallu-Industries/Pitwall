/**
 * TierChalice - Visual tier indicator for lap times
 * 
 * Displays tier badges based on Track Titan benchmark times.
 * Uses custom badge images for cinematic visual consistency.
 */

import React from 'react';
import { cn } from '@/lib/utils';

// Import badge images
import platinumBadge from '../../../assets/badges/platinum.svg';
import goldBadge from '../../../assets/badges/gold.svg';
import silverBadge from '../../../assets/badges/silver.svg';
import bronzeBadge from '../../../assets/badges/bronze.svg';

// Tier visual configurations
const TIER_STYLES = {
  platinum: {
    chaliceColor: 'text-cyan-400',
    glowColor: 'drop-shadow-[0_0_8px_rgba(34,211,238,0.6)]',
    bgGlow: 'bg-cyan-500/20',
    borderColor: 'border-cyan-500/40',
    label: 'Platinum',
    badge: platinumBadge
  },
  gold: {
    chaliceColor: 'text-yellow-400',
    glowColor: 'drop-shadow-[0_0_6px_rgba(250,204,21,0.5)]',
    bgGlow: 'bg-yellow-500/15',
    borderColor: 'border-yellow-500/30',
    label: 'Gold',
    badge: goldBadge
  },
  silver: {
    chaliceColor: 'text-zinc-300',
    glowColor: 'drop-shadow-[0_0_4px_rgba(212,212,216,0.4)]',
    bgGlow: 'bg-zinc-400/10',
    borderColor: 'border-zinc-400/20',
    label: 'Silver',
    badge: silverBadge
  },
  bronze: {
    chaliceColor: 'text-orange-400',
    glowColor: 'drop-shadow-[0_0_4px_rgba(251,146,60,0.4)]',
    bgGlow: 'bg-orange-500/10',
    borderColor: 'border-orange-500/20',
    label: 'Bronze',
    badge: bronzeBadge
  },
  none: {
    chaliceColor: 'text-zinc-600',
    glowColor: '',
    bgGlow: 'bg-white/5',
    borderColor: 'border-white/10',
    label: 'Unranked',
    badge: null
  }
};

/**
 * TierChalice Component
 * 
 * @param {string} tier - 'platinum' | 'gold' | 'silver' | 'bronze' | 'none'
 * @param {string} size - 'sm' | 'md' | 'lg' | 'xl'
 * @param {boolean} showLabel - Show tier name below icon
 * @param {boolean} showBadge - Show as badge with background
 * @param {string} className - Additional classes
 */
export function TierChalice({ 
  tier = 'none', 
  size = 'md', 
  showLabel = false, 
  showBadge = false,
  className 
}) {
  const style = TIER_STYLES[tier.toLowerCase()] || TIER_STYLES.none;
  
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
    xl: 'w-8 h-8'
  };

  const labelSizeClasses = {
    sm: 'text-[8px]',
    md: 'text-[9px]',
    lg: 'text-[10px]',
    xl: 'text-xs'
  };

  // Render badge image or fallback text
  const renderBadge = (sizeClass) => {
    if (style.badge) {
      return (
        <img 
          src={style.badge} 
          alt={style.label} 
          className={cn(sizeClass, style.glowColor, 'object-contain')} 
        />
      );
    }
    // Fallback for unranked
    return (
      <div className={cn(
        sizeClass,
        'rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center'
      )}>
        <span className="text-[8px] text-zinc-500 font-bold">?</span>
      </div>
    );
  };

  if (showBadge) {
    return (
      <div className={cn(
        'inline-flex items-center gap-1.5 px-2 py-1 rounded-full border',
        style.bgGlow,
        style.borderColor,
        className
      )}>
        {renderBadge(sizeClasses[size])}
        <span className={cn(labelSizeClasses[size], 'font-bold uppercase tracking-wider', style.chaliceColor)}>
          {style.label}
        </span>
      </div>
    );
  }

  return (
    <div className={cn('inline-flex flex-col items-center gap-0.5', className)}>
      {renderBadge(sizeClasses[size])}
      {showLabel && (
        <span className={cn(labelSizeClasses[size], 'font-bold uppercase tracking-wider', style.chaliceColor)}>
          {style.label}
        </span>
      )}
    </div>
  );
}

/**
 * TierBadge - Compact badge showing tier with optional delta
 */
export function TierBadge({ tier, delta, className }) {
  const style = TIER_STYLES[tier?.toLowerCase()] || TIER_STYLES.none;
  
  return (
    <div className={cn(
      'inline-flex items-center gap-1 px-1.5 py-0.5 rounded border',
      style.bgGlow,
      style.borderColor,
      className
    )}>
      {style.badge ? (
        <img src={style.badge} alt={style.label} className={cn('w-4 h-4', style.glowColor)} />
      ) : (
        <div className="w-4 h-4 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center">
          <span className="text-[6px] text-zinc-500 font-bold">?</span>
        </div>
      )}
      {delta && (
        <span className={cn('text-[10px] font-mono font-bold', style.chaliceColor)}>
          {delta}
        </span>
      )}
    </div>
  );
}

/**
 * TimeToTier - Shows time needed to reach next tier
 */
export function TimeToTier({ 
  currentTimeMs, 
  thresholds, 
  currentTier,
  className 
}) {
  if (!thresholds || currentTier === 'platinum') {
    return null;
  }

  // Determine next tier target
  let targetTime, targetTier;
  
  if (currentTier === 'none' || currentTier === 'bronze') {
    targetTime = thresholds.silver?.timeMs || thresholds.bronze?.timeMs;
    targetTier = 'silver';
  } else if (currentTier === 'silver') {
    targetTime = thresholds.gold?.timeMs;
    targetTier = 'gold';
  } else if (currentTier === 'gold') {
    targetTime = thresholds.platinum?.timeMs;
    targetTier = 'platinum';
  }

  if (!targetTime) return null;

  const timeToFind = currentTimeMs - targetTime;
  const formatted = `${(timeToFind / 1000).toFixed(3)}s`;
  const targetStyle = TIER_STYLES[targetTier] || TIER_STYLES.none;

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider">Time to Find</span>
      <div className="flex items-center gap-1">
        {targetStyle.badge ? (
          <img src={targetStyle.badge} alt={targetStyle.label} className="w-4 h-4" />
        ) : (
          <div className="w-4 h-4 rounded-full bg-zinc-800" />
        )}
        <span className={cn('text-sm font-mono font-bold', targetStyle.chaliceColor)}>
          {formatted}
        </span>
      </div>
    </div>
  );
}

export default TierChalice;

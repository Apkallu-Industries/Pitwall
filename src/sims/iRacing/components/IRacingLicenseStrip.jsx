/**
 * IRacingLicenseStrip - Cinematic license display for iRacing workspace
 * 
 * Shows all iRacing license categories with a premium, cinematic visual style
 * matching the rest of the DDRE aesthetic. No SVG icons - uses text/CSS styling only.
 */

import React from 'react';
import { cn } from '@/lib/utils';

// License class colors - cinematic styling
const LICENSE_COLORS = {
  A: {
    bg: 'bg-blue-500/20',
    border: 'border-blue-500/50',
    text: 'text-blue-400',
    glow: 'shadow-[0_0_15px_rgba(59,130,246,0.4)]',
    hex: '#3b82f6'
  },
  B: {
    bg: 'bg-emerald-500/20',
    border: 'border-emerald-500/50',
    text: 'text-emerald-400',
    glow: 'shadow-[0_0_15px_rgba(16,185,129,0.4)]',
    hex: '#10b981'
  },
  C: {
    bg: 'bg-yellow-500/20',
    border: 'border-yellow-500/50',
    text: 'text-yellow-400',
    glow: 'shadow-[0_0_15px_rgba(234,179,8,0.4)]',
    hex: '#eab308'
  },
  D: {
    bg: 'bg-orange-500/20',
    border: 'border-orange-500/50',
    text: 'text-orange-400',
    glow: 'shadow-[0_0_15px_rgba(249,115,22,0.4)]',
    hex: '#f97316'
  },
  R: {
    bg: 'bg-red-500/20',
    border: 'border-red-500/50',
    text: 'text-red-400',
    glow: 'shadow-[0_0_15px_rgba(239,68,68,0.4)]',
    hex: '#ef4444'
  }
};

// Category display names
const CATEGORY_LABELS = {
  'Oval': 'OVAL',
  'Road': 'ROAD',
  'Sports Car': 'ROAD',
  'Formula': 'FORMULA',
  'Dirt Oval': 'DIRT OVAL',
  'Dirt Road': 'DIRT ROAD'
};

/**
 * Single license badge component - cinematic style
 */
function LicenseBadge({ license, compact = false }) {
  const colors = LICENSE_COLORS[license.licenseClass] || LICENSE_COLORS.R;
  const hasIRating = license.iRating > 0;
  const safetyPct = Math.min((parseFloat(license.safetyRating) / 5) * 100, 100);

  return (
    <div className={cn(
      'relative flex flex-col items-center group',
      compact ? 'p-2' : 'p-3'
    )}>
      {/* License Class Ring */}
      <div className={cn(
        'relative overflow-hidden rounded-full p-[2px]',
        colors.bg,
        colors.border,
        'border'
      )}>
        {/* Safety Rating Arc (progress ring via conic gradient) */}
        <div 
          className="absolute inset-0 rounded-full"
          style={{
            background: `conic-gradient(from 0deg, ${colors.hex} 0%, ${colors.hex} ${safetyPct}%, transparent ${safetyPct}%, transparent 100%)`,
            opacity: 0.5
          }}
        />
        
        {/* Center Content */}
        <div className={cn(
          'relative rounded-full flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm',
          compact ? 'w-12 h-12' : 'w-16 h-16'
        )}>
          {/* License Class Letter */}
          <span className={cn(
            'font-black leading-none',
            colors.text,
            compact ? 'text-xl' : 'text-2xl'
          )}>
            {license.licenseClass}
          </span>
          
          {/* Safety Rating */}
          <span className={cn(
            'font-mono font-bold leading-tight mt-0.5',
            colors.text,
            compact ? 'text-[10px]' : 'text-xs'
          )}>
            {license.safetyRating}
          </span>
        </div>
      </div>

      {/* Category Label & iRating */}
      <div className={cn(
        'mt-2 text-center',
        compact ? 'space-y-0.5' : 'space-y-1'
      )}>
        <div className={cn(
          'font-black uppercase tracking-wider text-white/40',
          compact ? 'text-[8px]' : 'text-[9px]'
        )}>
          {CATEGORY_LABELS[license.category] || license.category?.toUpperCase()}
        </div>
        
        {hasIRating ? (
          <div className={cn(
            'font-mono font-bold text-white/80',
            compact ? 'text-[10px]' : 'text-xs'
          )}>
            {license.iRating.toLocaleString()} iR
          </div>
        ) : (
          <div className={cn(
            'font-mono text-white/20',
            compact ? 'text-[10px]' : 'text-xs'
          )}>
            ----
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * IRacingLicenseStrip - Main component
 */
export function IRacingLicenseStrip({ 
  profile, 
  vertical = false, 
  compact = false,
  showHeader = true,
  className 
}) {
  if (!profile?.licenses?.length) {
    return null;
  }

  // Map licenses by category ID
  // iRacing: Oval(1), Road(2), Dirt Oval(3), Dirt Road(4)
  const displayLicenses = [
    profile.licenses.find(l => l.categoryId === 1) || { category: 'Oval', licenseClass: 'R', safetyRating: '2.50', iRating: 0 },
    profile.licenses.find(l => l.categoryId === 2) || { category: 'Road', licenseClass: 'R', safetyRating: '2.50', iRating: 0 },
    profile.licenses.find(l => l.categoryId === 3) || { category: 'Dirt Oval', licenseClass: 'R', safetyRating: '2.50', iRating: 0 },
    profile.licenses.find(l => l.categoryId === 4) || { category: 'Dirt Road', licenseClass: 'R', safetyRating: '2.50', iRating: 0 },
  ];

  return (
    <div className={cn(
      'bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden',
      className
    )}>
      {/* Header */}
      {showHeader && (
        <div className="px-4 py-3 border-b border-white/5 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-game-color/20 border border-game-color/30 flex items-center justify-center">
            <span className="text-game-color font-black text-sm">iR</span>
          </div>
          <div>
            <div className="text-xs font-black text-white uppercase tracking-wider">
              {profile.displayName}
            </div>
            <div className="text-[9px] font-medium text-white/40 uppercase tracking-widest">
              License Overview
            </div>
          </div>
        </div>
      )}

      {/* License Grid */}
      <div className={cn(
        'flex',
        vertical ? 'flex-col divide-y divide-white/5' : 'flex-row divide-x divide-white/5 justify-center'
      )}>
        {displayLicenses.map((license, idx) => (
          <LicenseBadge 
            key={license.category + idx} 
            license={license} 
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * IRacingProfileCard - Full profile display with license strip
 * Used in the "Telemetry Offline" banner area
 */
export function IRacingProfileCard({ profile, className }) {
  if (!profile) {
    return (
      <div className={cn(
        'bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl p-6 text-center',
        className
      )}>
        <div className="w-16 h-16 mx-auto rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4">
          <span className="text-2xl font-black text-white/20">?</span>
        </div>
        <div className="text-sm font-bold text-white/40 mb-1">Not Connected</div>
        <div className="text-[10px] text-white/20 uppercase tracking-widest">
          Link iRacing account in settings
        </div>
      </div>
    );
  }

  return (
    <div className={cn(
      'bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden',
      className
    )}>
      {/* Profile Header */}
      <div className="px-6 py-4 border-b border-white/5 flex items-center gap-4">
        <div className="relative">
          {profile.helmet ? (
            <img src={profile.helmet} alt="" className="w-14 h-14 rounded-xl border border-white/10" />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-game-color/20 border border-game-color/30 flex items-center justify-center">
              <span className="text-game-color font-black text-lg">iR</span>
            </div>
          )}
          {/* Online indicator */}
          <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-black shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
        </div>
        
        <div className="flex-1">
          <div className="text-lg font-black text-white uppercase tracking-wider">
            {profile.displayName}
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-[10px] font-medium text-white/40 uppercase tracking-widest">
              ID: {profile.custId}
            </span>
            {profile.primaryIRating > 0 && (
              <>
                <span className="text-white/10">•</span>
                <span className="text-[10px] font-mono font-bold text-game-color">
                  {profile.primaryIRating.toLocaleString()} iR
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Licenses - horizontal strip */}
      <IRacingLicenseStrip 
        profile={profile} 
        vertical={false} 
        compact={true}
        showHeader={false}
      />
    </div>
  );
}

/**
 * Compact inline license indicator
 */
export function IRacingLicenseInline({ profile, categoryId = 2 }) {
  const license = profile?.licenses?.find(l => l.categoryId === categoryId);
  if (!license) return null;

  const colors = LICENSE_COLORS[license.licenseClass] || LICENSE_COLORS.R;

  return (
    <div className="flex items-center gap-2">
      <div className={cn(
        'w-6 h-6 rounded-md flex items-center justify-center font-black text-xs',
        colors.bg,
        colors.border,
        colors.text,
        'border'
      )}>
        {license.licenseClass}
      </div>
      <span className="text-[10px] font-mono text-white/60">
        {license.safetyRating} SR
      </span>
      {license.iRating > 0 && (
        <span className="text-[10px] font-mono font-bold text-white/80">
          {license.iRating.toLocaleString()} iR
        </span>
      )}
    </div>
  );
}

export default IRacingLicenseStrip;

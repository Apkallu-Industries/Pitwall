/**
 * PitCanopyView — The Four-Screen Halo
 * 
 * Cathedral Law: The driver stops. The canopy drops. Truth only.
 * 
 * Triggered by shared memory state:
 *   NotOnTrack && (InPit || InGarage || PitLane) && Speed < 1
 * 
 * Four Panels:
 *   1. DELTA CANOPY      — "Where did I gain or lose time?"
 *   2. CORNER SURGERY     — "What do I fix next run?"
 *   3. CONDITIONS STRIP   — "Is it me, the car, or the track?"
 *   4. ENGINEER NOTES     — "What's the mission when I roll out?"
 */

import React, { useMemo } from 'react';
import { DeltaCanopyPanel } from './panels/DeltaCanopyPanel';
import { CornerSurgeryPanel } from './panels/CornerSurgeryPanel';
import { ConditionsPanel } from './panels/ConditionsPanel';
import { EngineerNotesPanel } from './panels/EngineerNotesPanel';
import iconCanopy from '../../../../assets/ui/canopy/icon_canopy_main.svg';

/**
 * @param {Object} props
 * @param {Object} props.session - Current session context
 * @param {Object} props.frame - Latest telemetry frame
 * @param {Object} props.lastCompleteCorners - Corner data for last completed lap
 * @param {Function} props.onDismiss - Called when driver acknowledges & retracts canopy
 */
export function PitCanopyView({ session, frame, lastCompleteCorners, onDismiss }) {

  // Derive core data for all panels
  const lastLap = session?.lastLapComplete || session?.laps?.[0] || null;
  const bestLap = session?.bestLap || null;

  // Sector deltas
  const sectorDeltas = useMemo(() => {
    const sectors = lastLap?.sectors || [];
    const bestSectors = bestLap?.sectors || session?.bestSectors || [];
    if (!sectors.length || !bestSectors.length) return [];
    return sectors.map((s, i) => {
      const best = bestSectors[i] || 0;
      if (!s || !best) return { sector: i + 1, delta: 0, time: s };
      return { sector: i + 1, delta: +(s - best).toFixed(3), time: s };
    });
  }, [lastLap, bestLap, session]);

  // Overall delta
  const lapDelta = useMemo(() => {
    if (!lastLap?.lapTime || !bestLap?.lapTime) return null;
    return +(lastLap.lapTime - bestLap.lapTime).toFixed(3);
  }, [lastLap, bestLap]);

  return (
    <div className="animate-in fade-in slide-in-from-top-6 duration-700 w-full">
      {/* Canopy Header — The Halo Rail */}
      <div className="relative mb-6">
        {/* Mounting rail */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-cyan-500/60 to-transparent rounded-full" />
        {/* Drop cables */}
        <div className="absolute top-1 left-1/2 -translate-x-1/2 w-px h-4 bg-cyan-500/30" />
        
        <div className="flex items-center justify-center gap-4 pt-6 pb-2">
          <div className="h-px flex-1 max-w-32 bg-gradient-to-r from-transparent to-cyan-500/20" />
          <div className="flex items-center gap-3">
            <img src={iconCanopy} alt="" className="w-8 h-8 opacity-70" />
            <div className="flex flex-col items-center">
              <span className="text-[8px] font-black uppercase tracking-[0.5em] text-cyan-500/50">Pitwall</span>
              <span className="text-sm font-black uppercase tracking-[0.3em] text-white/90">Canopy Active</span>
            </div>
          </div>
          <div className="h-px flex-1 max-w-32 bg-gradient-to-l from-transparent to-cyan-500/20" />
        </div>

        {/* Session context micro-strip */}
        <div className="flex items-center justify-center gap-6 mt-1">
          <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest">
            {session?.trackName || 'Unknown Circuit'}
          </span>
          <span className="text-[9px] font-mono text-white/20">•</span>
          <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest">
            {session?.carName || 'Unknown Vehicle'}
          </span>
          <span className="text-[9px] font-mono text-white/20">•</span>
          <span className="text-[9px] font-mono text-white/30 uppercase tracking-widest">
            Lap {session?.totalLaps || '--'}
          </span>
        </div>
      </div>

      {/* THE FOUR-SCREEN HALO — 2x2 Grid */}
      <div className="grid grid-cols-12 gap-4 px-2">
        {/* Panel 1: DELTA CANOPY — Top Left (primary driver eye-line) */}
        <div className="col-span-12 lg:col-span-7">
          <DeltaCanopyPanel
            lastLap={lastLap}
            bestLap={bestLap}
            sectorDeltas={sectorDeltas}
            lapDelta={lapDelta}
          />
        </div>

        {/* Panel 2: CORNER SURGERY — Top Right */}
        <div className="col-span-12 lg:col-span-5">
          <CornerSurgeryPanel
            lastCompleteCorners={lastCompleteCorners}
          />
        </div>

        {/* Panel 3: CONDITIONS & CONTEXT — Bottom Left */}
        <div className="col-span-12 lg:col-span-5">
          <ConditionsPanel
            session={session}
            frame={frame}
          />
        </div>

        {/* Panel 4: ENGINEER NOTES — Bottom Right */}
        <div className="col-span-12 lg:col-span-7">
          <EngineerNotesPanel
            session={session}
            lastLap={lastLap}
            bestLap={bestLap}
            sectorDeltas={sectorDeltas}
            lastCompleteCorners={lastCompleteCorners}
          />
        </div>
      </div>

      {/* Canopy Dismiss — "Retract Halo Screens" */}
      <div className="flex justify-center mt-8 mb-4">
        <button
          onClick={onDismiss}
          className="group relative px-8 py-3 bg-white/5 border border-white/10 rounded-2xl hover:border-cyan-500/40 hover:bg-cyan-500/5 transition-all duration-500 overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-cyan-500/10 to-transparent translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
          <div className="relative flex items-center gap-3">
            <svg className="w-4 h-4 text-cyan-500/60 group-hover:text-cyan-500 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <polyline points="18 15 12 9 6 15" />
            </svg>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/60 group-hover:text-white/90 transition-colors">
              Retract Canopy
            </span>
            <svg className="w-4 h-4 text-cyan-500/60 group-hover:text-cyan-500 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </div>
        </button>
      </div>
    </div>
  );
}

export default PitCanopyView;

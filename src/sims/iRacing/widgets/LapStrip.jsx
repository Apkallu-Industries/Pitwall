/**
 * LapStrip - Current lap delta and last lap summary
 * 
 * Shows current lap progress, last lap time, tier achievement, and driving score.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 * Track Titan Tier System: Platinum/Gold/Silver/Bronze based on benchmark times
 */

import React, { useMemo } from 'react';
import { Badge } from '@core/components/ui/badge';
import { Clock, Target, TrendingUp, TrendingDown, Trophy } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import RigContextStrip from '../components/RigContextStrip';
import { findBenchmark } from '@/data/iracingBenchmarks';
import { getLapTimeTier, getTierThresholds } from '@/utils/scoreCalculation';
import { TierChalice, TimeToTier } from '@/components/ui/TierChalice';

export function LapStrip({ frame, session, state }) {
  // Fetch last lap sectors from DB
  const { data: lastSectors } = useQuery({
    queryKey: ['lastLapSectors', 'iracing'],
    queryFn: async () => {
      const result = await window.electronAPI?.laps?.getLastSectors('iracing');
      return result?.success ? result.data : [];
    },
    staleTime: 30000, // 30s
  });

  // Lookup benchmark for current track/car
  const benchmark = useMemo(() => {
    const trackName = session?.trackName || '';
    const carName = session?.carName || '';
    if (!trackName || !carName) return null;
    return findBenchmark(trackName, carName);
  }, [session?.trackName, session?.carName]);

  // Calculate tier thresholds for display
  const thresholds = useMemo(() => {
    if (!benchmark) return null;
    return getTierThresholds(benchmark.platinumTimeMs, benchmark.bronzeTimeMs);
  }, [benchmark]);

  // Guard against null frame
  const safeFrame = frame || {};
  const currentLap = safeFrame.currentLap || safeFrame.position?.lap || 0;
  const lapDistPct = safeFrame.lapDistPct || safeFrame.position?.lapDistPct || 0;
  const { lastLapTime, bestLapTime, lastLapComplete } = session || {};

  // DIAGNOSTIC: Log sector data availability periodically
  if (Math.random() < 0.01) {
    const sectorsFromSession = session?.lastLapComplete?.sectors;
    console.log(`[LapStrip] 📊 DIAG: lastLapComplete.sectors=${sectorsFromSession ? `[${sectorsFromSession.map(s => (s/1000).toFixed(3)).join(', ')}]` : 'none'} lastSectors(DB)=${lastSectors ? `[${lastSectors.map(s => (s/1000).toFixed(3)).join(', ')}]` : 'none'}`);
  }

  // Calculate tier for best lap
  const bestLapTier = useMemo(() => {
    if (!benchmark || !bestLapTime) return null;
    return getLapTimeTier(bestLapTime, benchmark.platinumTimeMs, benchmark.bronzeTimeMs);
  }, [benchmark, bestLapTime]);

  // Calculate tier for last lap
  const lastLapTier = useMemo(() => {
    if (!benchmark || !lastLapTime) return null;
    return getLapTimeTier(lastLapTime, benchmark.platinumTimeMs, benchmark.bronzeTimeMs);
  }, [benchmark, lastLapTime]);

  // Early return AFTER all hooks
  if (!state || !state.isConnected) return null;

  // Debug: Log frame structure periodically
  if (Math.random() < 0.01) {
    console.log('[LapStrip] Frame:', { currentLap, lapDistPct, hasFrame: !!frame, frameKeys: frame ? Object.keys(frame).slice(0, 10) : [], benchmark: !!benchmark });
  }

  // Format lap time
  const formatLapTime = (ms) => {
    if (!ms || ms <= 0) return '--:--.---';
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = Math.floor(ms % 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
  };

  // Get delta to best
  const getDeltaToBest = () => {
    if (!lastLapTime || !bestLapTime) return null;
    const delta = lastLapTime - bestLapTime;
    if (delta === 0) return null;
    return delta;
  };

  const delta = getDeltaToBest();

  // Score color
  const getScoreColor = (score) => {
    if (!score) return 'text-white/70';
    if (score >= 90) return 'text-green-400';
    if (score >= 75) return 'text-amber-400';
    return 'text-rose-400';
  };

  return (
    <div className="flex flex-col gap-1 w-full max-w-4xl">
      <div className="flex items-center justify-between px-4 py-2 bg-white/5 border border-white/5 backdrop-blur-md rounded-lg shadow-xl overflow-hidden relative">
        {/* Accent Line */}
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-game-color"></div>

        {/* Current Lap + Progress */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400 opacity-70" />
            <span className="text-sm font-black text-white uppercase tracking-tighter font-ui">Lap {currentLap || '-'}</span>
          </div>

          {/* Lap Progress Bar */}
          <div className="w-32 h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div
              className="h-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.5)] transition-all duration-100"
              style={{ width: `${(lapDistPct || 0) * 100}%` }}
            />
          </div>
          <span className="text-[10px] font-racing text-white/60 w-10">
            {((lapDistPct || 0) * 100).toFixed(0)}%
          </span>
        </div>

        {/* Last Lap Time + Delta + Tier */}
        {(lastLapTime > 0 || (safeFrame.time_last && safeFrame.time_last > 0)) && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-white/30 uppercase font-bold tracking-tighter font-ui">Last Lap</span>
              {lastLapTier && lastLapTier.name !== 'Unranked' && (
                <TierChalice tier={lastLapTier.name.toLowerCase()} size="sm" />
              )}
              <span className="text-xl font-black font-racing text-white tracking-tight">
                {formatLapTime(lastLapTime || (safeFrame.time_last * 1000))}
              </span>
            </div>

            {delta !== null && (
              <Badge className={`${delta > 0 ? 'bg-rose-500/10 text-rose-400' : 'bg-green-500/10 text-green-400'} border-none shadow-none text-[10px] font-black italic font-racing`}>
                {delta > 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                {delta > 0 ? '+' : ''}{(delta / 1000).toFixed(3)}s
              </Badge>
            )}
          </div>
        )}

        {/* Sectors Display */}
        <div className="flex items-center gap-1 mx-4">
          {[1, 2, 3].map(num => {
            // Try session lastLapComplete sectors first, then frame fields
            const sectorMs = session?.lastLapComplete?.sectors?.[num - 1] || lastSectors?.[num - 1];
            const sectorSec = sectorMs ? sectorMs / 1000 : null;
            return (
              <div key={num} className="flex flex-col items-center">
                <span className="text-[8px] text-white/20 uppercase font-bold font-ui">S{num}</span>
                <span className={`text-xs font-racing font-bold transition-colors duration-300 ${sectorSec ? 'text-white' : 'text-zinc-700'}`}>
                  {sectorSec ? sectorSec.toFixed(3) : '--.---'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Best Lap + Tier Chalice */}
        {(bestLapTime > 0 || (safeFrame.time_best && safeFrame.time_best > 0)) && (
          <div className="flex items-center gap-3 border-l border-white/5 pl-4">
            {/* Tier Chalice */}
            {bestLapTier && bestLapTier.name !== 'Unranked' && (
              <TierChalice tier={bestLapTier.name.toLowerCase()} size="lg" showLabel />
            )}
            <div className="flex flex-col items-start leading-none gap-0.5">
              <div className="flex items-center gap-1.5">
                <Target className="w-3 h-3 text-purple-400" />
                <span className="text-[9px] text-white/30 uppercase font-black tracking-widest font-ui">Best</span>
              </div>
              <span className="text-sm font-black font-racing text-purple-400 tracking-tight">
                {formatLapTime(bestLapTime || (safeFrame.time_best * 1000))}
              </span>
            </div>
          </div>
        )}

        {/* Time to Find Next Tier */}
        {benchmark && bestLapTime > 0 && bestLapTier?.name !== 'Platinum' && (
          <div className="flex items-center gap-2 border-l border-white/5 pl-4">
            <TimeToTier 
              currentTimeMs={bestLapTime}
              thresholds={thresholds}
              currentTier={bestLapTier?.name?.toLowerCase() || 'none'}
            />
          </div>
        )}

        {/* Driving Score */}
        {lastLapComplete?.drivingScore && (
          <div className="flex items-center gap-3 border-l border-white/5 pl-4">
            <div className="flex flex-col items-end leading-none">
              <span className="text-[9px] text-white/30 uppercase font-black tracking-widest">Score</span>
              <span className={`text-2xl font-black italic tracking-tighter ${getScoreColor(lastLapComplete.drivingScore.overall)}`}>
                {lastLapComplete.drivingScore.overall}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default LapStrip;

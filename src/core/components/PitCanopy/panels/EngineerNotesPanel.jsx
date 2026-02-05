/**
 * EngineerNotesPanel — "What's the mission when I roll out?"
 * 
 * The run plan. The next steps.
 * Next run plan, setup nudges, tyre management, fuel target.
 * One strategic sentence from the Pit Chief.
 * 
 * Driver question: "What exactly am I doing next?"
 */

import React, { useMemo } from 'react';
import iconEngineer from '../../../../../assets/ui/canopy/icon_engineer_notes.svg';

function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(3);
  return `${mins}:${secs.padStart(6, '0')}`;
}

export function EngineerNotesPanel({ session, lastLap, bestLap, sectorDeltas, lastCompleteCorners }) {

  // Generate run plan based on available data
  const runPlan = useMemo(() => {
    const plan = [];

    // Target lap time
    if (bestLap?.lapTime || bestLap?.time) {
      const bestTime = bestLap.lapTime || bestLap.time;
      const targetDelta = -0.3; // Always push for 3 tenths
      const target = bestTime + targetDelta;
      plan.push({
        type: 'target',
        icon: '🎯',
        text: `Target: ${formatTime(target)}`,
        detail: `${Math.abs(targetDelta).toFixed(1)}s improvement over PB`,
      });
    }

    // Sector focus (from delta analysis)
    if (sectorDeltas?.length > 0) {
      const worst = sectorDeltas.reduce((a, b) => (b.delta > a.delta ? b : a), sectorDeltas[0]);
      if (worst.delta > 0.1) {
        plan.push({
          type: 'focus',
          icon: '🔍',
          text: `Focus: Sector ${worst.sector}`,
          detail: `${worst.delta.toFixed(3)}s to recover here`,
        });
      }
    }

    // Corner focus (from surgery analysis)
    const corners = lastCompleteCorners?.corners || lastCompleteCorners?.orderedCorners || [];
    if (corners.length > 0) {
      const worstCorner = [...corners].sort((a, b) => (a.score || 80) - (b.score || 80))[0];
      if (worstCorner && (worstCorner.score || 80) < 90) {
        plan.push({
          type: 'corner',
          icon: '🏎️',
          text: `Priority: ${worstCorner.name || worstCorner.id || 'Turn'}`,
          detail: `Score ${Math.round(worstCorner.score || 80)} — biggest opportunity`,
        });
      }
    }

    // Consistency check
    const laps = session?.laps || [];
    const validLaps = laps.filter(l => l.lapTime > 0).slice(0, 5);
    if (validLaps.length >= 3) {
      const times = validLaps.map(l => l.lapTime);
      const avg = times.reduce((a, b) => a + b, 0) / times.length;
      const variance = times.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / times.length;
      const stdDev = Math.sqrt(variance);
      if (stdDev > 0.5) {
        plan.push({
          type: 'consistency',
          icon: '📊',
          text: 'Consistency needed',
          detail: `±${stdDev.toFixed(2)}s variance over ${validLaps.length} laps`,
        });
      } else {
        plan.push({
          type: 'consistency',
          icon: '✅',
          text: 'Rhythm is locked',
          detail: `${stdDev.toFixed(2)}s variance — very consistent`,
        });
      }
    }

    // Fuel reminder (generic)
    plan.push({
      type: 'fuel',
      icon: '⛽',
      text: 'Fuel & Tyres',
      detail: 'Check tyre temps on first hot lap',
    });

    return plan;
  }, [bestLap, sectorDeltas, lastCompleteCorners, session]);

  // Generate a Pit Chief strategic sentence
  const pitChiefMessage = useMemo(() => {
    if (!lastLap?.lapTime) return 'First run — build a baseline, no heroics.';
    if (!bestLap?.lapTime && !bestLap?.time) return 'Reference lap set. Now find the limit.';
    
    const bestTime = bestLap?.lapTime || bestLap?.time || 0;
    const delta = lastLap.lapTime - bestTime;
    
    if (delta <= 0) return 'Personal best. Repeat it. Make it the floor, not the ceiling.';
    if (delta < 0.3) return 'Within three tenths. Tighten the weak sector and it\'s there.';
    if (delta < 0.8) return 'Half a second out. Pick two corners, nail them. That\'s the gap.';
    if (delta < 1.5) return 'Over a second off. Reset mentally, then build the lap from sector one.';
    return 'Big gap to PB. Don\'t chase it all at once — find rhythm first.';
  }, [lastLap, bestLap]);

  return (
    <div className="relative bg-white/[0.03] border border-white/[0.08] rounded-2xl p-5 overflow-hidden group hover:border-emerald-500/20 transition-all duration-500">
      {/* Panel glow accent */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent" />
      <div className="absolute -bottom-20 -right-20 w-40 h-40 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Panel Header */}
      <div className="flex items-center gap-3 mb-5">
        <img src={iconEngineer} alt="" className="w-7 h-7 opacity-80 drop-shadow-[0_0_8px_rgba(16,185,129,0.3)]" />
        <div>
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-500/80">Engineer Notes</h3>
          <p className="text-[8px] font-mono text-white/25 uppercase tracking-widest mt-0.5">What&apos;s the mission when I roll out?</p>
        </div>
      </div>

      {/* Pit Chief Strategic Line */}
      <div className="bg-emerald-500/[0.06] border border-emerald-500/[0.12] rounded-xl p-3 mb-4">
        <div className="flex items-start gap-2">
          <div className="w-1 h-full min-h-[20px] bg-emerald-500/40 rounded-full flex-shrink-0 mt-0.5" />
          <div>
            <span className="text-[8px] font-black uppercase tracking-[0.3em] text-emerald-500/50 block mb-1">Pit Chief</span>
            <p className="text-[11px] font-mono text-emerald-400/90 leading-relaxed italic">
              &ldquo;{pitChiefMessage}&rdquo;
            </p>
          </div>
        </div>
      </div>

      {/* Run Plan Items */}
      <div className="space-y-2">
        <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/25 block">Run Plan</span>
        {runPlan.map((item, idx) => (
          <div key={idx} className="flex items-start gap-3 bg-white/[0.02] border border-white/[0.04] rounded-xl p-3 hover:border-emerald-500/10 transition-all">
            <span className="text-base flex-shrink-0 mt-0.5">{item.icon}</span>
            <div className="flex-1 min-w-0">
              <span className="text-[10px] font-black uppercase tracking-wider text-white/70 block">{item.text}</span>
              <span className="text-[9px] font-mono text-white/35 block mt-0.5">{item.detail}</span>
            </div>
            {item.type === 'target' && (
              <div className="flex-shrink-0">
                <div className="w-2 h-2 rounded-full bg-emerald-500/50 animate-pulse" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Session Stats Micro-Bar */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/[0.05]">
        <span className="text-[8px] font-mono text-white/20 uppercase tracking-widest">
          Lap {session?.totalLaps || '--'} • {session?.laps?.filter(l => l?.lapTime > 0)?.length || 0} valid
        </span>
        <span className="text-[8px] font-mono text-white/20 uppercase tracking-widest">
          {session?.sessionType?.toUpperCase?.() || session?.sessionInfo?.sessionType?.toUpperCase?.() || 'PRACTICE'}
        </span>
      </div>
    </div>
  );
}

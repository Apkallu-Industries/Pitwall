/**
 * CornerSurgeryPanel — "What do I fix next run?"
 * 
 * Ruthless prioritization. Top 3 opportunity corners ranked by time loss.
 * Entry / Mid / Exit diagnosis. One coaching sentence per corner.
 * 
 * Driver question: "Give me 2-3 things to fix, not a textbook."
 */

import React, { useMemo } from 'react';
import iconCorner from '../../../../../assets/ui/canopy/icon_corner_surgery.svg';

function getPhaseVerdict(score) {
  if (score >= 95) return { label: 'Nailed', color: 'text-emerald-400', bg: 'bg-emerald-500' };
  if (score >= 85) return { label: 'Good', color: 'text-cyan-400', bg: 'bg-cyan-500' };
  if (score >= 75) return { label: 'Fix', color: 'text-amber-400', bg: 'bg-amber-500' };
  return { label: 'Weak', color: 'text-rose-400', bg: 'bg-rose-500' };
}

function getCornerCoaching(corner) {
  // Generate a concise coaching sentence based on phase scores
  const entry = corner.entryScore ?? corner.entry_score ?? 80;
  const mid = corner.midScore ?? corner.mid_score ?? 80;
  const exit = corner.exitScore ?? corner.exit_score ?? 80;
  const overall = corner.score ?? corner.overall ?? ((entry + mid + exit) / 3);

  const weakest = Math.min(entry, mid, exit);
  
  if (weakest === entry && entry < 80) return 'Brake point too early or too late — commit to the precise zone.';
  if (weakest === entry && entry < 90) return 'Entry speed inconsistent — trust the braking reference.';
  if (weakest === mid && mid < 80) return 'Mid-corner speed low — carry more through the apex.';
  if (weakest === mid && mid < 90) return 'Apex slightly off — tighten the rotation.';
  if (weakest === exit && exit < 80) return 'Throttle application too cautious — earlier power.';
  if (weakest === exit && exit < 90) return 'Exit traction limited — smoother throttle ramp.';
  if (overall >= 95) return 'Near perfect — maintain this execution.';
  if (overall >= 90) return 'Solid. Small gains available in transition.';
  return 'Room for improvement across all phases.';
}

export function CornerSurgeryPanel({ lastCompleteCorners }) {

  // Extract and rank corners by opportunity (lowest scores first)
  const surgeryCorners = useMemo(() => {
    const corners = lastCompleteCorners?.corners || lastCompleteCorners?.orderedCorners || [];
    if (!corners.length) return [];

    // Score each corner and find the worst 3
    const scored = corners.map((c, idx) => ({
      ...c,
      name: c.name || c.id || `Turn ${idx + 1}`,
      overall: c.score ?? c.overall ?? ((c.entryScore || 80) + (c.midScore || 80) + (c.exitScore || 80)) / 3,
      entryScore: c.entryScore ?? c.entry_score ?? null,
      midScore: c.midScore ?? c.mid_score ?? null,
      exitScore: c.exitScore ?? c.exit_score ?? null,
    }));

    // Sort by overall ascending (worst first), take top 3
    return scored
      .filter(c => c.overall < 98) // Don't show perfect corners
      .sort((a, b) => a.overall - b.overall)
      .slice(0, 3);
  }, [lastCompleteCorners]);

  return (
    <div className="relative bg-white/[0.03] border border-white/[0.08] rounded-2xl p-5 overflow-hidden group hover:border-amber-500/20 transition-all duration-500">
      {/* Panel glow accent */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
      <div className="absolute -top-20 -right-20 w-40 h-40 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Panel Header */}
      <div className="flex items-center gap-3 mb-5">
        <img src={iconCorner} alt="" className="w-7 h-7 opacity-80 drop-shadow-[0_0_8px_rgba(245,158,11,0.3)]" />
        <div>
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-500/80">Corner Surgery</h3>
          <p className="text-[8px] font-mono text-white/25 uppercase tracking-widest mt-0.5">What do I fix next run?</p>
        </div>
      </div>

      {/* Corner Cards */}
      {surgeryCorners.length > 0 ? (
        <div className="space-y-3">
          {surgeryCorners.map((corner, idx) => {
            const entryV = getPhaseVerdict(corner.entryScore || 80);
            const midV = getPhaseVerdict(corner.midScore || 80);
            const exitV = getPhaseVerdict(corner.exitScore || 80);

            return (
              <div key={corner.id || idx} className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 hover:border-amber-500/15 transition-all">
                {/* Corner name + priority badge */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 flex items-center justify-center rounded-md bg-amber-500/15 text-[9px] font-black text-amber-400">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-black uppercase tracking-wider text-white/80">
                      {corner.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-black font-mono text-white/40 tabular-nums">
                    {Math.round(corner.overall)}
                  </span>
                </div>

                {/* Phase verdicts (Entry / Mid / Exit) */}
                <div className="flex items-center gap-2 mb-2">
                  {[
                    { label: 'ENTRY', verdict: entryV, score: corner.entryScore },
                    { label: 'MID', verdict: midV, score: corner.midScore },
                    { label: 'EXIT', verdict: exitV, score: corner.exitScore },
                  ].map(phase => (
                    <div key={phase.label} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[7px] font-black uppercase tracking-[0.2em] text-white/20">{phase.label}</span>
                      <div className="w-full h-1.5 bg-white/[0.05] rounded-full overflow-hidden">
                        <div
                          className={`h-full ${phase.verdict.bg} rounded-full transition-all duration-700`}
                          style={{ width: `${phase.score || 80}%`, opacity: 0.7 }}
                        />
                      </div>
                      <span className={`text-[8px] font-black ${phase.verdict.color}`}>{phase.verdict.label}</span>
                    </div>
                  ))}
                </div>

                {/* Coaching sentence */}
                <p className="text-[9px] font-mono text-white/40 leading-relaxed italic">
                  {getCornerCoaching(corner)}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-8 gap-2">
          <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center">
            <svg className="w-5 h-5 text-amber-500/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 6v6l4 2" />
            </svg>
          </div>
          <span className="text-[10px] font-mono text-white/20 uppercase tracking-widest">Awaiting Corner Data</span>
          <span className="text-[8px] font-mono text-white/15">Complete a lap for corner surgery</span>
        </div>
      )}
    </div>
  );
}

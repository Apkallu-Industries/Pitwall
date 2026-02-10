import React, { useMemo } from 'react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";
import {
  AlertTriangle,
  ChevronRight,
  Crosshair,
  Gauge,
  ShieldAlert,
  Zap,
  Target,
  TrendingDown,
  TrendingUp,
  Minus,
  X,
} from 'lucide-react';

/**
 * CornerDeepDive — Phase 2B Corner Surgery Panel
 * 
 * Opens when a corner is focused (from map, heatmap, or grid).
 * Shows everything we know about that specific corner:
 * 
 *  Layer 1 (always available):  Speed triplet, score, delta, type
 *  Layer 2 (CornerPerformance): Phase scores, opportunity, lateral G
 *  Layer 3 (CornerTimeline):    Phases, fingerprint, micro-telemetry (when wired)
 *  Layer 4 (CoachingHook):      Brake point, apex, exit analysis, quickTip
 * 
 * Graceful degradation: renders what's available, greys out the rest.
 */

// ── Phase verdict logic ─────────────────────────────────────
function getPhaseVerdict(score) {
  if (score === null || score === undefined) return { label: '—', color: 'text-zinc-500', bg: 'bg-zinc-700', ring: 'ring-zinc-700' };
  if (score >= 95) return { label: 'Nailed', color: 'text-emerald-400', bg: 'bg-emerald-500', ring: 'ring-emerald-500/30' };
  if (score >= 85) return { label: 'Good', color: 'text-cyan-400', bg: 'bg-cyan-500', ring: 'ring-cyan-500/30' };
  if (score >= 75) return { label: 'Fix', color: 'text-amber-400', bg: 'bg-amber-500', ring: 'ring-amber-500/30' };
  return { label: 'Weak', color: 'text-rose-400', bg: 'bg-rose-500', ring: 'ring-rose-500/30' };
}

function getDifficultyStyle(value) {
  if (value >= 0.8) return { label: 'Brutal', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' };
  if (value >= 0.6) return { label: 'Hard', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' };
  if (value >= 0.4) return { label: 'Medium', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' };
  return { label: 'Flow', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' };
}

function getRiskStyle(value) {
  if (value >= 0.8) return { label: 'Extreme', color: 'text-red-400' };
  if (value >= 0.6) return { label: 'High', color: 'text-orange-400' };
  if (value >= 0.4) return { label: 'Moderate', color: 'text-yellow-400' };
  return { label: 'Low', color: 'text-emerald-400' };
}

function formatSpeed(v) {
  return typeof v === 'number' ? `${Math.round(v)}` : '—';
}

function formatMs(v) {
  if (v === null || v === undefined) return '—';
  const sign = v < 0 ? '-' : '+';
  return `${sign}${Math.abs(v / 1000).toFixed(3)}s`;
}

function formatPct(v) {
  if (v === null || v === undefined) return '—';
  return `${(v * 100).toFixed(1)}%`;
}

// ── Corner type icons ───────────────────────────────────────
const TYPE_ICONS = {
  'left': '↰', 'right': '↱', 'left-right': '⟵⟶', 'right-left': '⟶⟵',
  'chicane': '⇄', 'hairpin': '↩', 'kink': '∿', 'carousel': '⟳',
  'complex': '◈', 'straight': '→',
};

const TYPE_LABELS = {
  'left': 'Left', 'right': 'Right', 'left-right': 'Left-Right', 'right-left': 'Right-Left',
  'chicane': 'Chicane', 'hairpin': 'Hairpin', 'kink': 'Kink', 'carousel': 'Carousel',
  'complex': 'Complex', 'straight': 'Straight',
};

// ── Coaching sentence generator ─────────────────────────────
function generateCoaching(corner, perf, coaching) {
  // If we have a coaching hook with quickTip, use it directly
  if (coaching?.quickTip) return coaching.quickTip;

  // Fall back to heuristic based on available scores
  const entry = perf?.score?.optimization ?? corner.entryScore ?? null;
  const exit = perf?.score?.exit ?? corner.exitScore ?? null;
  const stability = perf?.score?.stability ?? null;
  const overall = corner.score ?? perf?.score?.overall ?? null;

  if (overall === null) return null;

  if (overall >= 95) return 'Near perfect execution — maintain this rhythm.';

  // Find weakest dimension
  const dims = [
    { name: 'entry', val: entry },
    { name: 'exit', val: exit },
    { name: 'stability', val: stability },
  ].filter(d => d.val !== null).sort((a, b) => a.val - b.val);

  if (dims.length === 0) return 'Room for improvement — focus on consistency.';

  const weakest = dims[0];
  if (weakest.name === 'entry' && weakest.val < 80) return 'Brake point needs precision — find the exact zone.';
  if (weakest.name === 'entry' && weakest.val < 90) return 'Entry speed inconsistent — trust the reference.';
  if (weakest.name === 'exit' && weakest.val < 80) return 'Earlier throttle application — commit to the exit.';
  if (weakest.name === 'exit' && weakest.val < 90) return 'Exit traction limited — smoother throttle ramp.';
  if (weakest.name === 'stability' && weakest.val < 80) return 'Steering inputs too sharp — smooth the rotation.';
  if (weakest.name === 'stability' && weakest.val < 90) return 'Slightly ragged through the apex — tighten up.';

  return 'Solid execution — small gains in transition phases.';
}

/**
 * Mini telemetry trace visualisation.
 * Renders a tiny sparkline of speed/throttle/brake through the corner.
 * Falls back to a 3-point speed strip if raw telemetry isn't available.
 */
function MicroTelemetry({ corner, perf: _perf, timeline }) {
  const hasTraces = timeline?.telemetry?.speed?.length > 0;

  if (hasTraces) {
    const speeds = timeline.telemetry.speed;
    const brakes = timeline.telemetry.brake;
    const throttles = timeline.telemetry.throttle;
    const maxSpeed = Math.max(...speeds, 1);
    const len = speeds.length;
    const w = 220;
    const h = 40;

    const toPath = (arr, maxVal) => {
      return arr.map((v, i) => {
        const x = (i / (len - 1)) * w;
        const y = h - (v / maxVal) * h;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      }).join(' ');
    };

    return (
      <div className="mt-2 rounded-md bg-zinc-900/60 border border-zinc-800/40 p-2">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[7px] text-white/20 uppercase tracking-widest font-bold">Corner Trace</span>
          <div className="flex items-center gap-2 ml-auto">
            <span className="flex items-center gap-0.5 text-[7px] text-blue-400/60"><span className="w-2 h-[2px] bg-blue-400 inline-block" /> Speed</span>
            <span className="flex items-center gap-0.5 text-[7px] text-red-400/60"><span className="w-2 h-[2px] bg-red-400 inline-block" /> Brake</span>
            <span className="flex items-center gap-0.5 text-[7px] text-emerald-400/60"><span className="w-2 h-[2px] bg-emerald-400 inline-block" /> Throttle</span>
          </div>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-10">
          <path d={toPath(brakes, 1)} fill="none" stroke="#f87171" strokeWidth="1" opacity="0.5" />
          <path d={toPath(throttles, 1)} fill="none" stroke="#34d399" strokeWidth="1" opacity="0.5" />
          <path d={toPath(speeds, maxSpeed)} fill="none" stroke="#60a5fa" strokeWidth="1.5" />
        </svg>
        {/* Phase markers */}
        {timeline.phases && (
          <div className="flex items-center gap-0.5 mt-1">
            {['braking', 'turnIn', 'apex', 'exit'].map(phase => {
              const p = timeline.phases[phase];
              if (!p) return null;
              const colors = {
                braking: 'bg-red-500/20 text-red-400',
                turnIn: 'bg-amber-500/20 text-amber-400',
                apex: 'bg-blue-500/20 text-blue-400',
                exit: 'bg-emerald-500/20 text-emerald-400',
              };
              return (
                <span key={phase} className={`text-[7px] font-bold px-1 py-0.5 rounded ${colors[phase]}`}>
                  {phase === 'turnIn' ? 'Turn-In' : phase.charAt(0).toUpperCase() + phase.slice(1)}
                  <span className="text-white/20 ml-0.5">{p.duration?.toFixed(1)}s</span>
                </span>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Fallback: 3-point speed strip (always available)
  const entry = corner.entrySpeed;
  const apex = corner.apexSpeed;
  const exit = corner.exitSpeed;
  const max = Math.max(entry || 0, apex || 0, exit || 0, 1);

  return (
    <div className="mt-2 rounded-md bg-zinc-900/60 border border-zinc-800/40 p-2">
      <div className="text-[7px] text-white/20 uppercase tracking-widest font-bold mb-1.5">Speed Profile</div>
      <div className="flex items-end gap-1 h-8">
        {[
          { label: 'Entry', val: entry, color: 'bg-zinc-500' },
          { label: 'Apex', val: apex, color: 'bg-blue-500' },
          { label: 'Exit', val: exit, color: 'bg-emerald-500' },
        ].map(({ label, val, color }) => (
          <div key={label} className="flex-1 flex flex-col items-center gap-0.5">
            <div
              className={`w-full rounded-t ${color} transition-all duration-300`}
              style={{ height: `${val ? (val / max) * 100 : 10}%`, opacity: val ? 0.7 : 0.2 }}
            />
            <span className="text-[8px] font-racing text-white/60">{formatSpeed(val)}</span>
            <span className="text-[6px] text-white/20 uppercase">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Fingerprint radar (when CornerTimeline is available).
 * Shows 5 key dimensions of the driver's execution.
 */
function FingerprintRadar({ fingerprint }) {
  if (!fingerprint) return null;

  const dims = [
    { key: 'brakingSmootness', label: 'Brake', color: '#f87171' },
    { key: 'steeringPrecision', label: 'Steer', color: '#fbbf24' },
    { key: 'lineOptimality', label: 'Line', color: '#60a5fa' },
    { key: 'carrySpeed', label: 'Carry', color: '#34d399' },
    { key: 'efficiency', label: 'Eff', color: '#a78bfa' },
  ];

  const size = 60;
  const cx = size / 2;
  const cy = size / 2;
  const r = 24;

  const points = dims.map((d, i) => {
    const angle = (i / dims.length) * Math.PI * 2 - Math.PI / 2;
    const val = fingerprint[d.key] ?? 0;
    return {
      ...d,
      val,
      x: cx + r * val * Math.cos(angle),
      y: cy + r * val * Math.sin(angle),
      labelX: cx + (r + 8) * Math.cos(angle),
      labelY: cy + (r + 8) * Math.sin(angle),
    };
  });

  const polygon = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="mt-2 rounded-md bg-zinc-900/60 border border-zinc-800/40 p-2">
      <div className="text-[7px] text-white/20 uppercase tracking-widest font-bold mb-1">Fingerprint</div>
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full" style={{ maxHeight: '70px' }}>
        {/* Grid rings */}
        {[0.25, 0.5, 0.75, 1.0].map(ring => (
          <circle key={ring} cx={cx} cy={cy} r={r * ring} fill="none" stroke="#27272a" strokeWidth="0.5" />
        ))}
        {/* Axes */}
        {points.map((p, i) => {
          const angle = (i / dims.length) * Math.PI * 2 - Math.PI / 2;
          return (
            <line
              key={i}
              x1={cx} y1={cy}
              x2={cx + r * Math.cos(angle)} y2={cy + r * Math.sin(angle)}
              stroke="#3f3f46" strokeWidth="0.5"
            />
          );
        })}
        {/* Fill */}
        <polygon points={polygon} fill="#60a5fa" fillOpacity="0.15" stroke="#60a5fa" strokeWidth="1" />
        {/* Points */}
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={1.5} fill={p.color} />
        ))}
        {/* Labels */}
        {points.map((p, i) => (
          <text
            key={i}
            x={p.labelX} y={p.labelY}
            textAnchor="middle" dominantBaseline="middle"
            style={{ fontSize: '4px', fill: '#71717a' }}
          >
            {p.label}
          </text>
        ))}
      </svg>
    </div>
  );
}

/**
 * @param {Object}   props
 * @param {Object}   props.corner           — CornerCard data (always available)
 * @param {Object}   props.cornerDef        — Static corner definition from map
 * @param {Object}   props.performance      — CornerPerformance data (Layer 2, may be null)
 * @param {Object}   props.timeline         — CornerTimeline data (Layer 3, may be null)
 * @param {Object}   props.coaching         — CoachingHook data (Layer 4, may be null)
 * @param {function} props.onClose          — Close the deep-dive panel
 */
export default function CornerDeepDive({
  corner,
  cornerDef,
  performance = null,
  timeline = null,
  coaching = null,
  onClose,
}) {
  const type = cornerDef?.type || corner?.type || 'unknown';
  const score = corner?.score;
  const scoreVerdict = getPhaseVerdict(score);

  // Phase scores — from CornerPerformance if available
  const phaseScores = useMemo(() => {
    if (performance?.score) {
      return {
        apex: performance.score.optimization,
        stability: performance.score.stability,
        exit: performance.score.exit,
        overall: performance.score.overall,
      };
    }
    return { apex: null, stability: null, exit: null, overall: score };
  }, [performance, score]);

  // Opportunity data
  const opportunity = performance?.opportunity || null;

  // Difficulty / Risk from corner card (computed upstream)
  const difficulty = corner?.importanceScore ?? timeline?.metrics?.importanceScore ?? null;
  const risk = corner?.riskLevel ?? timeline?.metrics?.riskLevel ?? null;

  // Coaching sentence
  const coachingTip = useMemo(() => generateCoaching(corner, performance, coaching), [corner, performance, coaching]);

  // Braking insight from coaching hook
  const brakeInsight = coaching?.brakePoint || null;
  const apexInsight = coaching?.apex || null;
  const exitInsight = coaching?.exit || null;

  if (!corner) return null;

  return (
    <TooltipProvider delayDuration={100}>
      <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/60 backdrop-blur-sm overflow-hidden animate-in slide-in-from-right-2 duration-200">
        {/* ─── Header ───────────────────────────────── */}
        <div className="flex items-center justify-between px-3 py-2.5 bg-gradient-to-r from-zinc-900/80 to-transparent border-b border-zinc-800/40">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg shrink-0" title={TYPE_LABELS[type] || type}>
              {TYPE_ICONS[type] || '•'}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black text-zinc-500 font-mono">
                  {corner.id?.replace('T', '#')}
                </span>
                <span className="text-xs font-bold text-white truncate">{corner.name}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[8px] text-zinc-500 uppercase">{TYPE_LABELS[type] || type}</span>
                {cornerDef?.sector && (
                  <span className="text-[8px] text-zinc-600">• S{cornerDef.sector}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Overall score badge */}
            <div className={`flex items-center gap-1 px-2 py-1 rounded-lg border ${scoreVerdict.ring} bg-zinc-900/60`}>
              <span className={`text-sm font-black font-racing ${scoreVerdict.color}`}>
                {score !== null && score !== undefined ? score.toFixed(0) : '—'}
              </span>
              <span className={`text-[8px] font-bold ${scoreVerdict.color}`}>{scoreVerdict.label}</span>
            </div>
            <button
              onClick={onClose}
              className="w-6 h-6 flex items-center justify-center rounded-md text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors"
              title="Close deep dive"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-3 space-y-2">
          {/* ─── Row 1: Key Metrics ────────────────── */}
          <div className="grid grid-cols-4 gap-1.5">
            {/* Speed Triplet */}
            <MetricCell label="Entry" value={formatSpeed(corner.entrySpeed)} unit="km/h" icon={<ChevronRight className="w-3 h-3 text-zinc-500" />} />
            <MetricCell label="Apex" value={formatSpeed(corner.apexSpeed)} unit="km/h" icon={<Target className="w-3 h-3 text-blue-400" />} accent />
            <MetricCell label="Exit" value={formatSpeed(corner.exitSpeed)} unit="km/h" icon={<Zap className="w-3 h-3 text-emerald-400" />} />
            {/* Delta */}
            <MetricCell
              label="Delta"
              value={formatMs(corner.deltaMs)}
              icon={corner.deltaMs < 0 ? <TrendingDown className="w-3 h-3 text-emerald-400" /> : corner.deltaMs > 0 ? <TrendingUp className="w-3 h-3 text-orange-400" /> : <Minus className="w-3 h-3 text-zinc-500" />}
              valueColor={corner.deltaMs < 0 ? 'text-emerald-400' : corner.deltaMs > 0 ? 'text-orange-400' : 'text-zinc-400'}
            />
          </div>

          {/* ─── Row 2: Difficulty + Risk + Opportunity ── */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {difficulty !== null && (() => {
              const ds = getDifficultyStyle(difficulty);
              return (
                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] font-bold ${ds.bg}`}>
                  <Gauge className={`w-3 h-3 ${ds.color}`} />
                  <span className={ds.color}>{ds.label}</span>
                  <span className="text-white/25 font-racing">{(difficulty * 100).toFixed(0)}</span>
                </div>
              );
            })()}
            {risk !== null && (() => {
              const rs = getRiskStyle(risk);
              return (
                <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border border-zinc-800/60 text-[9px] font-bold`}>
                  <ShieldAlert className={`w-3 h-3 ${rs.color}`} />
                  <span className={rs.color}>{rs.label}</span>
                  <span className="text-white/25 font-racing">{(risk * 100).toFixed(0)}</span>
                </div>
              );
            })()}
            {opportunity && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-orange-500/20 bg-orange-500/5 text-[9px] font-bold text-orange-400 cursor-help">
                    <AlertTriangle className="w-3 h-3" />
                    <span>{opportunity.timeLossMs > 0 ? `−${opportunity.timeLossMs.toFixed(0)}ms` : 'Clean'}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="bg-zinc-900 border-zinc-700 px-2 py-1">
                  <div className="text-[10px]">
                    <div>Exit delta: <span className="font-bold">{opportunity.exitDeltaKph?.toFixed(1)} km/h</span></div>
                    <div>Straight ahead: <span className="font-bold">{opportunity.straightLength?.toFixed(0)}m</span></div>
                  </div>
                </TooltipContent>
              </Tooltip>
            )}
            {corner.timeMs && (
              <span className="text-[9px] text-zinc-500 font-racing ml-auto">
                {(corner.timeMs / 1000).toFixed(3)}s
              </span>
            )}
          </div>

          {/* ─── Phase Score Bars ─────────────────── */}
          <div className="rounded-md bg-zinc-900/40 border border-zinc-800/30 p-2">
            <div className="text-[7px] text-white/20 uppercase tracking-widest font-bold mb-1.5">Phase Breakdown</div>
            <div className="space-y-1.5">
              {[
                { label: 'APEX', score: phaseScores.apex, desc: 'Apex speed optimisation' },
                { label: 'STABILITY', score: phaseScores.stability, desc: 'Steering smoothness' },
                { label: 'EXIT', score: phaseScores.exit, desc: 'Exit speed & traction' },
              ].map(phase => {
                const v = getPhaseVerdict(phase.score);
                return (
                  <div key={phase.label} className="flex items-center gap-2">
                    <span className="text-[8px] font-black text-white/25 uppercase tracking-wider w-14 shrink-0">{phase.label}</span>
                    <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${v.bg} rounded-full transition-all duration-500`}
                        style={{ width: `${phase.score ?? 0}%`, opacity: phase.score !== null ? 0.7 : 0.1 }}
                      />
                    </div>
                    <span className={`text-[9px] font-black w-8 text-right ${v.color}`}>
                      {phase.score !== null ? phase.score.toFixed(0) : '—'}
                    </span>
                    <span className={`text-[8px] font-bold ${v.color}`}>{v.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ─── Coaching Insight Blocks (Layer 4) ──── */}
          {(brakeInsight || apexInsight || exitInsight) && (
            <div className="grid grid-cols-3 gap-1.5">
              {brakeInsight && (
                <InsightBlock
                  label="Brake"
                  icon="🔴"
                  items={[
                    { k: 'Force', v: `${(brakeInsight.brakingForce * 100).toFixed(0)}%` },
                    { k: 'Trail', v: brakeInsight.hasTrailBraking ? `${(brakeInsight.trailBrakingDepth * 100).toFixed(0)}%` : 'No' },
                    { k: 'Style', v: brakeInsight.brakingStyle },
                    { k: 'Eff', v: formatPct(brakeInsight.efficiency) },
                  ]}
                />
              )}
              {apexInsight && (
                <InsightBlock
                  label="Apex"
                  icon="🔵"
                  items={[
                    { k: 'Type', v: apexInsight.apexType?.replace('_', ' ') },
                    { k: 'Offset', v: apexInsight.offsetDirection },
                    { k: 'Line', v: formatPct(apexInsight.lineOptimality) },
                  ]}
                />
              )}
              {exitInsight && (
                <InsightBlock
                  label="Exit"
                  icon="🟢"
                  items={[
                    { k: 'Style', v: exitInsight.exitStyle?.replace('_', ' ') },
                    { k: 'Recovery', v: `${exitInsight.speedRecoveryKph?.toFixed(0)} km/h` },
                    { k: 'Time opt', v: formatPct(exitInsight.timeOptimality) },
                  ]}
                />
              )}
            </div>
          )}

          {/* ─── Micro Telemetry ─────────────────── */}
          <MicroTelemetry corner={corner} perf={performance} timeline={timeline} />

          {/* ─── Fingerprint Radar (Layer 3) ──────── */}
          <FingerprintRadar fingerprint={timeline?.fingerprint} />

          {/* ─── Coaching Tip ────────────────────── */}
          {coachingTip && (
            <div className="flex items-start gap-2 px-2 py-1.5 rounded-lg bg-amber-500/5 border border-amber-500/15">
              <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-[9px] font-mono text-amber-300/70 leading-relaxed italic">{coachingTip}</p>
            </div>
          )}

          {/* ─── Data availability indicator ──────── */}
          <div className="flex items-center gap-1 pt-1">
            <DataDot available label="Card" />
            <DataDot available={!!performance} label="Perf" />
            <DataDot available={!!timeline} label="Timeline" />
            <DataDot available={!!coaching} label="Coaching" />
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}

// ── Sub-components ──────────────────────────────────────────

function MetricCell({ label, value, unit, icon, accent, valueColor }) {
  return (
    <div className="flex flex-col items-center p-1.5 rounded-md bg-zinc-900/40 border border-zinc-800/30">
      <div className="flex items-center gap-0.5 mb-0.5">
        {icon}
        <span className="text-[7px] text-white/20 uppercase tracking-wider">{label}</span>
      </div>
      <span className={`text-sm font-black font-racing ${valueColor || (accent ? 'text-blue-400' : 'text-white/80')}`}>
        {value}
      </span>
      {unit && <span className="text-[7px] text-white/15">{unit}</span>}
    </div>
  );
}

function InsightBlock({ label, icon, items }) {
  return (
    <div className="rounded-md bg-zinc-900/40 border border-zinc-800/30 p-1.5">
      <div className="flex items-center gap-1 mb-1">
        <span className="text-[10px]">{icon}</span>
        <span className="text-[8px] font-black text-white/30 uppercase tracking-wider">{label}</span>
      </div>
      <div className="space-y-0.5">
        {items.filter(i => i.v !== undefined && i.v !== null).map(({ k, v }) => (
          <div key={k} className="flex items-center justify-between">
            <span className="text-[7px] text-white/20">{k}</span>
            <span className="text-[8px] font-bold text-white/60 font-racing">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DataDot({ available, label }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex items-center gap-0.5 cursor-help">
          <div className={`w-1.5 h-1.5 rounded-full ${available ? 'bg-emerald-500' : 'bg-zinc-700'}`} />
          <span className={`text-[7px] ${available ? 'text-white/30' : 'text-white/10'}`}>{label}</span>
        </div>
      </TooltipTrigger>
      <TooltipContent side="top" className="bg-zinc-900 border-zinc-700 px-2 py-1">
        <span className="text-[10px]">{label}: {available ? 'Available' : 'Awaiting pipeline'}</span>
      </TooltipContent>
    </Tooltip>
  );
}

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Radio, Thermometer, Wind, Gauge, Brain,
  AlertTriangle, Target, Zap, ShieldCheck, Activity, GraduationCap, Trophy, Timer
} from 'lucide-react';

/**
 * PitCrewPanel - THE LIVING PIT CREW PAGE
 * 
 * Replaces AiInsightFeed. This is the Pit Chief's office.
 * Real messages from the Organ Grinder, not client-side heuristics.
 * Live weather, trail braking analysis, corner coaching, setup suggestions.
 * 
 * "When I have a problem, I want to talk to the organ grinder."
 */
export function PitCrewPanel({ session = {}, frame = {} }) {
  const [pitChiefMessages, setPitChiefMessages] = useState([]);
  const [trailBrakingData, setTrailBrakingData] = useState(null);
  const [standings, setStandings] = useState(null);
  const [hazards, setHazards] = useState(null);
  const [coachingMode, setCoachingMode] = useState(() => {
    try { return localStorage.getItem('ddre:coachingMode') === 'true'; } catch { return false; }
  });
  const messagesEndRef = useRef(null);
  const maxMessages = 30;

  // Detect if session allows coaching toggle (practice / testing only)
  const isPracticeSession = useMemo(() => {
    const t = (session?.type || session?.sessionType || 'practice').toLowerCase();
    return t.includes('practice') || t.includes('test') || t.includes('lone');
  }, [session]);

  // Sync coaching mode to backend + localStorage
  useEffect(() => {
    try { localStorage.setItem('ddre:coachingMode', coachingMode ? 'true' : 'false'); } catch {
      // localStorage may not be available in some environments
    }
    if (window.electronAPI?.coaching?.setCoachingMode) {
      window.electronAPI.coaching.setCoachingMode(coachingMode);
    }
  }, [coachingMode]);

  // On mount, restore coaching mode from backend if available
  useEffect(() => {
    if (!window.electronAPI?.coaching?.getCoachingMode) return;
    window.electronAPI.coaching.getCoachingMode().then((res) => {
      if (res?.ok && typeof res.enabled === 'boolean') {
        setCoachingMode(res.enabled);
      }
    }).catch(() => {});
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // 🔌 Subscribe to Pit Chief messages via IPC
  // ═══════════════════════════════════════════════════════════════

  useEffect(() => {
    if (!window.electronAPI?.coaching?.onPitChiefMessage) return;

    const cleanup = window.electronAPI.coaching.onPitChiefMessage((data) => {
      setPitChiefMessages((prev) => {
        const next = [...prev, {
          id: Date.now(),
          ...data,
          receivedAt: Date.now(),
        }];
        return next.slice(-maxMessages);
      });
    });

    return cleanup;
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // 🔌 Subscribe to telemetry:corners for trail braking data
  // ═══════════════════════════════════════════════════════════════

  useEffect(() => {
    // Try iRacing-specific API first, then generic liveTelemetry
    const api = window.electronAPI?.iracing?.onCorners
      || window.electronAPI?.liveTelemetry?.onCorners?.bind(null, 'iracing')
      || null;
    if (!api) return;

    const cleanup = api((data) => {
      if (data?.trailBraking && data?.trailBrakingSummary) {
        setTrailBrakingData({
          corners: data.trailBraking,
          summary: data.trailBrakingSummary,
          lapNumber: data.lapNumber,
          receivedAt: Date.now(),
        });
      }
    });

    return cleanup;
  }, []);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [pitChiefMessages]);

  // ═══════════════════════════════════════════════════════════════
  // 🔌 Subscribe to Pit Chief standings (live leaderboard)
  // ═══════════════════════════════════════════════════════════════

  useEffect(() => {
    if (!window.electronAPI?.coaching?.onPitChiefStandings) return;

    const cleanup = window.electronAPI.coaching.onPitChiefStandings((data) => {
      setStandings(data);
    });

    return cleanup;
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // 🔌 Subscribe to Pit Chief hazards (incident awareness)
  // ═══════════════════════════════════════════════════════════════

  useEffect(() => {
    if (!window.electronAPI?.coaching?.onPitChiefHazards) return;

    const cleanup = window.electronAPI.coaching.onPitChiefHazards((data) => {
      setHazards(data);
    });

    return cleanup;
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // 🌡️ Extract environment data from frame
  // ═══════════════════════════════════════════════════════════════

  const environment = useMemo(() => {
    const env = frame?.environment || frame?.weather || {};
    return {
      airTemp: env.airTemp ?? frame?.airTemp ?? session?.weather?.airTemp ?? null,
      trackTemp: env.trackTemp ?? frame?.trackTemp ?? session?.weather?.trackTemp ?? null,
      windSpeed: env.windVel ?? env.windSpeed ?? null,
      windDir: env.windDir ?? null,
      skies: env.skies ?? env.condition ?? session?.weather?.condition ?? 'Clear',
    };
  }, [frame, session]);

  // ═══════════════════════════════════════════════════════════════
  // 📊 Trail braking digest
  // ═══════════════════════════════════════════════════════════════

  const trailDigest = useMemo(() => {
    if (!trailBrakingData?.summary) return null;
    const s = trailBrakingData.summary;
    const scored = (trailBrakingData.corners || []).filter(c => c.applicable && c.analysis);
    const worst = [...scored].sort((a, b) => a.analysis.trailBrakeScore - b.analysis.trailBrakeScore).slice(0, 3);
    const best = [...scored].sort((a, b) => b.analysis.trailBrakeScore - a.analysis.trailBrakeScore).slice(0, 2);
    return {
      overallScore: s.overallScore || 0,
      pattern: s.pattern || 'unknown',
      scored: scored.length,
      worst: worst.map(c => ({
        id: c.cornerId,
        score: c.analysis.trailBrakeScore,
        coaching: c.analysis.coaching,
        diagnosis: c.analysis.diagnosis,
      })),
      best: best.map(c => ({
        id: c.cornerId,
        score: c.analysis.trailBrakeScore,
      })),
      lapNumber: trailBrakingData.lapNumber,
    };
  }, [trailBrakingData]);

  // ═══════════════════════════════════════════════════════════════
  // 🎨 Helpers
  // ═══════════════════════════════════════════════════════════════

  const getScoreColor = useCallback((score) => {
    if (score >= 75) return 'text-emerald-400';
    if (score >= 50) return 'text-amber-400';
    if (score >= 30) return 'text-orange-400';
    return 'text-rose-400';
  }, []);

  const getScoreBg = useCallback((score) => {
    if (score >= 75) return 'bg-emerald-500/10 border-emerald-500/20';
    if (score >= 50) return 'bg-amber-500/10 border-amber-500/20';
    if (score >= 30) return 'bg-orange-500/10 border-orange-500/20';
    return 'bg-rose-500/10 border-rose-500/20';
  }, []);

  const getIntentColor = useCallback((intent) => {
    if (!intent) return 'border-white/10';
    if (intent.includes('incident_ahead')) return 'border-red-500/60';
    if (intent.includes('yellow_flag')) return 'border-yellow-500/60';
    if (intent.includes('fastest_lap')) return 'border-yellow-500/40';
    if (intent.includes('lap_time_loss')) return 'border-orange-500/40';
    if (intent.includes('attack') || intent.includes('push')) return 'border-emerald-500/40';
    if (intent.includes('defend') || intent.includes('under_attack')) return 'border-rose-500/40';
    if (intent.includes('tyre') || intent.includes('fuel')) return 'border-amber-500/40';
    if (intent.includes('calm') || intent.includes('reset') || intent.includes('emotional')) return 'border-purple-500/40';
    if (intent.includes('trail_brak') || intent.includes('diagnose')) return 'border-cyan-500/40';
    return 'border-white/10';
  }, []);

  const getIntentIcon = useCallback((intent) => {
    if (!intent) return <Radio className="w-3.5 h-3.5 text-white/50" />;
    if (intent.includes('incident_ahead')) return <AlertTriangle className="w-3.5 h-3.5 text-red-400" />;
    if (intent.includes('yellow_flag')) return <AlertTriangle className="w-3.5 h-3.5 text-yellow-400" />;
    if (intent.includes('fastest_lap')) return <Trophy className="w-3.5 h-3.5 text-yellow-400" />;
    if (intent.includes('lap_time_loss')) return <Timer className="w-3.5 h-3.5 text-orange-400" />;
    if (intent.includes('attack') || intent.includes('push')) return <Zap className="w-3.5 h-3.5 text-emerald-400" />;
    if (intent.includes('defend')) return <ShieldCheck className="w-3.5 h-3.5 text-rose-400" />;
    if (intent.includes('tyre') || intent.includes('fuel')) return <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />;
    if (intent.includes('trail_brak') || intent.includes('diagnose')) return <Target className="w-3.5 h-3.5 text-cyan-400" />;
    if (intent.includes('calm') || intent.includes('reset')) return <Brain className="w-3.5 h-3.5 text-purple-400" />;
    return <Radio className="w-3.5 h-3.5 text-white/50" />;
  }, []);

  const patternLabel = useCallback((p) => {
    const map = {
      'binary_braker': 'On/Off Braking',
      'choppy_release': 'Choppy Release',
      'braking_too_deep': 'Braking Too Deep',
      'releasing_too_early': 'Early Release',
      'strong_trail_braker': 'Strong Trail Braker',
      'unknown': 'Analyzing...',
    };
    return map[p] || p;
  }, []);

  const formatTime = useCallback((ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // 🎨 RENDER
  // ═══════════════════════════════════════════════════════════════

  return (
    <div className="space-y-5 h-full flex flex-col">

      {/* ──────────────────────────────────────────────
          SECTION 1: CONDITIONS STRIP
          ────────────────────────────────────────────── */}
      <div className="grid grid-cols-4 gap-3">
        <ConditionCard
          icon={<Thermometer className="w-4 h-4 text-rose-400" />}
          label="Track"
          value={environment.trackTemp != null ? `${Math.round(environment.trackTemp)}°C` : '--'}
        />
        <ConditionCard
          icon={<Thermometer className="w-4 h-4 text-sky-400" />}
          label="Air"
          value={environment.airTemp != null ? `${Math.round(environment.airTemp)}°C` : '--'}
        />
        <ConditionCard
          icon={<Wind className="w-4 h-4 text-teal-400" />}
          label="Wind"
          value={environment.windSpeed != null ? `${(environment.windSpeed * 3.6).toFixed(0)} km/h` : '--'}
        />
        <ConditionCard
          icon={<Activity className="w-4 h-4 text-indigo-400" />}
          label="Skies"
          value={environment.skies || '--'}
        />
      </div>

      {/* ──────────────────────────────────────────────
          SECTION 1.5: STANDINGS — Session Fastest Lap + Top Teams
          ────────────────────────────────────────────── */}
      {standings && standings.entries?.length > 0 && (
        <div className="bg-white/[0.02] border border-white/[0.06] rounded-2xl p-4">
          {/* Session Fastest Lap - the big callout */}
          {standings.sessionBest && (
            <div className="flex items-center gap-3 mb-3">
              <Trophy className="w-5 h-5 text-yellow-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-yellow-400/60 block">
                  Fastest Lap
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-sm font-bold text-white/90 truncate">
                    {standings.sessionBest.teamName || standings.sessionBest.name}
                  </span>
                  <span className="text-[10px] text-white/40 font-mono">
                    #{standings.sessionBest.carNumber}
                  </span>
                  <span className="text-sm font-mono font-black text-yellow-400 ml-auto shrink-0">
                    {formatLapTime(standings.sessionBest.lapTime * 1000)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Top 5 teams by best lap */}
          <div className="space-y-1">
            <span className="text-[8px] font-black uppercase tracking-[0.15em] text-white/25 block mb-1.5">
              Field — {standings.totalCars} cars
            </span>
            {(() => {
              const sorted = standings.entries
                .filter(e => e.bestLapTime && e.bestLapTime > 0)
                .sort((a, b) => a.bestLapTime - b.bestLapTime)
                .slice(0, 5);
              const fastest = sorted[0]?.bestLapTime || 0;
              return sorted.map((entry, idx) => (
                <div
                  key={entry.carIdx}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg ${
                    entry.isSelf ? 'bg-game-color/10 border border-game-color/20' : 'bg-white/[0.02]'
                  }`}
                >
                  <span className={`text-[10px] font-mono font-black w-4 text-center ${
                    idx === 0 ? 'text-yellow-400' : 'text-white/30'
                  }`}>
                    {idx + 1}
                  </span>
                  <span className={`text-[10px] font-mono text-white/30 w-8`}>
                    #{entry.carNumber}
                  </span>
                  <span className={`text-[10px] font-medium flex-1 truncate ${
                    entry.isSelf ? 'text-game-color' : 'text-white/70'
                  }`}>
                    {entry.teamName || entry.name}
                  </span>
                  <span className="text-[10px] font-mono text-white/50">
                    {formatLapTime(entry.bestLapTime * 1000)}
                  </span>
                  {idx > 0 && (
                    <span className="text-[9px] font-mono text-white/25">
                      +{(entry.bestLapTime - fastest).toFixed(3)}
                    </span>
                  )}
                </div>
              ));
            })()}
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────
          SECTION 1.75: HAZARD AWARENESS — Yellow flags, incidents ahead
          ────────────────────────────────────────────── */}
      {(hazards?.yellowFlag || hazards?.caution || (hazards?.active?.length > 0)) && (
        <div className={`border rounded-2xl p-4 ${
          hazards.caution ? 'bg-yellow-500/10 border-yellow-500/40' :
          hazards.yellowFlag ? 'bg-yellow-500/5 border-yellow-500/20' :
          'bg-red-500/5 border-red-500/20'
        }`}>
          {/* Flag status */}
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className={`w-4 h-4 shrink-0 ${hazards.caution ? 'text-yellow-400 animate-pulse' : 'text-red-400'}`} />
            <span className={`text-[10px] font-black uppercase tracking-[0.15em] ${
              hazards.caution ? 'text-yellow-400' : hazards.yellowFlag ? 'text-yellow-400/70' : 'text-red-400/70'
            }`}>
              {hazards.caution ? 'FULL CAUTION' : hazards.yellowFlag ? 'Yellow Flag' : 'Incident Alert'}
            </span>
          </div>

          {/* Active hazards ahead */}
          {hazards.active?.filter(h => h.isAhead).length > 0 && (
            <div className="space-y-1">
              {hazards.active
                .filter(h => h.isAhead)
                .sort((a, b) => a.relativeDistPct - b.relativeDistPct)
                .slice(0, 3)
                .map((h) => (
                  <div
                    key={h.carIdx}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-red-500/10"
                  >
                    <span className="text-[10px] font-mono text-red-400/70">
                      #{h.carNumber}
                    </span>
                    <span className="text-[10px] font-medium text-white/70 flex-1 truncate">
                      {h.teamName || h.name}
                    </span>
                    <span className={`text-[9px] font-mono font-bold ${
                      h.relativeDistPct < 0.08 ? 'text-red-400' :
                      h.relativeDistPct < 0.15 ? 'text-orange-400' : 'text-yellow-400/70'
                    }`}>
                      {h.relativeDistPct < 0.08 ? 'IMMINENT' :
                       h.relativeDistPct < 0.15 ? 'CLOSE' : 'AHEAD'}
                    </span>
                    <span className="text-[9px] font-mono text-white/25">
                      ~{(h.relativeDistPct * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────────
          SECTION 2: COACHING MODE TOGGLE (Practice/Testing only)
          ────────────────────────────────────────────── */}
      {isPracticeSession && (
        <button
          onClick={() => setCoachingMode(!coachingMode)}
          className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border transition-all duration-300 ${
            coachingMode
              ? 'bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/15'
              : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <GraduationCap className={`w-4 h-4 ${coachingMode ? 'text-amber-400' : 'text-white/30'}`} />
            <span className={`text-[10px] font-black uppercase tracking-[0.15em] ${coachingMode ? 'text-amber-400/80' : 'text-white/30'}`}>
              Coaching
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[9px] text-white/25">
              {coachingMode ? 'Corner coaching active' : 'Strategy only'}
            </span>
            <div className={`w-8 h-4 rounded-full transition-all duration-300 relative ${
              coachingMode ? 'bg-amber-500/40' : 'bg-white/10'
            }`}>
              <div className={`absolute top-0.5 w-3 h-3 rounded-full transition-all duration-300 ${
                coachingMode ? 'left-4 bg-amber-400' : 'left-0.5 bg-white/30'
              }`} />
            </div>
          </div>
        </button>
      )}

      {/* ──────────────────────────────────────────────
          SECTION 2: TRAIL BRAKING ANALYSIS
          ────────────────────────────────────────────── */}
      {trailDigest && (
        <div className={`border rounded-2xl p-4 ${getScoreBg(trailDigest.overallScore)}`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-cyan-400" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-cyan-400/80">
                Trail Braking — Lap {trailDigest.lapNumber}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-lg font-mono font-black ${getScoreColor(trailDigest.overallScore)}`}>
                {trailDigest.overallScore}
              </span>
              <span className="text-[9px] text-white/40 font-bold">/100</span>
            </div>
          </div>

          {/* Pattern badge */}
          <div className="flex items-center gap-2 mb-3">
            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${getScoreBg(trailDigest.overallScore)}`}>
              {patternLabel(trailDigest.pattern)}
            </span>
            <span className="text-[9px] text-white/30">{trailDigest.scored} corners analyzed</span>
          </div>

          {/* Worst corners — coaching callouts */}
          {trailDigest.worst.length > 0 && (
            <div className="space-y-2">
              <span className="text-[9px] font-black uppercase tracking-[0.15em] text-white/30">Needs Work</span>
              {trailDigest.worst.map((c) => (
                <div key={c.id} className="flex items-start gap-2 bg-black/20 rounded-xl px-3 py-2">
                  <span className={`text-xs font-mono font-black min-w-[28px] ${getScoreColor(c.score)}`}>{c.score}</span>
                  <div className="flex-1">
                    <span className="text-[10px] font-bold text-white/80 block">{c.id}</span>
                    {c.coaching && (
                      <span className="text-[9px] text-white/50 leading-relaxed block mt-0.5">{c.coaching}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Best corners */}
          {trailDigest.best.length > 0 && (
            <div className="flex items-center gap-3 mt-3">
              <span className="text-[9px] text-white/30 font-bold">Strong:</span>
              {trailDigest.best.map((c) => (
                <span key={c.id} className="text-[9px] font-mono text-emerald-400/80 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                  {c.id} ({c.score})
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ──────────────────────────────────────────────
          SECTION 3: PIT CHIEF RADIO — LIVE MESSAGES
          ────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="flex items-center gap-2 mb-3 sticky top-0 z-10">
          <Radio className="w-4 h-4 text-game-color animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">
            Pit Chief Radio
          </span>
          <div className="flex-1" />
          {pitChiefMessages.length > 0 && (
            <span className="text-[9px] text-white/20 font-mono">
              {pitChiefMessages.length} messages
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin scrollbar-thumb-white/10 min-h-[200px]">
          {pitChiefMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Radio className="w-8 h-8 text-white/10 mb-3" />
              <span className="text-xs text-white/30 font-medium">Radio silent</span>
              <span className="text-[9px] text-white/15 mt-1">Pit Chief speaks when there{"'"}s something worth saying</span>
            </div>
          ) : (
            pitChiefMessages.map((msg) => (
              <div
                key={msg.id}
                className={`relative bg-white/5 border ${getIntentColor(msg.intent)} rounded-xl px-4 py-3 animate-in fade-in slide-in-from-right-2 duration-300`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    {getIntentIcon(msg.intent)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-white/90 leading-relaxed">
                      {msg.message}
                    </p>
                    <div className="flex items-center gap-3 mt-1.5">
                      {msg.intent && (
                        <span className="text-[8px] font-bold text-white/20 uppercase tracking-widest">
                          {msg.intent.replace(/_/g, ' ')}
                        </span>
                      )}
                      {msg.lap && (
                        <span className="text-[8px] text-white/15 font-mono">L{msg.lap}</span>
                      )}
                      <span className="text-[8px] text-white/15 font-mono">
                        {formatTime(msg.timestamp || msg.receivedAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* ──────────────────────────────────────────────
          SECTION 4: SESSION SUMMARY FOOTER
          ────────────────────────────────────────────── */}
      {session?.bestLap?.lapTime && (
        <div className="bg-game-color/5 border border-game-color/20 rounded-2xl p-4 text-center">
          <span className="text-[9px] font-black uppercase tracking-[0.3em] text-game-color/60 block mb-1">
            Best Lap
          </span>
          <span className="text-2xl font-mono font-black text-white tracking-tight">
            {formatLapTime(session.bestLap.lapTime)}
          </span>
          {session.bestLap.lapNumber && (
            <span className="text-[9px] text-white/25 block mt-0.5">Lap {session.bestLap.lapNumber}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// 🧩 Sub-Components
// ═══════════════════════════════════════════════════════════════════════

function ConditionCard({ icon, label, value }) {
  return (
    <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl px-3 py-2.5 flex flex-col items-center gap-1">
      {icon}
      <span className="text-[8px] font-black uppercase tracking-[0.15em] text-white/30">{label}</span>
      <span className="text-xs font-mono font-bold text-white/80">{value}</span>
    </div>
  );
}

// Helper
function formatLapTime(ms) {
  if (!ms || ms <= 0) return '--:--.---';
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
}

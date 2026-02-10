import React, { useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@core/components/ui/dialog';
import { Trophy, Target, TrendingUp, TrendingDown, Minus, Gauge, Timer } from 'lucide-react';

/**
 * TrackRecordComparison — Pop-out modal comparing current car vs track record (any car)
 * Shows sector splits, corner-by-corner speed comparison, and time deltas.
 *
 * Activated via a button in the live panel — only rendered when needed.
 */
export function TrackRecordComparison({ open, onOpenChange, currentBest, trackRecord, trackName }) {
  const formatTime = (ms) => {
    if (!ms || ms <= 0) return '--:--.---';
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = Math.floor(ms % 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
  };

  const formatDelta = (ms) => {
    if (ms === null || ms === undefined) return null;
    const sign = ms > 0 ? '+' : '';
    return `${sign}${(ms / 1000).toFixed(3)}s`;
  };

  const formatSpeed = (kph) => {
    if (!kph && kph !== 0) return '—';
    return `${Math.round(kph)}`;
  };

  // Build sector comparison
  const sectorComparison = useMemo(() => {
    if (!currentBest && !trackRecord) return [];
    const sectors = [];
    for (let i = 1; i <= 3; i++) {
      const currentMs = currentBest?.[`sector${i}Ms`] || null;
      const recordMs = trackRecord?.[`sector${i}Ms`] || null;
      const delta = (currentMs && recordMs) ? currentMs - recordMs : null;
      sectors.push({
        label: `S${i}`,
        currentMs,
        recordMs,
        delta,
      });
    }
    return sectors;
  }, [currentBest, trackRecord]);

  // Build corner-by-corner comparison by matching cornerId
  const cornerComparison = useMemo(() => {
    const recordCorners = trackRecord?.corners || [];
    const currentCorners = currentBest?.corners || [];

    if (recordCorners.length === 0 && currentCorners.length === 0) return [];

    // Build a map of record corners by cornerId
    const recordMap = new Map();
    recordCorners.forEach(c => {
      const id = c.cornerId || c.id;
      if (id) recordMap.set(id, c);
    });

    // Build a map of current corners by cornerId
    const currentMap = new Map();
    currentCorners.forEach(c => {
      const id = c.cornerId || c.id;
      if (id) currentMap.set(id, c);
    });

    // Merge all corner IDs (union)
    const allIds = new Set([...recordMap.keys(), ...currentMap.keys()]);

    // Sort by corner numeric order (T1, T2, ...)
    const sorted = [...allIds].sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, '')) || 0;
      const numB = parseInt(b.replace(/\D/g, '')) || 0;
      return numA - numB;
    });

    return sorted.map(id => {
      const rec = recordMap.get(id);
      const cur = currentMap.get(id);

      const recEntry = rec?.metrics?.entrySpeed ?? rec?.entrySpeed ?? null;
      const recApex = rec?.metrics?.minSpeed ?? rec?.apexSpeed ?? null;
      const recExit = rec?.metrics?.exitSpeed ?? rec?.exitSpeed ?? null;
      const recScore = rec?.score?.overall ?? rec?.score ?? null;

      const curEntry = cur?.metrics?.entrySpeed ?? cur?.entrySpeed ?? null;
      const curApex = cur?.metrics?.minSpeed ?? cur?.apexSpeed ?? null;
      const curExit = cur?.metrics?.exitSpeed ?? cur?.exitSpeed ?? null;
      const curScore = cur?.score?.overall ?? cur?.score ?? null;

      return {
        id,
        name: rec?.cornerName || cur?.cornerName || rec?.name || cur?.name || id,
        record: { entry: recEntry, apex: recApex, exit: recExit, score: recScore },
        current: { entry: curEntry, apex: curApex, exit: curExit, score: curScore },
        deltas: {
          entry: (curEntry != null && recEntry != null) ? curEntry - recEntry : null,
          apex: (curApex != null && recApex != null) ? curApex - recApex : null,
          exit: (curExit != null && recExit != null) ? curExit - recExit : null,
        }
      };
    });
  }, [currentBest, trackRecord]);

  const overallDelta = (currentBest?.lapTimeMs && trackRecord?.lapTimeMs)
    ? currentBest.lapTimeMs - trackRecord.lapTimeMs
    : null;

  const DeltaIndicator = ({ value, unit = 'kph', inverted = false }) => {
    if (value === null || value === undefined) return <span className="text-zinc-600">—</span>;
    // For speed: positive = faster in current (good unless inverted)
    // For time: positive = slower in current (bad)
    const isGood = inverted ? value > 0 : value < 0;
    const isBad = inverted ? value < 0 : value > 0;
    const absVal = Math.abs(value);

    if (absVal < 0.5 && unit === 'kph') return <Minus className="w-3 h-3 text-zinc-500 inline" />;

    return (
      <span className={`text-[9px] font-mono font-bold ${isGood ? 'text-emerald-400' : isBad ? 'text-rose-400' : 'text-zinc-500'}`}>
        {isGood ? '+' : '-'}{unit === 'kph' ? Math.round(absVal) : absVal.toFixed(3)}
      </span>
    );
  };

  const hasCurrentData = currentBest && currentBest.lapTimeMs > 0;
  const hasRecordData = trackRecord && trackRecord.lapTimeMs > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-zinc-950 border-zinc-800 text-white p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b border-zinc-800/60 bg-gradient-to-b from-zinc-900/50 to-transparent">
          <DialogTitle className="flex items-center gap-3 text-base font-black uppercase tracking-widest">
            <Trophy className="w-5 h-5 text-amber-400" />
            Track Record Comparison
          </DialogTitle>
          <DialogDescription className="text-xs text-zinc-500 uppercase tracking-wider font-bold mt-1">
            {trackName || 'Unknown Track'} — Cross-Car Performance Analysis
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-5 space-y-6 max-h-[70vh] overflow-y-auto scrollbar-thin scrollbar-thumb-zinc-800">

          {/* ═══ CAR COMPARISON HEADER ═══ */}
          <div className="grid grid-cols-2 gap-4">
            {/* Track Record Card */}
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="flex items-center gap-2 mb-3">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="text-[9px] font-black uppercase tracking-widest text-amber-400/70">Track Record</span>
              </div>
              <p className="text-xs font-bold text-white/80 truncate mb-1">{trackRecord?.carModel || 'No data'}</p>
              <span className="text-2xl font-mono font-black text-amber-400 tracking-tighter">
                {hasRecordData ? formatTime(trackRecord.lapTimeMs) : '--:--.---'}
              </span>
            </div>

            {/* Current Car Card */}
            <div className="bg-purple-500/5 border border-purple-500/20 rounded-xl p-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="flex items-center gap-2 mb-3">
                <Target className="w-4 h-4 text-purple-400" />
                <span className="text-[9px] font-black uppercase tracking-widest text-purple-400/70">Current Car Best</span>
              </div>
              <p className="text-xs font-bold text-white/80 truncate mb-1">{currentBest?.carModel || currentBest?.carName || 'No laps yet'}</p>
              <span className="text-2xl font-mono font-black text-purple-400 tracking-tighter">
                {hasCurrentData ? formatTime(currentBest.lapTimeMs) : '--:--.---'}
              </span>
            </div>
          </div>

          {/* ═══ OVERALL DELTA ═══ */}
          {overallDelta !== null && (
            <div className={`flex items-center justify-center gap-3 py-3 px-4 rounded-xl border ${
              overallDelta < 0 
                ? 'bg-emerald-500/5 border-emerald-500/20' 
                : overallDelta > 0 
                  ? 'bg-rose-500/5 border-rose-500/20'
                  : 'bg-zinc-800/30 border-zinc-700/30'
            }`}>
              {overallDelta < 0 ? (
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              ) : overallDelta > 0 ? (
                <TrendingDown className="w-4 h-4 text-rose-400" />
              ) : (
                <Minus className="w-4 h-4 text-zinc-400" />
              )}
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400">Gap</span>
              <span className={`text-lg font-mono font-black tracking-tighter ${
                overallDelta < 0 ? 'text-emerald-400' : overallDelta > 0 ? 'text-rose-400' : 'text-zinc-400'
              }`}>
                {formatDelta(overallDelta)}
              </span>
            </div>
          )}

          {/* ═══ SECTOR SPLITS ═══ */}
          {sectorComparison.some(s => s.currentMs || s.recordMs) && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Timer className="w-4 h-4 text-zinc-500" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Sector Splits</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {sectorComparison.map(s => (
                  <div key={s.label} className="bg-zinc-900/60 border border-zinc-800/50 rounded-lg p-3 text-center">
                    <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest block mb-2">{s.label}</span>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <Trophy className="w-3 h-3 text-amber-400/50" />
                        <span className="font-mono font-bold text-amber-400/80">
                          {s.recordMs ? (s.recordMs / 1000).toFixed(3) : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        <Target className="w-3 h-3 text-purple-400/50" />
                        <span className="font-mono font-bold text-purple-400/80">
                          {s.currentMs ? (s.currentMs / 1000).toFixed(3) : '—'}
                        </span>
                      </div>
                      {s.delta !== null && (
                        <div className={`text-[9px] font-mono font-bold mt-1 pt-1 border-t border-zinc-800/50 ${
                          s.delta < 0 ? 'text-emerald-400' : s.delta > 0 ? 'text-rose-400' : 'text-zinc-500'
                        }`}>
                          {s.delta > 0 ? '+' : ''}{(s.delta / 1000).toFixed(3)}s
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ═══ CORNER-BY-CORNER COMPARISON ═══ */}
          {cornerComparison.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Gauge className="w-4 h-4 text-zinc-500" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Corner-by-Corner</span>
                <div className="flex-1" />
                <div className="flex items-center gap-3 text-[8px] font-bold text-zinc-600 uppercase tracking-wider">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-amber-400/30" /> Record</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-purple-400/30" /> Current</span>
                </div>
              </div>

              {/* Column Headers */}
              <div className="grid grid-cols-[1fr_60px_60px_60px_60px_60px_60px_44px] gap-1 px-2 mb-1">
                <span className="text-[8px] font-black text-zinc-600 uppercase">Corner</span>
                <span className="text-[8px] font-black text-zinc-600 uppercase text-center" title="Entry Speed">Entry</span>
                <span className="text-[8px] font-black text-zinc-600 uppercase text-center">Δ</span>
                <span className="text-[8px] font-black text-zinc-600 uppercase text-center" title="Apex / Minimum Speed">Apex</span>
                <span className="text-[8px] font-black text-zinc-600 uppercase text-center">Δ</span>
                <span className="text-[8px] font-black text-zinc-600 uppercase text-center" title="Exit Speed">Exit</span>
                <span className="text-[8px] font-black text-zinc-600 uppercase text-center">Δ</span>
                <span className="text-[8px] font-black text-zinc-600 uppercase text-center">Score</span>
              </div>

              <div className="space-y-0.5">
                {cornerComparison.map((corner) => (
                  <div
                    key={corner.id}
                    className="grid grid-cols-[1fr_60px_60px_60px_60px_60px_60px_44px] gap-1 items-center bg-zinc-900/40 border border-zinc-800/30 rounded-lg px-2 py-1.5 hover:bg-zinc-900/60 transition-colors"
                  >
                    {/* Corner Name */}
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-zinc-400 truncate block">
                        {corner.id} <span className="text-zinc-600 font-normal">{corner.name.split('(')[0].trim().split(' ').slice(0, 2).join(' ')}</span>
                      </span>
                    </div>

                    {/* Entry: stacked Record / Current */}
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-mono text-amber-400/70">{formatSpeed(corner.record.entry)}</span>
                      <span className="text-[9px] font-mono text-purple-400/70">{formatSpeed(corner.current.entry)}</span>
                    </div>
                    <div className="text-center">
                      <DeltaIndicator value={corner.deltas.entry} unit="kph" inverted />
                    </div>

                    {/* Apex: stacked Record / Current */}
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-mono font-bold text-amber-400">{formatSpeed(corner.record.apex)}</span>
                      <span className="text-[9px] font-mono font-bold text-purple-400">{formatSpeed(corner.current.apex)}</span>
                    </div>
                    <div className="text-center">
                      <DeltaIndicator value={corner.deltas.apex} unit="kph" inverted />
                    </div>

                    {/* Exit: stacked Record / Current */}
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-mono text-amber-400/70">{formatSpeed(corner.record.exit)}</span>
                      <span className="text-[9px] font-mono text-purple-400/70">{formatSpeed(corner.current.exit)}</span>
                    </div>
                    <div className="text-center">
                      <DeltaIndicator value={corner.deltas.exit} unit="kph" inverted />
                    </div>

                    {/* Score comparison */}
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-mono text-amber-400/70">{corner.record.score != null ? Math.round(corner.record.score) : '—'}</span>
                      <span className="text-[9px] font-mono text-purple-400/70">{corner.current.score != null ? Math.round(corner.current.score) : '—'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty State */}
          {cornerComparison.length === 0 && !sectorComparison.some(s => s.currentMs || s.recordMs) && (
            <div className="text-center py-10">
              <Gauge className="w-10 h-10 text-zinc-700 mx-auto mb-3" />
              <p className="text-sm font-bold text-zinc-500">No corner data available yet</p>
              <p className="text-xs text-zinc-600 mt-1">Complete laps in both cars to unlock corner-by-corner comparison.</p>
            </div>
          )}

          {/* ═══ LEGEND ═══ */}
          <div className="flex items-center justify-center gap-6 pt-2 border-t border-zinc-800/40 text-[8px] font-bold text-zinc-600 uppercase tracking-wider">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> Faster in current car
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-400" /> Slower in current car
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Activity, AlertCircle } from 'lucide-react';
import useIRacingSession from '@/core/hooks/useIRacingSession';

/**
 * CornerAnalyticsPanel - Per-corner metrics display for Monza
 * Shows entry/apex/exit speeds, score, delta vs session best
 * Sorted by opportunity (lowest score first)
 */
export default function CornerAnalyticsPanel() {
  const session = useIRacingSession();
  const [cornerCards, setCornerCards] = useState([]);
  const [buffer, setBuffer] = useState([]);
  const updateTimerRef = useRef(null);
  const sessionKeyRef = useRef(null);

  useEffect(() => {
    if (!session?.lastCorners) return;

    const { sessionId, lapNumber, corners } = session.lastCorners;
    const currentKey = `${sessionId}:${session.context?.driver?.driverId || 'unknown'}`;

    // Reset buffer if session changed
    if (sessionKeyRef.current !== currentKey) {
      sessionKeyRef.current = currentKey;
      setBuffer([]);
    }

    // Update buffer (rolling 10 laps)
    setBuffer((prev) => {
      const updated = [{ lap: lapNumber, corners }, ...prev];
      return updated.slice(0, 10);
    });

    // Debounced UI update (500ms)
    if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    updateTimerRef.current = setTimeout(() => {
      if (!corners || corners.length === 0) {
        setCornerCards([]);
        return;
      }

      // Sort by score ascending (lowest = biggest opportunity)
      const sorted = [...corners]
        .map(c => ({
          id: c.id,
          name: c.name,
          score: c.score ?? 80,
          deltaMs: c.deltaMs,
          entrySpeed: c.entrySpeed ?? 0,
          apexSpeed: c.apexSpeed ?? 0,
          exitSpeed: c.exitSpeed ?? 0,
          timeMs: c.timeMs ?? 0,
        }))
        .sort((a, b) => a.score - b.score);

      setCornerCards(sorted);
    }, 500);

    return () => {
      if (updateTimerRef.current) clearTimeout(updateTimerRef.current);
    };
  }, [session?.lastCorners, session?.context?.driver?.driverId]);

  if (!session || !session.isConnected) {
    return (
      <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-zinc-500 uppercase flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            Corner Analytics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-zinc-500">
            <AlertCircle className="w-8 h-8 mb-2 opacity-20" />
            <p className="text-xs font-medium uppercase">Awaiting telemetry</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (cornerCards.length === 0) {
    return (
      <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-bold text-zinc-500 uppercase flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            Corner Analytics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-zinc-500">
            <AlertCircle className="w-8 h-8 mb-2 opacity-20" />
            <p className="text-xs font-medium uppercase">Complete a lap to see corner data</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getScoreBadgeColor = (score) => {
    if (score >= 95) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    if (score >= 85) return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    if (score >= 75) return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
  };

  const formatDelta = (deltaMs) => {
    if (deltaMs === null || deltaMs === undefined) return '--';
    const sign = deltaMs >= 0 ? '+' : '';
    return `${sign}${(deltaMs / 1000).toFixed(3)}s`;
  };

  return (
    <Card className="bg-zinc-950/40 border-zinc-800/50 backdrop-blur shadow-xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-bold text-zinc-500 uppercase flex items-center gap-2">
          <Activity className="w-4 h-4 text-blue-400" />
          Your Pit Crew — Corner Analysis
        </CardTitle>
        <p className="text-[10px] text-zinc-600 font-medium uppercase tracking-wide mt-1">
          Sorted by opportunity • {buffer.length} lap{buffer.length !== 1 ? 's' : ''} in buffer
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
          {cornerCards.map((corner, idx) => (
            <div
              key={corner.id}
              className="bg-zinc-900/50 border border-zinc-800/50 rounded-lg p-3 hover:border-blue-500/30 transition-colors"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-zinc-600 w-6">#{idx + 1}</span>
                  <h4 className="text-sm font-bold text-white">{corner.name}</h4>
                </div>
                <Badge className={`${getScoreBadgeColor(corner.score)} font-mono text-xs`}>
                  {corner.score.toFixed(0)}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="bg-zinc-950/50 rounded p-2">
                  <div className="text-zinc-500 font-medium uppercase text-[9px] mb-1">Entry</div>
                  <div className="text-white font-mono font-bold">{Math.round(corner.entrySpeed)} km/h</div>
                </div>
                <div className="bg-zinc-950/50 rounded p-2">
                  <div className="text-zinc-500 font-medium uppercase text-[9px] mb-1">Apex</div>
                  <div className="text-blue-400 font-mono font-bold">{Math.round(corner.apexSpeed)} km/h</div>
                </div>
                <div className="bg-zinc-950/50 rounded p-2">
                  <div className="text-zinc-500 font-medium uppercase text-[9px] mb-1">Exit</div>
                  <div className="text-white font-mono font-bold">{Math.round(corner.exitSpeed)} km/h</div>
                </div>
              </div>

              <div className="flex items-center justify-between mt-2 pt-2 border-t border-zinc-800/50">
                <div className="flex items-center gap-1 text-[10px] text-zinc-500 font-medium">
                  {corner.deltaMs !== null && corner.deltaMs !== undefined && (
                    <>
                      {corner.deltaMs < 0 ? (
                        <TrendingDown className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <TrendingUp className="w-3 h-3 text-orange-400" />
                      )}
                      <span className={corner.deltaMs < 0 ? 'text-emerald-400' : 'text-orange-400'}>
                        {formatDelta(corner.deltaMs)}
                      </span>
                    </>
                  )}
                </div>
                <div className="text-[10px] text-zinc-600 font-mono">
                  {(corner.timeMs / 1000).toFixed(2)}s
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

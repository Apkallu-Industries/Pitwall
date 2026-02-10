import React from 'react';
import { Card, CardContent } from '@core/components/ui/card';
import { Badge } from '@core/components/ui/badge';
import { Mic, AlertTriangle } from 'lucide-react';

const formatTime = (timestamp) => {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  return d.toLocaleTimeString();
};

export default function ASRDebugPanel({ state, result, error }) {
  return (
    <div className="fixed bottom-6 left-6 z-50 w-96">
      <Card className="bg-white/5/80 border-white/10 shadow-2xl shadow-black/40">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm text-white">
              <Mic className="w-4 h-4 text-cyan-400" />
              <span>ASR Debug</span>
            </div>
            <Badge variant="outline" className="border-white/15 text-xs capitalize">
              {state || 'idle'}
            </Badge>
          </div>

          {result?.transcript ? (
            <div className="space-y-1">
              <div className="text-xs text-white/80">Last transcript ({formatTime(result.ts)}):</div>
              <div className="text-sm text-white bg-white/10/70 border border-white/15 rounded p-2">
                {result.transcript}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-white/60">
                <span>Confidence: {result.confidence ?? 'n/a'}</span>
                <span>Source: {result.source || 'unknown'}</span>
                {result.durationMs ? <span>Duration: {Math.round(result.durationMs)} ms</span> : null}
              </div>
            </div>
          ) : (
            <div className="text-xs text-white/60">No transcript yet. Hold push-to-talk to capture audio.</div>
          )}

          {error ? (
            <div className="flex items-start gap-2 text-amber-300 text-xs bg-amber-500/10 border border-amber-500/30 rounded p-2">
              <AlertTriangle className="w-4 h-4" />
              <div>{error.message || String(error)}</div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

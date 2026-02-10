import React, { useEffect, useState } from 'react';
import { 
  GitCommit, 
  History, 
  ArrowUpRight, 
  Flame, 
  Zap, 
  Target, 
  Globe 
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { getEvolutionHistory } from '@/lib/ArchetypeEvolutionService';

const ARCHETYPE_COLORS = {
  oracle: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
  relentless: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10',
  architect: 'text-purple-400 border-purple-500/30 bg-purple-500/10',
  prophet_slayer: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
  untethered: 'text-white/70 border-white/30/30 bg-white/30/10'
};

const ARCHETYPE_ICONS = {
  oracle: <Target className="w-4 h-4" />,
  relentless: <Zap className="w-4 h-4" />,
  architect: <Globe className="w-4 h-4" />,
  prophet_slayer: <Flame className="w-4 h-4" />,
  untethered: <GitCommit className="w-4 h-4" />
};

export default function EvolutionTimeline() {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    setHistory(getEvolutionHistory().reverse()); // Newest first
  }, []);

  if (history.length === 0) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-12 flex flex-col items-center justify-center text-center">
          <History className="w-12 h-12 text-white/30 mb-4 animate-pulse" />
          <h3 className="text-white font-medium mb-2">The Journey Begins</h3>
          <p className="text-white/60 text-sm max-w-[280px]">
            Every driver starts as a blank canvas. Complete more sessions to trigger your first mythic evolution.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-white font-bold flex items-center gap-2">
          <History className="w-5 h-5 text-game-color" />
          The Evolution Timeline
        </h3>
        <Badge variant="outline" className="text-white/70 border-white/10">
          {history.length} Identity Shifts Recorded
        </Badge>
      </div>

      <div className="relative pl-6 space-y-8 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-white/10">
        {history.map((shift, idx) => (
          <div key={shift.id} className="relative group">
            {/* Timeline Dot */}
            <div className={`absolute -left-[31px] top-1.5 p-1 rounded-full border-2 border-white/5 z-10 
              ${ARCHETYPE_COLORS[shift.to] || ARCHETYPE_COLORS.untethered}`}>
              {ARCHETYPE_ICONS[shift.to] || ARCHETYPE_ICONS.untethered}
            </div>

            <div className="bg-black/40 border border-white/10/50 rounded-xl p-4 transition-all hover:border-white/15 hover:bg-black/60">
              <div className="flex items-center justify-between gap-4 mb-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={`px-2 py-0 h-5 text-[10px] uppercase font-bold tracking-wider rounded-md
                    ${ARCHETYPE_COLORS[shift.to] || ARCHETYPE_COLORS.untethered}`}>
                    {shift.to.replace('_', ' ')}
                  </Badge>
                  <ArrowUpRight className="w-3 h-3 text-white/40" />
                  <span className="text-white/60 text-[10px] font-mono">
                    {new Date(shift.timestamp).toLocaleDateString()} at {new Date(shift.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                {idx === 0 && (
                  <Badge className="bg-game-color/20 text-game-color border-game-color/30 text-[9px] animate-pulse">
                    CURRENT STATE
                  </Badge>
                )}
              </div>

              <h4 className="text-white text-sm font-semibold mb-1">{shift.catalyst}</h4>
              <p className="text-white/70 text-xs leading-relaxed italic opacity-80 mb-3">
                "{shift.mythos}"
              </p>

              {shift.performance && (
                <div className="flex flex-wrap gap-2">
                   <Badge variant="secondary" className="bg-white/5 border-white/10 text-[10px] text-white/90">
                    {shift.performance.track}
                  </Badge>
                  <Badge variant="secondary" className="bg-white/5 border-white/10 text-[10px] text-white/90">
                    {shift.performance.weather}
                  </Badge>
                  {shift.performance.delta > 0 && (
                    <Badge variant="secondary" className="bg-emerald-500/10 border-emerald-500/20 text-[10px] text-emerald-400">
                      -{shift.performance.delta.toFixed(3)}s Improvement
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

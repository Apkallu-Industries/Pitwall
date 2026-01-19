import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { 
  Trophy, 
  TrendingUp, 
  Target, 
  Map, 
  ChevronRight,
  Sparkles,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";

export default function ProgressionDashboard() {
  const [progression, setProgression] = useState(null);

  useEffect(() => {
    // Listen for progression updates (session end/milestone unlocks)
    const unsubscribe = window.electronAPI.iracing.onDriverProgressionUpdated((data) => {
        setProgression(data);
    });

    return () => unsubscribe();
  }, []);

  if (!progression) return null;

  const { evolution, plan, unlockedMilestones } = progression;

  return (
    <div className="flex flex-col gap-4 w-full p-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
      
      {/* 1. Mastery Path Header */}
      <div className="flex items-center justify-between bg-white/5/60 border border-white/5 backdrop-blur-xl p-4 rounded-xl shadow-2xl overflow-hidden relative">
        <div className="absolute top-0 right-0 p-8 bg-purple-500/10 blur-[60px] rounded-full -mr-10 -mt-10"></div>
        
        <div className="flex items-center gap-4 relative z-10">
            <div className="p-3 bg-purple-500/10 rounded-lg border border-purple-500/20">
                <Map className="w-6 h-6 text-purple-400" />
            </div>
            <div className="flex flex-col">
                <span className="text-[10px] text-white/40 uppercase font-black tracking-widest">Active Mastery Path</span>
                <h2 className="text-xl font-black italic tracking-tight text-white uppercase">The Perfectionist</h2>
            </div>
        </div>

        <div className="flex items-center gap-2 relative z-10">
            <Badge variant="outline" className="bg-green-500/5 text-green-400 border-green-500/20 font-black italic">
                EVOLVING
            </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* 2. Evolution Snapshot (Skill Deltas) */}
        <Card className="bg-white/5/40 border-white/10/50 backdrop-blur-md">
            <CardHeader className="pb-2 border-b border-white/5">
                <CardTitle className="text-[10px] items-center gap-2 text-white/40 uppercase font-black tracking-widest flex">
                    <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                    30-Day Evolution
                </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
                <div className="grid grid-cols-2 gap-4">
                    {evolution && Object.entries(evolution.deltas).map(([axis, delta]) => (
                        <div key={axis} className="flex flex-col gap-1">
                            <span className="text-[10px] text-white/30 capitalize">{axis.replace(/([A-Z])/g, ' $1')}</span>
                            <div className="flex items-baseline gap-2">
                                <span className={`text-lg font-black font-mono ${delta > 0 ? 'text-green-400' : delta < 0 ? 'text-rose-400' : 'text-white/40'}`}>
                                    {delta >= 0 ? '+' : ''}{delta.toFixed(1)}%
                                </span>
                                {Math.abs(delta) < 2 && (
                                     <TooltipProvider>
                                        <Tooltip>
                                            <TooltipTrigger>
                                                <Badge variant="outline" className="h-3.5 rounded-sm px-1 text-[8px] opacity-40 border-white/5">PLATEAU</Badge>
                                            </TooltipTrigger>
                                            <TooltipContent className="bg-white/5 border-white/10 text-[10px] text-white/60">
                                                Skill growth stalled. New drills required.
                                            </TooltipContent>
                                        </Tooltip>
                                    </TooltipProvider>
                                )}
                            </div>
                        </div>
                    ))}
                    {!evolution && (
                        <div className="col-span-2 py-8 flex items-center justify-center">
                            <span className="text-[10px] text-white/20 uppercase font-bold tracking-widest">Establishing Base-line Data...</span>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>

        {/* 3. Training Plan (Drills) */}
        <Card className="bg-white/5/40 border-white/10/50 backdrop-blur-md border-l-purple-500/30 border-l-2">
            <CardHeader className="pb-2 border-b border-white/5">
                <CardTitle className="text-[10px] items-center gap-2 text-white/40 uppercase font-black tracking-widest flex">
                    <Target className="w-3.5 h-3.5 text-purple-400" />
                    Recommended Coaching Plan
                </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 flex flex-col gap-4">
                {plan ? (
                    <>
                        <div className="flex flex-col gap-1">
                            <span className="text-xs font-bold text-white uppercase tracking-tight">Focus: {plan.focusAxis.replace(/([A-Z])/g, ' $1')}</span>
                            <p className="text-[11px] text-white/60 leading-relaxed italic">
                                "{plan.summary}"
                            </p>
                        </div>
                        
                        <div className="flex flex-col gap-2">
                            {plan.drills.map((drill) => (
                                <div key={drill.id} className="group p-3 bg-white/[0.03] border border-white/5 rounded-lg hover:bg-white/[0.05] transition-colors relative overflow-hidden">
                                     <div className="absolute top-0 right-0 p-4 bg-purple-500/5 -mr-4 -mt-4 rounded-full"></div>
                                     <div className="flex items-start justify-between relative z-10">
                                        <div className="flex flex-col gap-1">
                                            <span className="text-[10px] text-purple-400 font-black uppercase tracking-tighter flex items-center gap-1">
                                                <Sparkles className="w-2.5 h-2.5" />
                                                Active Drill
                                            </span>
                                            <h4 className="text-sm font-black text-white italic tracking-tight uppercase">{drill.label}</h4>
                                            <p className="text-[10px] text-white/40 max-w-[200px] leading-tight mt-1">{drill.instruction}</p>
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-white/10 group-hover:text-purple-400 transition-colors mt-2" />
                                     </div>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="py-8 flex items-center justify-center">
                        <span className="text-[10px] text-white/20 uppercase font-bold tracking-widest">Generating Curriculum...</span>
                    </div>
                )}
            </CardContent>
        </Card>

      </div>

      {/* 4. Achievement Feed (New Milestones) */}
      <AnimatePresence>
        {unlockedMilestones && unlockedMilestones.length > 0 && (
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3"
            >
                {unlockedMilestones.map((mId) => (
                    <div key={mId} className="flex items-center gap-3 p-3 bg-green-500/10 border border-green-500/20 rounded-xl">
                        <div className="p-2 bg-green-500/20 rounded-lg">
                            <Trophy className="w-5 h-5 text-green-400" />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-[8px] text-green-400/60 uppercase font-black">Milestone Unlocked</span>
                            <span className="text-xs font-black text-white uppercase italic tracking-tight">
                                {mId.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                            </span>
                        </div>
                    </div>
                ))}
            </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

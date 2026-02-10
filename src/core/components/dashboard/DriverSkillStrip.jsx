import React, { useState, useEffect } from 'react';
import { Badge } from "@core/components/ui/badge";
import { 
  Users, 
  Target, 
  Zap, 
  Activity, 
  BarChart3, 
  TrendingUp,
  Info 
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";
import { motion, AnimatePresence } from 'framer-motion';

export default function DriverSkillStrip({ skillProfile }) {
  const [profile, setProfile] = useState(skillProfile);

  useEffect(() => {
    // Listen for real-time skill updates
    const unsubscribe = window.electronAPI.iracing.onDriverSkillUpdated((newProfile) => {
        setProfile(newProfile);
    });

    return () => unsubscribe();
  }, []);

  if (!profile) return null;

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-cyan-400';
    if (score >= 60) return 'text-yellow-400';
    return 'text-rose-400';
  };

  const axes = [
    { label: 'Braking', value: profile.brakingControl, icon: Target },
    { label: 'Steering', value: profile.steeringDiscipline, icon: Activity },
    { label: 'Throttle', value: profile.throttleDiscipline, icon: Zap },
    { label: 'Consistency', value: profile.consistency, icon: BarChart3 },
    { label: 'Adaptability', value: profile.adaptability, icon: TrendingUp },
  ];

  return (
    <div className="flex flex-col bg-black/60 border-y border-white/5 backdrop-blur-md overflow-hidden">
      {/* Archetype Header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/[0.03]">
        <div className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-purple-400" />
            <span className="text-[10px] text-white/40 uppercase font-black tracking-widest">Driver Archetype</span>
            <div className="flex items-center gap-1.5 ml-1">
                <span className="text-sm font-black italic text-white tracking-tight uppercase">
                    {profile.archetype}
                </span>
                {profile.secondaryArchetype && (
                    <Badge variant="outline" className="h-4 px-1.5 text-[8px] border-white/10 text-white/40 uppercase font-bold">
                        {profile.secondaryArchetype}
                    </Badge>
                )}
            </div>
        </div>

        <div className="flex items-center gap-2">
             <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger>
                        <div className="flex items-center gap-1.5 group cursor-help">
                            <span className="text-[10px] text-white/20 group-hover:text-white/40 transition-colors uppercase font-bold">
                                Confidence: {profile.confidence.toFixed(0)}%
                            </span>
                            <Info className="w-3 h-3 text-white/10 group-hover:text-purple-400 transition-colors" />
                        </div>
                    </TooltipTrigger>
                    <TooltipContent className="bg-white/5 border-white/10 text-[11px] max-w-[240px] text-white/80 p-2 shadow-2xl">
                        <p>
                            Judged against hardware Tier {profile.gearTier || '?'}. 
                            Expectations scaled for {profile.gearTier >= 4 ? 'Elite Loadcell/DD precision.' : 'Standard Hall-effect resolution.'}
                        </p>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        </div>
      </div>

      {/* Axis Stats Bar */}
      <div className="flex items-center gap-6 px-4 py-2 overflow-x-auto no-scrollbar">
        {axes.map((axis, i) => (
            <div key={axis.label} className="flex flex-col items-center min-w-[60px]">
                <div className="flex items-center gap-1 mb-0.5">
                    <axis.icon className="w-2.5 h-2.5 text-white/20" />
                    <span className="text-[8px] text-white/30 uppercase font-black tracking-tighter">{axis.label}</span>
                </div>
                <div className="flex items-baseline gap-0.5">
                    <span className={`text-sm font-mono font-black ${getScoreColor(axis.value)}`}>
                        {axis.value.toFixed(0)}
                    </span>
                    <span className="text-[8px] text-white/10 font-bold">%</span>
                </div>
                {/* Micro spark-bar */}
                <div className="w-8 h-1 bg-white/5 rounded-full mt-1 overflow-hidden">
                    <motion.div 
                        className={`h-full ${getScoreColor(axis.value).replace('text-', 'bg-')}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${axis.value}%` }}
                        transition={{ duration: 1, delay: i * 0.1 }}
                    />
                </div>
            </div>
        ))}
      </div>
    </div>
  );
}

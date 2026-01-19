import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { 
  Activity, 
  Map as MapIcon, 
  Info, 
  ChevronRight, 
  Target, 
  Zap, 
  Shield,
  HelpCircle,
  TrendingUp,
  TrendingDown,
  Minus 
} from 'lucide-react';
import HeatmapTutorial from './HeatmapTutorial';
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";

/**
 * Corner Mastery Heatmap Component
 * Visualizes per-sector technical performance with game-aware themes.
 */
export default function CornerMasteryHeatmap({ sectorDNA, trackMastery, sectorTrends, className }) {
  const [activeDimension, setActiveDimension] = useState('performance');
  const [showTutorial, setShowTutorial] = useState(false);

  // Hardcoded dimensions for the heatmap toggle
  const dimensions = [
    { id: 'performance', label: 'Overall', icon: Activity, color: 'text-purple-400' },
    { id: 'consistency', label: 'Consistency', icon: Target, color: 'text-blue-400' },
    { id: 'slipMastery', label: 'Mastery', icon: Zap, color: 'text-amber-400' },
    { id: 'sympathy', label: 'Sympathy', icon: Shield, color: 'text-rose-400' },
  ];

  // Helper to get color based on score and game context
  const getHeatmapColor = (score) => {
    if (score === undefined || score === null) return 'bg-white/10/20';
    
    // Scale: 0-60 (Red), 60-85 (Yellow/Orange), 85-95 (Green), 95-100 (Elite/Game Color)
    if (score < 60) return 'bg-rose-500/40 shadow-[0_0_10px_rgba(244,63,94,0.2)]';
    if (score < 80) return 'bg-amber-500/40 shadow-[0_0_10px_rgba(245,158,11,0.2)]';
    if (score < 92) return 'bg-emerald-500/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]';
    return 'bg-purple-500/60 shadow-[0_0_15px_rgba(168,85,247,0.4)] border border-purple-400/50';
  };

  const getScoreValue = (sectorData, dimension) => {
    if (!sectorData) return 0;
    if (dimension === 'performance') {
      // Average of available scores
      const scores = Object.values(sectorData).filter(v => typeof v === 'number');
      return scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
    }
    return sectorData[dimension] || 0;
  };

  // Convert sectorDNA to a sorted array for the grid
  const sectors = Object.entries(sectorDNA || {})
    .sort(([a], [b]) => parseInt(a) - parseInt(b))
    .map(([id, data]) => ({
      id,
      score: getScoreValue(data, activeDimension),
      allScores: data
    }));

  if (!sectorDNA || sectors.length === 0) {
    return (
      <Card className={`bg-white/5/50 border-white/10/50 ${className}`}>
        <CardContent className="h-[200px] flex flex-col items-center justify-center text-white/60 gap-2">
           <MapIcon className="w-8 h-8 opacity-20" />
           <p className="text-xs font-bold uppercase tracking-widest opacity-40">No Sector Data Available</p>
           <p className="text-[10px] opacity-30">Complete a lap to generate mastery maps</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`bg-white/5/50 border-white/10/50 backdrop-blur-sm overflow-hidden ${className}`}>
      <CardHeader className="pb-2 border-b border-white/10/50">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-bold text-white/60 uppercase tracking-widest flex items-center gap-2">
             <MapIcon className="w-3.5 h-3.5" /> Sector Technical Mastery
             {trackMastery !== undefined && (
               <div className="ml-2 px-2 py-0.5 bg-purple-500/10 border border-purple-500/20 rounded text-purple-400 text-[9px] font-black">
                 {trackMastery}% MASTERY
               </div>
             )}
          </CardTitle>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setShowTutorial(true)}
              className="p-1.5 mr-2 rounded-md bg-purple-500/10 border border-purple-500/20 text-purple-400 hover:bg-purple-500/20 transition-all duration-200"
              title="Technical Tutorial"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            {dimensions.map((d) => (
              <button
                key={d.id}
                onClick={() => setActiveDimension(d.id)}
                className={`p-1.5 rounded-md transition-all duration-200 border ${
                  activeDimension === d.id 
                    ? `bg-white/10 border-white/15 ${d.color}` 
                    : 'bg-transparent border-transparent text-white/60 hover:text-white'
                }`}
                title={d.label}
              >
                <d.icon className="w-3 h-3" />
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-4 pb-4">
        <div className="flex flex-wrap gap-1.5 justify-center">
          {sectors.map((s, idx) => (
            <TooltipProvider key={s.id}>
              <Tooltip delayDuration={100}>
                <TooltipTrigger asChild>
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: idx * 0.05 }}
                    className={`
                      w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex flex-col items-center justify-center 
                      cursor-default transition-all duration-300 relative group
                      ${getHeatmapColor(s.score)}
                    `}
                  >
                    <span className="text-[10px] font-black text-white/90 drop-shadow-md">S{s.id}</span>
                    <span className="text-[8px] font-bold text-white/60 -mt-1">{s.score}%</span>
                    
                    {/* Sector Trends */}
                    {sectorTrends && sectorTrends[s.id] && (
                      <div className="absolute -top-1 -right-1 p-0.5 rounded-full bg-white/5 border border-white/10">
                        {sectorTrends[s.id] === 'up' && <TrendingUp className="w-2 h-2 text-emerald-400" />}
                        {sectorTrends[s.id] === 'down' && <TrendingDown className="w-2 h-2 text-rose-400" />}
                        {sectorTrends[s.id] === 'stable' && <Minus className="w-2 h-2 text-white/60" />}
                      </div>
                    )}
                    
                    {/* Progress Bar / Inner Glow */}
                    <div 
                      className="absolute bottom-1 left-1 right-1 h-0.5 bg-white/20 rounded-full overflow-hidden"
                    >
                      <div 
                        className="h-full bg-white/60" 
                        style={{ width: `${s.score}%` }}
                      />
                    </div>
                  </motion.div>
                </TooltipTrigger>
                <TooltipContent className="bg-black border-white/10 text-[10px] p-3 shadow-2xl">
                  <div className="space-y-2 min-w-[120px]">
                    <div className="flex justify-between items-center border-b border-white/10 pb-1 mb-1">
                      <span className="font-bold text-white uppercase tracking-tighter">Sector {s.id}</span>
                      <span className="text-white/60">{s.score}% Match</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-white/80">
                      <span>Smoothness:</span> <span className="text-white text-right font-mono">{s.allScores.smoothness}%</span>
                      <span>Slip Mastery:</span> <span className="text-white text-right font-mono">{s.allScores.slipMastery}%</span>
                      <span>Mechanical Sympathy:</span> <span className="text-white text-right font-mono">{s.allScores.sympathy}%</span>
                    </div>
                    {sectorTrends && sectorTrends[s.id] && (
                      <div className="pt-2 border-t border-white/10 mt-1 flex items-center gap-2">
                        {sectorTrends[s.id] === 'up' && <TrendingUp className="w-3 h-3 text-emerald-400" />}
                        {sectorTrends[s.id] === 'down' && <TrendingDown className="w-3 h-3 text-rose-400" />}
                        {sectorTrends[s.id] === 'stable' && <Minus className="w-3 h-3 text-white/60" />}
                        <span className="text-white/80 font-bold uppercase tracking-tighter">
                          Performance {sectorTrends[s.id]} vs Average
                        </span>
                      </div>
                    )}
                  </div>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ))}
        </div>
        
        <div className="mt-4 flex items-center justify-between text-[9px] text-white/40 uppercase tracking-tighter font-bold">
           <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded bg-rose-500/40" /> Weak
           </div>
           <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded bg-amber-500/40" /> Room for Growth
           </div>
           <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded bg-emerald-500/40" /> Optimal
           </div>
           <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded bg-purple-500/60" /> Elite
           </div>
        </div>
      </CardContent>

      <HeatmapTutorial 
        isOpen={showTutorial} 
        onClose={() => setShowTutorial(false)} 
      />
    </Card>
  );
}

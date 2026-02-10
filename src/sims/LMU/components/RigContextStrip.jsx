import { Info, Cpu, MousePointer2, Zap } from 'lucide-react';
import { Badge } from "@core/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@core/components/ui/tooltip";

export default function RigContextStrip({ gearTier, pcTier, scoringExplanation, ffbHealth, ffbAdvice }) {
  const getTierColor = (tier) => {
    if (tier >= 5) return 'text-purple-400 border-purple-400/30 bg-purple-400/5';
    if (tier >= 4) return 'text-cyan-400 border-cyan-400/30 bg-cyan-400/5';
    if (tier >= 3) return 'text-yellow-400 border-yellow-400/30 bg-yellow-400/5';
    return 'text-white/40 border-white/10 bg-white/5';
  };

  const getHealthColor = (score) => {
    if (score >= 95) return 'text-cyan-400';
    if (score >= 80) return 'text-yellow-400';
    return 'text-rose-400';
  };

  return (
    <div className="flex flex-col border-y border-white/5 bg-black/40 backdrop-blur-sm">
      <div className="flex items-center gap-4 px-3 py-1.5 h-8">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <MousePointer2 className="w-3 h-3 text-white/30" />
            <span className="text-[10px] text-white/40 uppercase font-bold tracking-tighter">Gear Tier</span>
            <Badge variant="outline" className={`h-4 px-1 text-[9px] font-mono border-none ${getTierColor(gearTier)}`}>
              T{gearTier || 1}
            </Badge>
          </div>
          <div className="h-3 w-[1px] bg-white/5"></div>
          <div className="flex items-center gap-1.5">
            <Cpu className="w-3 h-3 text-white/30" />
            <span className="text-[10px] text-white/40 uppercase font-bold tracking-tighter">PC Tier</span>
            <Badge variant="outline" className={`h-4 px-1 text-[9px] font-mono border-none ${getTierColor(pcTier)}`}>
              T{pcTier || 1}
            </Badge>
          </div>
        </div>

        <div className="flex-1 h-[1px] bg-white/5 mx-2"></div>

        <div className="flex items-center gap-2 group">
          <span className="text-[10px] text-white/60 font-medium italic tracking-tight">
            {scoringExplanation || "Standard evaluation active."}
          </span>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="w-3 h-3 text-white/20 group-hover:text-primary transition-colors" />
              </TooltipTrigger>
              <TooltipContent className="bg-zinc-900 border-zinc-800 text-[11px] max-w-[240px] text-white/80 p-2 shadow-2xl">
                <p>
                  The Cathedral scales its judgment based on your hardware. 
                  {gearTier < 3 ? " Potentiometer sensors have natural noise that we compensate for via Resolution Bias." : ""}
                  {gearTier >= 4 ? " High-end loadcells allow for extreme precision; we strictly judge pressure stability." : ""}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* FFB Health Section */}
      {ffbHealth && (
        <div className="flex items-center justify-between px-3 py-1 bg-white/[0.02] border-t border-white/5">
            <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                    <Zap className={`w-3 h-3 ${getHealthColor(ffbHealth.healthScore)}`} />
                    <span className="text-[9px] text-white/30 uppercase font-black tracking-widest">FFB Health</span>
                    <span className={`text-[10px] font-mono font-bold ${getHealthColor(ffbHealth.healthScore)}`}>
                        {ffbHealth.healthScore.toFixed(0)}%
                    </span>
                </div>
                <div className="flex items-center gap-1.5 opacity-60">
                    <span className="text-[9px] text-white/30 uppercase tracking-tighter">Clipping</span>
                    <span className={`text-[9px] font-mono ${ffbHealth.clippingPct > 5 ? 'text-rose-400 font-bold' : 'text-white/60'}`}>
                        {ffbHealth.clippingPct.toFixed(1)}%
                    </span>
                </div>
                <div className="flex items-center gap-1.5 opacity-60">
                    <span className="text-[9px] text-white/30 uppercase tracking-tighter">Utilization</span>
                    <span className="text-[9px] font-mono text-white/60">{ffbHealth.avgUtilization.toFixed(0)}%</span>
                </div>
            </div>

            <div className="flex items-center gap-2">
                <span className="text-[9px] text-white/50 font-medium italic">
                    {ffbAdvice || "FFB signals within hardware limits."}
                </span>
            </div>
        </div>
      )}
    </div>
  );
}

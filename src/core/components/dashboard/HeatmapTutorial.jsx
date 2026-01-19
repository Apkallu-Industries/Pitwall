import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  BookOpen, 
  Zap, 
  Shield, 
  Activity, 
  Target, 
  AlertCircle,
  CheckCircle2,
  Info
} from 'lucide-react';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@core/components/ui/dialog";

/**
 * Cathedral Academy: Heatmap Tutorial
 * Educational component to help drivers interpret high-resolution sector data.
 */
export default function HeatmapTutorial({ isOpen, onClose }) {
  const technicalDimensions = [
    {
      title: "Slip Mastery",
      icon: Zap,
      color: "text-amber-400",
      desc: "Measures your ability to keep the tire at the 'Peak Grip' threshold (usually 4-9 degrees of slip).",
      advice: "Red sectors indicate you are either over-driving (shredding tires) or under-driving (leaving time on the table)."
    },
    {
      title: "Mechanical Sympathy",
      icon: Shield,
      color: "text-rose-400",
      desc: "Analyzes abrupt load transfers and brake abuse per sector.",
      advice: "Purple/Green sectors mean you are smooth and 'kind' to the car's components, vital for endurance racing."
    },
    {
      title: "Smoothness & Flow",
      icon: Activity,
      color: "text-purple-400",
      desc: "Based on steering, throttle, and brake derivatives. Measures input precision.",
      advice: "A high score here means your inputs are intentional and calm, leading to a more stable platform."
    }
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl bg-black border-white/10 text-white backdrop-blur-xl">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-purple-500/20 rounded-lg">
              <BookOpen className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold tracking-tight">Cathedral Academy: Sector Mastery</DialogTitle>
              <DialogDescription className="text-white/60 text-xs">Mastering the visual language of high-resolution telemetry</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 pt-4">
          <div className="p-4 bg-white/5/50 rounded-xl border border-white/10/50">
             <h4 className="text-xs font-bold text-white/60 uppercase tracking-widest mb-3 flex items-center gap-2">
                <Info className="w-3.5 h-3.5" /> How to Read the Map
             </h4>
             <p className="text-sm text-white leading-relaxed">
                The heatmap breaks the track down into sectors (S1, S2, S3...). Every lap, we analyze your technique 
                at a frequency of 60Hz to determine how you handled each specific portion of the circuit.
             </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             {technicalDimensions.map((dim, idx) => (
               <motion.div
                 key={dim.title}
                 initial={{ opacity: 0, y: 10 }}
                 animate={{ opacity: 1, y: 0 }}
                 transition={{ delay: idx * 0.1 }}
                 className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col gap-3 group hover:border-white/15 transition-colors"
               >
                 <dim.icon className={`w-6 h-6 ${dim.color}`} />
                 <h5 className="font-bold text-sm">{dim.title}</h5>
                 <p className="text-[10px] text-white/60 leading-normal">{dim.desc}</p>
                 <div className="mt-auto pt-2 border-t border-white/10/50">
                    <p className="text-[9px] text-white/80 italic font-medium leading-tight">{dim.advice}</p>
                 </div>
               </motion.div>
             ))}
          </div>

          <div className="space-y-3">
             <h4 className="text-xs font-bold text-white/60 uppercase tracking-widest flex items-center gap-2">
                <Target className="w-3.5 h-3.5" /> Interpreting the Colors
             </h4>
             <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <div className="flex items-center gap-2 p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
                   <div className="w-2 h-2 rounded-full bg-rose-500" />
                   <span className="text-[10px] font-bold text-rose-200">Critical (Weak)</span>
                </div>
                <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                   <div className="w-2 h-2 rounded-full bg-amber-500" />
                   <span className="text-[10px] font-bold text-amber-200">Developing</span>
                </div>
                <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                   <div className="w-2 h-2 rounded-full bg-emerald-500" />
                   <span className="text-[10px] font-bold text-emerald-200">Optimal (Target)</span>
                </div>
                <div className="flex items-center gap-2 p-2 rounded-lg bg-purple-500/10 border border-purple-500/20">
                   <div className="w-2 h-2 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.5)]" />
                   <span className="text-[10px] font-bold text-purple-200">Elite / Factory</span>
                </div>
             </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <Button 
            onClick={onClose}
            className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs px-6"
          >
            I UNDERSTAND
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

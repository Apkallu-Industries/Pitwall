import React, { useState, useEffect, useRef } from 'react';
import { Badge } from "@core/components/ui/badge";
import { Zap, AlertTriangle, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function FFBOverlay() {
  const [clipping, setClipping] = useState(false);
  const [utilization, setUtilization] = useState(0);
  const [torque, setTorque] = useState(0);
  const [maxTorque, setMaxTorque] = useState(2.2);
  const clippingTimeout = useRef(null);

  useEffect(() => {
    // Listen for clipping events from backend
    const unsubscribe = window.electronAPI.iracing.onFFBClipping((data) => {
        setClipping(true);
        setUtilization(data.utilization);
        setTorque(data.physicsTorque);
        setMaxTorque(data.hardwareMaxNm);

        // Clear existing timeout
        if (clippingTimeout.current) clearTimeout(clippingTimeout.current);
        
        // Auto-fade clipping alert after 500ms of silence
        clippingTimeout.current = setTimeout(() => {
            setClipping(false);
        }, 500);
    });

    // Also listen to general telemetry to update utilization bar even when not clipping
    const unsubscribeFrame = window.electronAPI.iracing.onTelemetryFrame((frame) => {
        // We can't calculate precise utilization here without the logic in FFBMonitor,
        // so we rely on the backend emitting ffb:clipping frequently or we'd 
        // need to expose utilization in the main frame.
        // For now, FFBOverlay is triggered specifically by the saturation engine.
    });

    return () => {
        unsubscribe();
        unsubscribeFrame();
        if (clippingTimeout.current) clearTimeout(clippingTimeout.current);
    };
  }, []);

  return (
    <div className="flex flex-col gap-2 p-3 bg-black/60 border border-white/10 backdrop-blur-xl rounded-xl shadow-2xl w-64">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
            <Zap className={`w-4 h-4 ${clipping ? 'text-rose-500 animate-pulse' : 'text-cyan-400'}`} />
            <span className="text-[10px] uppercase font-black tracking-widest text-white/70">FFB INTELLIGENCE</span>
        </div>
        <AnimatePresence>
            {clipping && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                >
                    <Badge variant="destructive" className="h-4 px-1.5 text-[8px] font-black uppercase tracking-tighter animate-bounce">
                        CLIPPING
                    </Badge>
                </motion.div>
            )}
        </AnimatePresence>
      </div>

      {/* Utilization Bar */}
      <div className="space-y-1">
        <div className="flex justify-between items-end px-0.5">
           <span className="text-[9px] text-white/40 font-bold uppercase tracking-tighter">Torque Utilization</span>
           <span className={`text-[11px] font-mono font-bold ${clipping ? 'text-rose-400' : 'text-white/80'}`}>
              {(utilization * 100).toFixed(0)}%
           </span>
        </div>
        
        <div className="relative h-2 bg-white/5 rounded-full overflow-hidden border border-white/5">
            {/* Background segments */}
            <div className="absolute inset-0 flex">
                <div className="w-1/2 h-full border-r border-white/10"></div>
                <div className="w-1/4 h-full border-r border-white/10"></div>
            </div>
            
            <motion.div 
                className={`h-full relative z-10 ${clipping ? 'bg-rose-500' : utilization > 0.8 ? 'bg-amber-500' : 'bg-cyan-500'}`}
                initial={false}
                animate={{ width: `${Math.min(100, utilization * 100)}%` }}
                transition={{ type: 'spring', damping: 20, stiffness: 300 }}
            />
            {clipping && (
                <div className="absolute inset-0 bg-rose-500/20 animate-pulse z-20" />
            )}
        </div>
      </div>

      <div className="flex items-center justify-between px-1">
         <div className="flex items-center gap-1">
            <Activity className="w-3 h-3 text-white/20" />
            <span className="text-[10px] font-mono text-white/40">{torque.toFixed(1)} <span className="opacity-50">Nm</span></span>
         </div>
         <span className="text-[8px] uppercase font-bold text-white/20 tracking-tighter">Limit: {maxTorque.toFixed(1)} Nm</span>
      </div>

      {clipping && (
          <div className="mt-1 px-2 py-1 bg-rose-500/10 border border-rose-500/20 rounded-md">
            <div className="flex items-start gap-1.5">
                <AlertTriangle className="w-3 h-3 text-rose-500 mt-0.5" />
                <p className="text-[9px] text-rose-300/80 leading-tight font-medium">
                    Physics request exceeds wheelbase ceiling. Losing steering detail.
                </p>
            </div>
          </div>
      )}
    </div>
  );
}

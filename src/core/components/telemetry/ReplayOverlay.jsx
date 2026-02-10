import React, { useEffect, useState, useRef } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { Button } from '@core/components/ui/button';

/**
 * ReplayOverlay
 * 
 * Pillar 1: The Memory - Visualization Layer
 * 
 * Displays telemetry data synchronized with the iRacing replay system.
 * Listens for 'telemetry:replayFrame' events broadcast by the backend.
 */
export default function ReplayOverlay() {
  const [frame, setFrame] = useState(null);
  const [visible, setVisible] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const fadeTimeout = useRef(null);

  useEffect(() => {
    if (!window.electronAPI) return;

    // Listen for synchronized replay frames
    const cleanup = window.electronAPI.on('telemetry:replayFrame', (event, data) => {
      const incomingFrame = data || event; // handle direct data or event object
      setFrame(incomingFrame);
      setVisible(true);

      // Auto-hide if no data received for 2 seconds (e.g. paused)
      if (fadeTimeout.current) clearTimeout(fadeTimeout.current);
      fadeTimeout.current = setTimeout(() => {
        setVisible(false);
      }, 2000);
    });

    return () => {
      if (cleanup) cleanup();
      if (fadeTimeout.current) clearTimeout(fadeTimeout.current);
    };
  }, []);

  if (!visible || !frame) return null;

  const { carState, position } = frame;
  const speed = carState?.speedKph ?? 0;
  const gear = carState?.gear ?? 'N';
  const rpm = carState?.rpm ?? 0;
  const throttle = Math.round((carState?.throttle ?? 0) * 100);
  const brake = Math.round((carState?.brake ?? 0) * 100);
  const steering = Math.round(carState?.steeringAngle ?? 0);

  // Minimized View
  if (isMinimized) {
    return (
      <div className="fixed top-4 right-4 z-50 animate-in fade-in slide-in-from-right-4">
        <Button 
          variant="secondary" 
          size="sm" 
          onClick={() => setIsMinimized(false)}
          className="bg-black/80 border border-white/15 text-white hover:bg-white/5 shadow-xl backdrop-blur-md gap-2"
        >
          <Eye className="w-4 h-4" />
          <div className="flex items-center gap-1">
             <span className="text-xs">Replay Sync</span>
             <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          </div>
        </Button>
      </div>
    );
  }

  // Expanded View
  return (
    <div className="fixed top-4 right-4 bg-black/80 text-white p-4 rounded-lg shadow-xl border border-white/15 w-64 font-mono z-50 select-none backdrop-blur-md animate-in fade-in zoom-in-95 duration-200">
      <div className="flex justify-between items-center mb-2 border-b border-white/20 pb-1">
        <span className="text-xs text-white/70 font-bold tracking-wider">REPLAY SYNC</span>
        <div className="flex items-center gap-2">
           <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
              <span className="text-xs text-red-400 font-bold">LIVE</span>
           </div>
           
           {/* Close/Minimize Button */}
           <button 
             onClick={() => setIsMinimized(true)}
             className="text-white/70 hover:text-white transition-colors p-0.5 hover:bg-white/30 rounded ml-2"
             title="Minimize Overlay"
           >
             <X className="w-3.5 h-3.5" />
           </button>
        </div>
      </div>

      {/* Main Telemetry Block */}
      <div className="flex justify-between items-end mb-4">
        <div className="text-center">
          <div className="text-4xl font-bold text-white tracking-tighter">{gear}</div>
          <div className="text-[10px] text-white/60 font-bold">GEAR</div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-yellow-400 tracking-tighter">{speed}</div>
          <div className="text-[10px] text-white/60 font-bold">KM/H</div>
        </div>
      </div>

      {/* Inputs Bar */}
      <div className="space-y-1.5 mb-2">
        {/* Throttle */}
        <div className="flex items-center gap-2 h-3">
          <span className="text-[10px] w-4 text-white/60 font-bold">TH</span>
          <div className="flex-1 bg-white/10 h-full rounded-sm overflow-hidden border border-white/15/50">
            <div 
              className="h-full bg-emerald-500 transition-all duration-75 ease-out"
              style={{ width: `${throttle}%` }}
            />
          </div>
        </div>
        {/* Brake */}
        <div className="flex items-center gap-2 h-3">
          <span className="text-[10px] w-4 text-white/60 font-bold">BR</span>
          <div className="flex-1 bg-white/10 h-full rounded-sm overflow-hidden border border-white/15/50">
            <div 
              className="h-full bg-rose-500 transition-all duration-75 ease-out"
              style={{ width: `${brake}%` }}
            />
          </div>
        </div>
      </div>

      {/* Info Stats */}
      <div className="grid grid-cols-2 gap-2 text-[10px] text-white/60 font-bold mt-3 pt-2 border-t border-white/10/50">
        <div>RPM: <span className="text-white/90 font-medium">{rpm}</span></div>
        <div>STR: <span className="text-white/90 font-medium">{steering}°</span></div>
        <div>LAP: <span className="text-white/90 font-medium">{position?.lap ?? '-'}</span></div>
        <div>DIST: <span className="text-white/90 font-medium">{(position?.lapDistPct * 100).toFixed(1)}%</span></div>
      </div>
      
      <div className="mt-2 text-[9px] text-white/40 font-sans text-center uppercase tracking-widest opacity-50">
        {frame.timestampHost ? new Date(frame.timestampHost).toLocaleTimeString() : 'SYNC ACTIVE'}
      </div>
    </div>
  );
}

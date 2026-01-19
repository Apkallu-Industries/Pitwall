import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@core/components/ui/card';
import { Badge } from '@core/components/ui/badge';
import { Button } from '@core/components/ui/button';
import { ScrollArea } from '@core/components/ui/scroll-area';
import { Input } from '@core/components/ui/input';
import { 
  Activity, 
  Pause, 
  Play, 
  Terminal, 
  Download, 
  Search,
  Zap,
  Gauge
} from 'lucide-react';
import { toast } from 'sonner';

// --- Sub-Components ---

const VerticalGauge = ({ label, value, color, height = 150 }) => (
  <div className="flex flex-col items-center gap-2">
    <div 
      className="w-8 bg-white/5 rounded-sm border border-white/10 relative overflow-hidden" 
      style={{ height }}
    >
      <div 
        className={`absolute bottom-0 left-0 right-0 transition-all duration-75 ${color}`}
        style={{ height: `${Math.min(100, Math.max(0, value * 100))}%` }}
      />
      {/* 25, 50, 75% markers */}
      <div className="absolute top-1/4 left-0 right-0 border-t border-white/10/50" />
      <div className="absolute top-2/4 left-0 right-0 border-t border-white/10/50" />
      <div className="absolute top-3/4 left-0 right-0 border-t border-white/10/50" />
    </div>
    <span className="text-[10px] font-bold text-white/60 uppercase tracking-tighter">{label}</span>
  </div>
);

const GLoadRadial = ({ lat = 0, lon = 0, size = 180 }) => {
  const center = size / 2;
  const maxG = 2.5; // Scale to 2.5G
  const radius = (size / 2) - 10;
  
  // Calculate marker position
  const x = center + (lat / maxG) * radius;
  const y = center - (lon / maxG) * radius; // Invert lon for up=accel, down=brake

  return (
    <div className="flex flex-col items-center gap-2">
      <div 
        className="relative bg-white/5 rounded-full border border-white/10"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} className="overflow-visible">
          {/* Grid lines */}
          <circle cx={center} cy={center} r={radius * 0.4} fill="none" stroke="#27272a" strokeWidth="1" />
          <circle cx={center} cy={center} r={radius * 0.8} fill="none" stroke="#27272a" strokeWidth="1" />
          <line x1={center - radius} y1={center} x2={center + radius} y2={center} stroke="#27272a" strokeWidth="1" />
          <line x1={center} y1={center - radius} x2={center} y2={center + radius} stroke="#27272a" strokeWidth="1" />
          
          {/* G-Envelope (Hypothetical Max) */}
          <circle cx={center} cy={center} r={radius} fill="none" stroke="#3f3f46" strokeWidth="1" strokeDasharray="4 4" />
          
          {/* Active G point */}
          <circle 
            cx={x} 
            cy={y} 
            r="4" 
            fill="#06b6d4" 
            className="transition-all duration-75"
            style={{ filter: 'drop-shadow(0 0 4px #06b6d4)' }} 
          />
          <line 
            x1={center} 
            y1={center} 
            x2={x} 
            y2={y} 
            stroke="#06b6d4" 
            strokeWidth="1.5" 
            strokeOpacity="0.4"
            className="transition-all duration-75"
          />
        </svg>
        
        {/* Labels */}
        <span className="absolute top-1 left-1/2 -translate-x-1/2 text-[8px] text-white/40 font-bold uppercase">Acc</span>
        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] text-white/40 font-bold uppercase">Brk</span>
        <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[8px] text-white/40 font-bold uppercase">Left</span>
        <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] text-white/40 font-bold uppercase">Right</span>
      </div>
      <span className="text-[10px] font-bold text-white/60 uppercase tracking-tighter">G-Force (Traction)</span>
    </div>
  );
};

const TelemetryMonitor = ({ fullScreen = false }) => {
  const [telemetry, setTelemetry] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [filter, setFilter] = useState('');
  const [hz, setHz] = useState(0);
  const sampleCounts = useRef(0);
  const lastSampleTime = useRef(Date.now());

  useEffect(() => {
    // Check if we have electronAPI available
    if (!window.electronAPI) {
      console.warn('[TelemetryMonitor] electronAPI not available');
      return;
    }

    const unsubscribe = window.electronAPI.on('telemetry:update', (data) => {
      if (isPaused) return;
      
      setTelemetry(data);
      
      // Hz Calculation
      sampleCounts.current += 1;
      const now = Date.now();
      if (now - lastSampleTime.current >= 1000) {
        setHz(Math.round(sampleCounts.current / ((now - lastSampleTime.current) / 1000)));
        sampleCounts.current = 0;
        lastSampleTime.current = now;
      }
    });

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [isPaused]);

  const handleLogSnapshot = async () => {
    if (!telemetry) return;
    try {
      const result = await window.electronAPI.invoke('telemetry:logSnapshot', telemetry);
      if (result.success) {
        toast.success(`Snapshot saved to ${result.path}`);
      } else {
        toast.error(`Failed to save snapshot: ${result.error}`);
      }
    } catch (err) {
      toast.error(`Error logging snapshot: ${err.message}`);
    }
  };

  const sample = telemetry?.sample || {};
  
  const filteredEntries = useMemo(() => {
    const flat = (obj, prefix = '') => {
      return Object.entries(obj).reduce((acc, [key, val]) => {
        const fullKey = prefix ? `${prefix}.${key}` : key;
        if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
          Object.assign(acc, flat(val, fullKey));
        } else {
          acc[fullKey] = val;
        }
        return acc;
      }, {});
    };

    const data = flat(sample);
    return Object.entries(data).filter(([key]) => 
      key.toLowerCase().includes(filter.toLowerCase())
    );
  }, [sample, filter]);

  return (
    <Card className={`bg-black border-white/10 flex flex-col overflow-hidden ${fullScreen ? 'h-full border-none rounded-none' : 'h-[600px]'}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-white/5 px-4 shrink-0">
        <div className="flex items-center gap-3">
          <Terminal className="w-5 h-5 text-emerald-500" />
          <div>
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-white">Telemetry Cockpit</CardTitle>
            <p className="text-[10px] text-white/60 font-mono">
              {telemetry?.game?.toUpperCase() || 'NO SIM DETECTED'} • {hz} HZ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={async () => {
              try {
                const result = await window.electronAPI.adapters.start('IRacing');
                if (result.success) {
                  toast.success('Telemetry adapter started');
                } else {
                  toast.error('Failed to start telemetry adapter');
                }
              } catch (err) {
                toast.error(`Error starting telemetry: ${err.message}`);
              }
            }}
            className="h-8 font-mono text-[10px] text-emerald-400 bg-emerald-400/10 hover:bg-emerald-400/20"
          >
            <Zap className="w-3 h-3 mr-1.5" />
            START
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setIsPaused(!isPaused)}
            className={`h-8 font-mono text-[10px] ${isPaused ? 'text-emerald-400 bg-emerald-400/10' : 'text-amber-400 bg-amber-400/10'}`}
          >
            {isPaused ? <Play className="w-3 h-3 mr-1.5" /> : <Pause className="w-3 h-3 mr-1.5" />}
            {isPaused ? 'LIVE' : 'FREEZE'}
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={handleLogSnapshot}
            className="h-8 font-mono text-[10px] text-cyan-400 bg-cyan-400/10"
          >
            <Download className="w-3 h-3 mr-1.5" />
            SNAPSHOT
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0 flex-1 flex overflow-hidden">
        {/* Left Pane: Phased Visuals */}
        <div className="w-1/2 border-r border-white/5 p-6 flex flex-col gap-8 bg-black/50">
          <div className="flex justify-around items-end h-[200px]">
            <VerticalGauge label="Clutch" value={sample.clutch || 0} color="bg-zinc-400" />
            <VerticalGauge label="Brake" value={sample.brake || 0} color="bg-rose-500" />
            <VerticalGauge label="Throttle" value={sample.throttle || 0} height={180} color="bg-emerald-500" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/5/40 p-4 rounded border border-white/10/50 flex flex-col items-center">
              <span className="text-[10px] font-bold text-white/60 uppercase mb-1">Speed</span>
              <div className="text-4xl font-mono font-bold text-white leading-none">
                {Math.round(sample.speed || 0)}
              </div>
              <span className="text-[10px] text-white/40 font-mono mt-1">KM/H</span>
            </div>
            <div className="bg-white/5/40 p-4 rounded border border-white/10/50 flex flex-col items-center">
              <span className="text-[10px] font-bold text-white/60 uppercase mb-1">Gear</span>
              <div className="text-4xl font-mono font-bold text-emerald-400 leading-none">
                {sample.gear === 0 ? 'N' : sample.gear === -1 ? 'R' : sample.gear || '-'}
              </div>
              <span className="text-[10px] text-white/40 font-mono mt-1">SEQ</span>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center">
            <GLoadRadial 
              lat={sample.g?.lat || 0} 
              lon={sample.g?.long || 0} 
            />
          </div>
        </div>

        {/* Right Pane: Raw SDK Stream */}
        <div className="w-1/2 flex flex-col bg-black/20">
          <div className="p-3 border-b border-white/5 shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-white/60" />
              <Input 
                className="h-8 pl-8 bg-white/5/50 border-white/10 text-[11px] font-mono placeholder:text-white/40 focus-visible:ring-emerald-500/20" 
                placeholder="Filter SDK variables..."
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
          </div>
          
          <ScrollArea className="flex-1">
            <div className="p-0">
              <table className="w-full text-[11px] font-mono border-collapse">
                <thead className="sticky top-0 bg-white/5/80 backdrop-blur-sm z-10">
                  <tr className="text-white/60">
                    <th className="text-left py-2 px-3 font-normal uppercase tracking-wider border-b border-white/10">Variable</th>
                    <th className="text-right py-2 px-3 font-normal uppercase tracking-wider border-b border-white/10">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/50">
                  {filteredEntries.map(([key, val]) => (
                    <tr key={key} className="hover:bg-emerald-500/5 transition-colors group">
                      <td className="py-2 px-3 bg-black/10 group-hover:bg-transparent">
                        <span className="text-white/70 group-hover:text-emerald-400 transition-colors">{key}</span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <span className="text-emerald-500/90 tabular-nums">
                          {typeof val === 'number' ? (
                            <>
                              {val.toFixed(4)}
                              <span className="ml-2 text-[9px] text-white/40 opacity-0 group-hover:opacity-100 transition-opacity">
                                0x{Math.floor(val).toString(16).toUpperCase()}
                              </span>
                            </>
                          ) : String(val)}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredEntries.length === 0 && (
                    <tr>
                      <td colSpan="2" className="py-12 text-center text-white/40 italic">
                        No variables matching "{filter}"
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </ScrollArea>
        </div>
      </CardContent>
    </Card>
  );
};

export default TelemetryMonitor;

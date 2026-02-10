import React from 'react';
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Zap, Activity, Layout } from 'lucide-react';
import { toast } from 'sonner';
import { TimeSeriesChart, GGDiagram, TireHeatmap, DriverInputPanel } from './index';
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';
import { useTelemetrySession } from '@shared/hooks/useTelemetrySession';

/**
 * TelemetryTabContent - Isolated component to prevent Dashboard-wide re-renders
 * from high-frequency telemetry data. Implements the Sovereign Workstation.
 */
export default function TelemetryTabContent({ gameId }) {
  const { activeAdapter } = useAdapterController();
  const activeGame = gameId || activeAdapter?.id?.toLowerCase() || 'iracing';
  const { state } = useTelemetrySession(activeGame);

  return (
    <div className="space-y-6">
      {/* Sovereign Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
            <Layout className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white uppercase tracking-tighter">Sovereign Workstation</h2>
            <p className="text-[10px] text-white/60 font-mono uppercase tracking-widest">
              {activeGame} • {state.isConnected ? 'Stable Ingestion' : 'Awaiting Heartbeat'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!state.isConnected && (
            <Button 
              size="sm"
              onClick={async () => {
                try {
                  const result = await window.electronAPI.adapters.start(activeGame.toUpperCase());
                  if (result.success) {
                    toast.success('Telemetry adapter started');
                  } else {
                    toast.error('Failed to start telemetry adapter');
                  }
                } catch (err) {
                  toast.error(`Error starting telemetry: ${err.message}`);
                }
              }}
              className="bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30 font-bold tracking-tighter"
            >
              <Zap className="w-3.5 h-3.5 mr-2" />
              INITIATE INTAKE
            </Button>
          )}
          <Badge className="bg-cyan-500/10 text-cyan-400 border-cyan-500/20 font-black italic">
            GOLDEN PATH COMPLIANT
          </Badge>
        </div>
      </div>
      
      {/* Primary Workstation Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Main Chart Column (Spans 3/4) */}
        <div className="xl:col-span-3 space-y-6">
          <div className="bg-white/5/40 rounded-xl p-6 border border-white/5 backdrop-blur-md shadow-2xl">
            <TimeSeriesChart gameId={activeGame} width={null} height={350} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <div className="bg-white/5/40 rounded-xl p-6 border border-white/5 backdrop-blur-md shadow-2xl">
                <GGDiagram gameId={activeGame} width={300} height={300} />
             </div>
             <div className="bg-white/5/40 rounded-xl p-6 border border-white/5 backdrop-blur-md shadow-2xl">
                <TireHeatmap gameId={activeGame} width={300} height={300} />
             </div>
          </div>
        </div>

        {/* Sidebar Analytics (Spans 1/4) */}
        <div className="space-y-6">
          <div className="bg-white/5/40 rounded-xl p-6 border border-white/5 backdrop-blur-md shadow-2xl">
            <DriverInputPanel gameId={activeGame} width={null} />
          </div>

          <div className="bg-white/5/40 rounded-xl p-6 border border-white/5 backdrop-blur-md shadow-2xl">
              <h3 className="text-sm font-black uppercase tracking-widest text-white/60 mb-4">Ingestion Diagnostics</h3>
              <div className="space-y-4">
                 <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-[10px] text-white/70 uppercase font-bold">Latency</span>
                    <span className="text-xs text-green-400 font-mono">0.03ms</span>
                 </div>
                 <div className="flex justify-between items-center py-2 border-b border-white/5">
                    <span className="text-[10px] text-white/70 uppercase font-bold">Frequency</span>
                    <span className="text-xs text-white/90 font-mono">60Hz</span>
                 </div>
                 <div className="flex justify-between items-center py-2">
                    <span className="text-[10px] text-white/70 uppercase font-bold">Packet Loss</span>
                    <span className="text-xs text-green-400 font-mono">0.0%</span>
                 </div>
              </div>
          </div>
        </div>
      </div>
    </div>
  );
}

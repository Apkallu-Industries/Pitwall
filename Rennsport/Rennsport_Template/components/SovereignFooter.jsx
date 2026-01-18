import React from 'react';
import { Badge } from "./ui/badge";
import { Server, Database, Cpu } from 'lucide-react';

/**
 * SovereignFooter - System status and metadata
 */
export function SovereignFooter({ gameId, state }) {
  return (
    <footer className="w-full border-t border-zinc-800/50 bg-zinc-950 px-6 py-3">
      <div className="flex items-center justify-between opacity-50 hover:opacity-100 transition-opacity">

        {/* Left: App Metadata */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Server className="w-3 h-3" />
            <span className="text-[10px] font-bold uppercase tracking-widest">DDRE Sovereign Protocol v4.2.0-Alpha</span>
          </div>
          <div className="w-px h-3 bg-zinc-800"></div>
          <div className="flex items-center gap-2">
            <Database className="w-3 h-3" />
            <span className="text-[10px] font-bold uppercase tracking-widest">Session ID: {state.sessionId?.substring(0, 8) || '---'}</span>
          </div>
        </div>

        {/* Right: Detailed States */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-3 h-3 text-emerald-500" />
            <span className="text-[10px] font-bold uppercase tracking-widest">IPC Broker Active</span>
          </div>
          <Badge variant="outline" className="h-5 text-[8px] font-black uppercase text-white/40 border-zinc-800 bg-transparent">
            L: {state.latency || 0}MS
          </Badge>
        </div>

      </div>
    </footer>
  );
}

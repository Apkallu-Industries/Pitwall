import React from 'react';
import { Badge } from "./ui/badge";
import { Server, Database, Cpu, Terminal } from 'lucide-react';

/**
 * SovereignFooter - The "System Underlay" for all sim apps.
 */
export function SovereignFooter({ gameId, state }) {
  return (
    <footer className="fixed bottom-0 left-0 right-0 h-16 border-t border-white/5 bg-black/80 backdrop-blur-3xl px-8 py-3 z-50">
      <div className="flex items-center justify-between">

        {/* Left: App Metadata */}
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2.5 group">
            <Server className="w-3.5 h-3.5 text-white/20 group-hover:text-game-color transition-colors" />
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white/30 group-hover:text-white/60 transition-colors">
              Cathedral OS — Sovereign Intel v4.2.0
            </span>
          </div>

          <div className="flex items-center gap-2.5 group">
            <Database className="w-3.5 h-3.5 text-white/20 group-hover:text-purple-400 transition-colors" />
            <span className="text-[9px] font-black uppercase tracking-[0.1em] text-white/30 group-hover:text-white/60 transition-colors font-mono">
              SESSION::{state.sessionId?.substring(0, 12) || 'OFFLINE'}
            </span>
          </div>
        </div>

        {/* Right: Detailed States & Ingestion Ritual */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
            <Cpu className="w-3 h-3 text-emerald-500 animate-pulse" />
            <span className="text-[9px] font-black uppercase tracking-widest text-white/60">IPC BRIDGE ACTIVE</span>
          </div>

          <div className="flex items-center gap-2">
            <Terminal className="w-3 h-3 text-white/20" />
            <span className="text-[9px] font-black text-white/40 font-mono tracking-tighter">
              LATENCY::{state.latency || 0}MS
            </span>
          </div>

          <Badge variant="outline" className="h-5 text-[8px] font-black uppercase text-game-color border-game-color/20 bg-game-color/5">
            STABLE
          </Badge>
        </div>

      </div>
    </footer>
  );
}

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Activity, ShieldCheck, Search, History, Fingerprint, Loader2 } from 'lucide-react';

/**
 * Cathedral Archaeology — Forensic Panel Base
 * Part of the Golden Path Protocol v1.
 * 
 * Standardized UI for displaying adaptive metadata and lineage discovery.
 */
export default function ArcheologyPanel({ 
    title = "Sovereign Archeology",
    status = "unknown", 
    meta = {}, 
    onRescan, 
    isScanning = false,
    className = "" 
}) {
  const [showLineage, setShowLineage] = useState(false);

  const getStatusColor = () => {
    switch (status) {
      case 'decoded': return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
      case 'scanning': return 'text-amber-400 border-amber-500/30 bg-amber-500/10';
      default: return 'text-rose-400 border-rose-500/30 bg-rose-500/10';
    }
  };

  const confidence = meta.confidence || 0;

  return (
    <Card className={`bg-zinc-900/40 border-zinc-800/50 backdrop-blur-xl overflow-hidden group hover:border-game-color/30 transition-all duration-500 ${className}`}>
      <CardHeader className="pb-2 border-b border-zinc-800/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`p-1.5 rounded-lg bg-game-color/10 text-game-color`}>
              <Fingerprint className="w-4 h-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-black italic tracking-tight uppercase opacity-80 group-hover:opacity-100 transition-opacity">
                {title}
              </CardTitle>
              <p className="text-[9px] text-white/30 font-bold tracking-[0.1em] uppercase">Protocol: Golden Path v1</p>
            </div>
          </div>
          <Badge variant="outline" className={`font-mono text-[10px] ${getStatusColor()}`}>
            {status.toUpperCase()}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="pt-4 space-y-4">
        {status === "decoded" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {Object.entries(meta).map(([key, value]) => {
                if (['confidence', 'origin', 'staticReady', 'valid'].includes(key)) return null;
                return (
                  <div key={key} className={`space-y-1 ${key === 'track' || key === 'carModel' ? 'col-span-2' : ''}`}>
                    <p className="text-[10px] text-white/30 font-bold tracking-widest uppercase">{key}</p>
                    <p className={`text-sm font-mono truncate ${key === 'track' ? 'text-game-color font-black text-lg tracking-tighter uppercase non-italic' : 'text-white'}`}>
                        {value || '—'}
                    </p>
                  </div>
                );
              })}
              
              <div className="space-y-1 col-span-2">
                <p className="text-[10px] text-white/30 font-bold tracking-widest uppercase">Confidence</p>
                <div className="flex items-center gap-1.5">
                  <p className="text-sm text-white font-mono">{(confidence * 100).toFixed(0)}%</p>
                  <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
                    <div className="h-full bg-game-color" style={{ width: `${confidence * 100}%` }} />
                  </div>
                  {confidence > 0.8 && <ShieldCheck className="w-3 text-emerald-400" />}
                </div>
              </div>
            </div>

            {showLineage && (
              <div className="p-3 bg-zinc-950/50 border border-zinc-800/50 rounded-lg animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] text-amber-500 font-bold uppercase tracking-widest">Lineage Report</p>
                  <Search className="w-3 h-3 text-amber-500/50" />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <span className="text-white/40">Discovery Origin:</span>
                  <span className="text-white/80 text-right font-mono">{meta.origin || "Unknown"}</span>
                  <span className="text-white/40">Heritage Compatibility:</span>
                  <span className="text-white/80 text-right font-mono">{meta.origin === 'ACC Lineage' ? '100%' : 'Adaptive'}</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
            {status === 'scanning' ? (
              <div className="relative">
                <Loader2 className="w-10 h-10 text-game-color animate-spin opacity-50" />
                <Search className="w-4 h-4 text-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>
            ) : (
              <Activity className="w-10 h-10 text-zinc-800 animate-pulse" />
            )}
            <div>
              <p className="text-xs text-white/60 font-bold uppercase tracking-tight">
                {status === 'scanning' ? 'Sifting Lineage...' : 'Block Silent'}
              </p>
              <p className="text-[10px] text-white/30 italic px-6 mt-1">
                {status === 'scanning' 
                  ? 'Archeologists are scanning for track and car provenance.'
                  : 'Wait for the sim to reveal its static data block.'}
              </p>
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button 
            variant="ghost" 
            size="sm" 
            className="flex-1 text-[10px] h-8 font-black border border-zinc-800 hover:bg-game-color/10 hover:text-game-color hover:border-game-color/30 transition-all uppercase tracking-tighter"
            onClick={onRescan}
            disabled={isScanning}
          >
            {isScanning ? (
              <Loader2 className="w-3 h-3 mr-2 animate-spin" />
            ) : (
              <Search className="w-3 h-3 mr-2 group-hover:animate-pulse" />
            )}
            Induct Scan
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className={`px-3 h-8 border border-zinc-800 hover:bg-amber-500/10 hover:text-amber-500 hover:border-amber-500/30 transition-all ${showLineage ? 'bg-amber-500/10 text-amber-500 border-amber-500/30' : ''}`}
            onClick={() => setShowLineage(!showLineage)}
            title="Toggle Lineage View"
          >
            <History className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

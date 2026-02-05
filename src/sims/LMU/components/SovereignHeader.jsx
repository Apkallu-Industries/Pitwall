import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from "./ui/badge";
import { Radar, Wifi, Zap, Hexagon, Globe, Home } from 'lucide-react';
import LmuBackendStatus from './LmuBackendStatus';
import lmuLogo from '../../../assets/game-icons/lmu.ico';

/**
 * SovereignHeader - The "Mythic" Universal Header (Legend Engine Version)
 */
export function SovereignHeader({ gameId, simName, session, state, vehicleInfo }) {
  const navigate = useNavigate();
  const [showConnectedBanner, setShowConnectedBanner] = useState(false);

  useEffect(() => {
    // Escalate handshake event to UI banner
    if (window.electron && window.electron.on) {
      const unsub = window.electron.on('handshake:connected', (_event, data) => {
        if (data.game === gameId) {
          setShowConnectedBanner(true);
          setTimeout(() => setShowConnectedBanner(false), 3500);
        }
      });
      return () => {
        if (window.electron.removeListener) {
          window.electron.removeListener('handshake:connected', unsub);
        }
      };
    }
  }, [gameId]);

  return (
    <header className="border-b border-white/10 bg-black/60 backdrop-blur-3xl sticky top-0 z-50">
      <div className="w-full px-8 py-5 flex items-center justify-between relative">

        {/* Dynamic Scan Edge */}
        <div className={`absolute bottom-0 left-0 h-[1.5px] bg-game-color transition-all duration-1000 ${state.isConnected ? 'w-full opacity-100 shadow-[0_0_15px_rgba(var(--game-color-rgb),0.5)]' : 'w-0 opacity-0'}`}></div>

        {/* 🏛️ Sovereign Branding */}
        <div className="flex items-center gap-6 group">
          <div className="relative">
            <div className="absolute inset-0 bg-game-color/20 rounded-xl blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
            <div className="relative p-2.5 bg-black border border-white/10 rounded-xl shadow-inner shadow-white/5">
              <img src={lmuLogo} alt="LMU" className="w-8 h-8 object-contain" />
            </div>
            <div className="absolute -bottom-1 -right-1 bg-game-color p-1 rounded-sm border border-black group-hover:scale-125 transition-transform">
              <Zap className="w-2 h-2 text-black fill-black" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-black tracking-tighter text-white/90">
                LMU <span className="text-game-color shadow-game-color">SOVEREIGN</span>
              </h1>
            </div>
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="text-[9px] font-black text-white/30 uppercase tracking-[0.3em] whitespace-nowrap">Protocol v4.0.2 • [CANONICAL LIVE]</span>
              <div className="w-full h-px bg-white/5"></div>
            </div>
          </div>
        </div>

        {/* 🏎️ Hero Context (Game, Track & Car) */}
        <div className="hidden lg:flex items-center gap-12">
          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-black text-white/20 uppercase tracking-[0.2em]">Active Territory</span>
            <div className="flex items-center gap-2 group/track">
              <Globe className="w-3.5 h-3.5 text-game-color/40 group-hover/track:text-game-color transition-colors" />
              <span className="text-xs font-black text-game-color tracking-widest truncate max-w-[150px]">
                {simName?.toUpperCase() || 'UNKNOWN'}
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-white/5"></div>

          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-black text-white/20 uppercase tracking-[0.2em]">Assigned Circuit</span>
            <div className="flex items-center gap-2 group/car">
              <Globe className="w-3.5 h-3.5 text-game-color/40 group-hover/car:text-game-color transition-colors" />
              <span className="text-xs font-black text-white tracking-widest whitespace-nowrap">
                {session?.trackName?.toUpperCase() || 'UNKNOWN CITADEL'}
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-white/5"></div>

          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-black text-white/20 uppercase tracking-[0.2em]">Deploy Vehicle</span>
            <div className="flex items-center gap-2 group/car">
              <Hexagon className="w-3.5 h-3.5 text-emerald-500/40 group-hover/car:text-emerald-500 transition-colors" />
              <span className="text-xs font-black text-white tracking-widest truncate max-w-[250px]">
                {vehicleInfo ?
                  `${vehicleInfo.manufacturer} ${vehicleInfo.model}`.toUpperCase() :
                  (session?.carName?.toUpperCase() || 'AWAITING DEPLOYMENT')}
              </span>
            </div>
          </div>
        </div>

        {/* ⚙️ System Status Ritual */}
        <div className="flex items-center gap-4">
          <div className="flex items-center bg-white/5 border border-white/10 rounded-xl p-1 gap-1">
            <div className="p-2.5 bg-black/40 rounded-lg border border-white/5">
              <LmuBackendStatus gameId={gameId} compact />
            </div>
            <div className="px-4 py-2 flex flex-col justify-center">
              <span className="text-[8px] font-black text-white/30 uppercase tracking-widest leading-none mb-1">Status</span>
              <span className={`text-[10px] font-black uppercase tracking-widest ${state.isConnected ? 'text-game-color' : 'text-rose-500'}`}>
                {state.isConnected ? 'INTEGRATED' : 'DISCONNECTED'}
              </span>
            </div>
          </div>

          <button onClick={() => navigate('/')} className="relative group p-3 bg-white/5 border border-white/10 rounded-xl hover:border-game-color overflow-hidden transition-all" title="Return to Launcher">
            <div className="absolute inset-0 bg-game-color/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
            <Home className="w-4 h-4 text-white/40 group-hover:text-game-color relative transition-colors" />
          </button>

          <button onClick={() => navigate('/control-room')} className="relative group p-3 bg-white/5 border border-white/10 rounded-xl hover:border-cyan-400 overflow-hidden transition-all" title="Mission Control">
            <div className="absolute inset-0 bg-cyan-400/10 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
            <Radar className="w-4 h-4 text-white/40 group-hover:text-cyan-400 relative transition-colors" />
          </button>
        </div>
      </div>

      {/* 🔮 Connected Banner (Cinematic Elevation) */}
      {showConnectedBanner && (
        <div className="absolute top-full left-0 w-full overflow-hidden z-50 animate-in slide-in-from-top-6 duration-700">
          <div className="bg-emerald-600/90 backdrop-blur-2xl text-white py-3 px-8 flex items-center justify-between border-b border-emerald-400/30">
            <div className="flex items-center gap-4">
              <div className="p-1.5 bg-black/20 rounded-md border border-white/20">
                <Wifi className="w-4 h-4 animate-pulse text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-[10px] font-black uppercase tracking-[0.4em] leading-none mb-1">Ritual Complete</span>
                <span className="text-[11px] font-bold text-white/80 lowercase italic tracking-tight">Telemetry link established for {simName}.</span>
              </div>
            </div>
            <Badge className="bg-white/10 border-white/20 text-[9px] font-black uppercase">v4.0.2 Stable</Badge>
          </div>
          {/* Animated shimmer on top of banner */}
          <div className="absolute bottom-0 left-0 w-full h-[1px] bg-white/40 shadow-[0_0_10px_white] animate-pulse"></div>
        </div>
      )}
    </header>
  );
}

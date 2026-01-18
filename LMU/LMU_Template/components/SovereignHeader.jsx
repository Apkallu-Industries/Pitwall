import React, { useState, useEffect } from 'react';
import { Badge } from "./ui/badge";
import { Activity, Shield, Home, Wifi } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import LmuBackendStatus from './LmuBackendStatus';
import ddreLogo from '../assets/logo.ico';
import { normalizeName } from '../lib/lmuNameNormalizer';

export function SovereignHeader({ simName, session, state }) {
  const gameId = 'lmu';
  const navigate = useNavigate();
  const [showConnectedBanner, setShowConnectedBanner] = useState(false);

  useEffect(() => {
    if (window.electron && window.electron.on) {
      const unsub = window.electron.on('handshake:connected', (_event, data) => {
        if (data.game === gameId) {
          setShowConnectedBanner(true);
          setTimeout(() => setShowConnectedBanner(false), 2500);
        }
      });
      return () => {
        if (window.electron.removeListener) {
          window.electron.removeListener('handshake:connected', unsub);
        }
      };
    }
  }, []);
  return (
    <header className="border-b border-white/10 bg-white/5/40 backdrop-blur-xl sticky top-0 z-50">
      {showConnectedBanner && (
        <div className="absolute inset-x-0 top-0 h-10 bg-game-color/20 backdrop-blur-sm flex items-center justify-center text-game-color text-sm font-bold z-50 animate-in fade-in slide-in-from-top duration-300">
          <Wifi className="w-4 h-4 mr-2" />
          LMU Telemetry Connected!
        </div>
      )}
      <div className="w-full px-6 py-4 flex items-center justify-between">

        {/* Left: Branding & Sim Info */}
        <div className="flex items-center gap-4">
          <div className="p-2 bg-black/80 border border-white/10 rounded-xl shadow-2xl shadow-game-color/10">
            <img src={ddreLogo} alt="DDRE" className="w-7 h-7 object-contain" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black tracking-tighter text-white">
                CATHEDRAL <span className="text-game-color">SOVEREIGN</span>
              </h1>
              <Badge variant="outline" className="bg-game-color/10 text-game-color border-game-color/20 px-2 py-0 font-mono text-[10px]">
                {simName.toUpperCase()}
              </Badge>
            </div>
            <p className="text-[10px] text-white/30 uppercase font-bold tracking-[0.2em] mt-0.5">
              Protocol v4.0 • {normalizeName(session?.trackName) || 'Sector Unknown'}
            </p>
          </div>
        </div>

        {/* Center: Session Status (Optional context) */}
        <div className="hidden md:flex items-center gap-8">
          <div className="text-center">
            <p className="text-[10px] text-white/30 uppercase font-bold tracking-widest">Session Type</p>
            <p className="text-sm font-bold text-white/80">{normalizeName(session?.sessionType) || 'OFFLINE'}</p>
          </div>
          <div className="w-px h-8 bg-white/10"></div>
          <div className="text-center">
            <p className="text-[10px] text-white/30 uppercase font-bold tracking-widest">Car Model</p>
            <p className="text-sm font-bold text-white/80">{normalizeName(session?.carName) || '---'}</p>
          </div>
        </div>

        {/* Right: Connectivity & System Status */}
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-black/40 border border-white/10/50 rounded-full pl-2 pr-4 py-1 gap-3">
            <LmuBackendStatus compact />
            <div className="w-px h-4 bg-white/10"></div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${state.isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></div>
              <span className="text-[10px] font-bold text-white/50 uppercase tracking-tighter">
                {state.isConnected ? 'Telemetry Active' : 'Cathedral Silent'}
              </span>
            </div>
          </div>

          <button
            onClick={() => navigate('/')}
            className="p-2 bg-white/5 border border-white/10 rounded-lg hover:border-game-color hover:text-game-color transition-all"
            title="Return to Launcher"
          >
            <Home className="w-4 h-4" />
          </button>

          <button className="p-2 bg-white/5 border border-white/10 rounded-lg hover:border-game-color hover:text-game-color transition-all">
            <Shield className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Connected Banner Overlay */}
      {showConnectedBanner && (
        <div className="absolute top-full left-0 w-full bg-emerald-600/90 backdrop-blur-md text-white py-1.5 px-6 flex items-center justify-center gap-2 animate-in slide-in-from-top duration-500 z-40 border-b border-emerald-400/20">
          <Wifi className="w-3.5 h-3.5 animate-pulse" />
          <span className="text-[10px] font-black uppercase tracking-[0.3em]">
            CONNECTED — Telemetry Link Established
          </span>
        </div>
      )}

      {/* Connection Progress Bar (Oracle) */}
      <div className="w-full h-[1px] bg-white/10 overflow-hidden">
        {state.isConnected && (
          <div className="h-full bg-game-color w-full animate-in slide-in-from-left duration-1000"></div>
        )}
      </div>
    </header>
  );
}

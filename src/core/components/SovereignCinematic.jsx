import React, { useState, useEffect, useRef } from 'react';
import { Activity } from 'lucide-react';

/**
 * SovereignCinematic - The visual bridge between the Dashboard and the Sovereign Sim.
 * Plays a game-specific MP4 while backend adapters and UI state synchronize.
 */
export default function SovereignCinematic({ gameId, onComplete }) {
  const videoRef = useRef(null);
  const [isReady, setIsReady] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [status, setStatus] = useState('Initializing Bridge...');

  // Mapping game IDs to their cinematic assets
  const VIDEO_SOURCES = {
    acc: '/ACC/acc.mp4',
    acevo: '/ACE/acevo.mp4',
    iracing: '/iRacing/iRacing.mp4',
    lmu: '/LMU/LMU.mp4',
    pmr: '/PMR/PMR.mp4',
    rennsport: '/Rennsport/rennsport_live.mp4'
  };

  const videoSrc = VIDEO_SOURCES[gameId] || VIDEO_SOURCES.iracing;

  // Dynamic status messages cycle
  useEffect(() => {
    const statuses = [
      'Establishing Telemetry Handshake...',
      'Synchronizing Physics Engine...',
      'Calibrating AI Mind Core...',
      'Mapping Sovereign Memory...',
      'Bridge Integrity: Stable.',
      'Entering Sovereign Island...'
    ];

    let i = 0;
    const interval = setInterval(() => {
      if (i < statuses.length) {
        setStatus(statuses[i]);
        i++;
      }
    }, 1200);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(err => {
        console.warn("[Cinematic] Auto-play blocked or failed:", err);
      });
    }
  }, [videoSrc]);

  return (
    <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center overflow-hidden animate-in fade-in duration-1000">
      <video
        ref={videoRef}
        src={videoSrc}
        className="absolute inset-0 w-full h-full object-cover opacity-60 scale-105"
        autoPlay
        muted
        playsInline
        onPlay={() => setHasStarted(true)}
        onEnded={onComplete}
        onLoadedData={() => setIsReady(true)}
      />

      {/* Cinematic Overlay: The Cathedral Interface */}
      <div className="relative z-10 w-full max-w-4xl px-12 flex flex-col items-center text-center">
        <div className="mb-8 p-4 bg-white/5 border border-white/10 rounded-full backdrop-blur-xl animate-pulse shadow-[0_0_30px_rgba(255,255,255,0.05)]">
          <Activity className="w-12 h-12 text-game-color" />
        </div>

        <h2 className="text-4xl font-black text-white uppercase tracking-[0.4em] mb-2 drop-shadow-[0_4px_20px_rgba(0,0,0,0.8)]">
          {gameId === 'acevo' ? 'AC EVO' : gameId.toUpperCase()} <span className="text-game-color">Bridge</span>
        </h2>

        <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.5em] mb-12 animate-in fade-in slide-in-from-bottom-2 duration-700">
          {gameId === 'acevo' ? 'V5.0 Sovereignty' : 'Golden Path Active'} • Protocol 0.1.0
        </p>

        {/* Loading Bar Container */}
        <div className="w-80 space-y-3">
          <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden border border-white/5 relative">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer"></div>
            <div className="h-full bg-game-color w-full animate-loading-strip shadow-[0_0_15px_var(--game-color)]"></div>
          </div>
          <div className="flex justify-between items-center px-1">
            <span className="text-[9px] font-black text-game-color uppercase tracking-[0.2em] animate-pulse">
              {status}
            </span>
            <span className="text-[9px] font-mono text-white/30">
              HEARTBEAT_READY
            </span>
          </div>
        </div>

        <div className="mt-12 flex items-center gap-10">
          <div className="flex flex-col items-center">
            <span className="text-[9px] text-white/20 font-black uppercase tracking-[0.3em] mb-1.5">Telemetry</span>
            <div className="flex items-center gap-1.5">
              <div className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className="text-[9px] text-emerald-500 font-bold uppercase tracking-widest">Active</span>
            </div>
          </div>
          <div className="w-px h-8 bg-white/10"></div>
          <div className="flex flex-col items-center">
            <span className="text-[9px] text-white/20 font-black uppercase tracking-[0.3em] mb-1.5">AI Mind</span>
            <div className="flex items-center gap-1.5">
              <div className="w-1 h-1 rounded-full bg-cyan-400 animate-pulse"></div>
              <span className="text-[9px] text-cyan-400 font-bold uppercase tracking-widest">Waking...</span>
            </div>
          </div>
        </div>
      </div>

      {/* Vignette & Grain Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-radial-vignette opacity-60"></div>
      <div className="absolute inset-0 pointer-events-none bg-[url('/noise.png')] opacity-[0.05]"></div>
    </div>
  );
}

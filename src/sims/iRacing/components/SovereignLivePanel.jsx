import React, { useState, useEffect, useCallback } from 'react';
import { SimBanner } from '../widgets';
import { Activity, Target, Mic, MicOff, Gamepad2, Radio, GitCompareArrows } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@core/components/ui/badge';
import { Switch } from '@core/components/ui/switch';
import { IRacingProfileCard } from './IRacingLicenseStrip';
import { TrackRecordComparison } from '../widgets/TrackRecordComparison';

// LocalStorage keys for quick-access toggles
const VOICE_COACH_KEY = 'iracing_voice_coach_enabled';
const AHK_PIT_CONTROL_KEY = 'iracing_ahk_pit_control_enabled';
const PIT_CHIEF_KEY = 'iracing_pit_chief_enabled';

/**
 * Live telemetry panel. Supports compact mode for the main layout.
 */
export function SovereignLivePanel({ gameId, frame, session, state, compact = false }) {
  const heartbeatAge = state?.heartbeat?.ts ? Date.now() - state.heartbeat.ts : Infinity;
  const heartbeatHealthy = heartbeatAge < 2000;

  const prevPBRef = React.useRef(null);
  const [showComparison, setShowComparison] = useState(false);

  // ═══════════════════════════════════════════════════════════════════════════
  // 🎙️ QUICK-ACCESS TOGGLE: Voice Coaching
  // ═══════════════════════════════════════════════════════════════════════════
  const [voiceCoachEnabled, setVoiceCoachEnabled] = useState(() => {
    const stored = localStorage.getItem(VOICE_COACH_KEY);
    return stored !== null ? stored === 'true' : true; // Default ON
  });

  const toggleVoiceCoach = useCallback((checked) => {
    setVoiceCoachEnabled(checked);
    localStorage.setItem(VOICE_COACH_KEY, String(checked));
    // Notify backend of voice coach state change
    if (window.electronAPI?.coaching?.setVoiceEnabled) {
      window.electronAPI.coaching.setVoiceEnabled(checked);
    }
    console.log(`[SovereignLivePanel] Voice Coaching ${checked ? 'ENABLED' : 'DISABLED'}`);
  }, []);

  // ═══════════════════════════════════════════════════════════════════════════
  // 🎮 QUICK-ACCESS TOGGLE: AutoHotkey Pit Control
  // ═══════════════════════════════════════════════════════════════════════════
  const [ahkPitControlEnabled, setAhkPitControlEnabled] = useState(() => {
    const stored = localStorage.getItem(AHK_PIT_CONTROL_KEY);
    return stored !== null ? stored === 'true' : true; // Default ON
  });

  const toggleAhkPitControl = useCallback((checked) => {
    setAhkPitControlEnabled(checked);
    localStorage.setItem(AHK_PIT_CONTROL_KEY, String(checked));
    // Notify backend of AHK pit control state change
    if (window.electronAPI?.automation?.setAhkEnabled) {
      window.electronAPI.automation.setAhkEnabled(checked);
    }
    console.log(`[SovereignLivePanel] AHK Pit Control ${checked ? 'ENABLED' : 'DISABLED'}`);
  }, []);

  // ═════════════════════════════════════════════════════════════════════════
  // 🎙️ QUICK-ACCESS TOGGLE: Pit Chief (The Organ Grinder)
  // ═════════════════════════════════════════════════════════════════════════
  const [pitChiefEnabled, setPitChiefEnabled] = useState(() => {
    const stored = localStorage.getItem(PIT_CHIEF_KEY);
    return stored !== null ? stored === 'true' : true; // Default ON
  });

  const togglePitChief = useCallback((checked) => {
    setPitChiefEnabled(checked);
    localStorage.setItem(PIT_CHIEF_KEY, String(checked));
    // Notify backend of Pit Chief state change
    if (window.electronAPI?.coaching?.setPitChiefEnabled) {
      window.electronAPI.coaching.setPitChiefEnabled(checked);
    }
    console.log(`[SovereignLivePanel] Pit Chief ${checked ? 'ENABLED' : 'DISABLED'}`);
  }, []);

  // Sync toggle states to backend on mount
  useEffect(() => {
    if (window.electronAPI?.coaching?.setVoiceEnabled) {
      window.electronAPI.coaching.setVoiceEnabled(voiceCoachEnabled);
    }
    if (window.electronAPI?.automation?.setAhkEnabled) {
      window.electronAPI.automation.setAhkEnabled(ahkPitControlEnabled);
    }
    if (window.electronAPI?.coaching?.setPitChiefEnabled) {
      window.electronAPI.coaching.setPitChiefEnabled(pitChiefEnabled);
    }
  }, []); // Only on mount

  // Fetch iRacing profile for license display
  const { data: iRacingProfile } = useQuery({
    queryKey: ['iracing-profile'],
    queryFn: async () => {
      if (!window.electronAPI?.iracing?.getProfile) return null;
      const result = await window.electronAPI.iracing.getProfile();
      return result?.success ? result.user : null;
    },
    staleTime: 60000, // Cache for 1 minute
    refetchOnWindowFocus: false
  });

  // --- CHURCH OF SPEED: FETCH ALL-TIME PERSONAL BEST (this car) ---
  const { data: personalBest, refetch: refetchPB } = useQuery({
    queryKey: ['personalBest', session?.trackName, session?.carName],
    queryFn: async () => {
      const track = session?.trackName || session?.TrackName;
      const car = session?.carName || session?.CarName;

      if (!track || !car) return null;

      const result = await window.electronAPI?.laps?.getBest(track, {
        carModel: car
      }, 1);

      if (result?.success && result.data && result.data.length > 0) {
        return result.data[0];
      }
      return null;
    },
    enabled: !!(session?.trackName || session?.TrackName),
    staleTime: 500, // Faster refresh during live sessions
  });

  // --- TRACK RECORD: BEST EVER AT THIS TRACK (any car) ---
  const { data: trackRecord } = useQuery({
    queryKey: ['trackRecord', session?.trackName],
    queryFn: async () => {
      const track = session?.trackName || session?.TrackName;
      if (!track) return null;

      const result = await window.electronAPI?.laps?.getBest(track, {}, 1);
      if (result?.success && result.data && result.data.length > 0) {
        return result.data[0];
      }
      return null;
    },
    enabled: !!(session?.trackName || session?.TrackName),
    staleTime: 5000,
  });

  // Track PB changes for success toast
  React.useEffect(() => {
    if (personalBest && prevPBRef.current && personalBest.lapTimeMs < prevPBRef.current.lapTimeMs) {
      // New all-time best detected!
      // NOTE: toast is usually available via 'sonner' or similar
      console.log('🏆 NEW ALL-TIME BEST DETECTED:', (personalBest.lapTimeMs / 1000).toFixed(3));
    }
    prevPBRef.current = personalBest;
  }, [personalBest]);

  // Real-time PB Refresh Trigger
  React.useEffect(() => {
    if (session?.lastLapComplete?.lapNumber > 0) {
      refetchPB();
    }
  }, [session?.lastLapComplete?.lapNumber, refetchPB]);

  if (!state.isConnected) {
    if (compact) return null;

    return (
      <div className="w-full px-6 pt-6 animate-in fade-in duration-1000">
        <div className="flex items-stretch gap-6 p-6 bg-white/5 border-2 border-dashed border-white/10 rounded-3xl">
          {/* Left: Telemetry Status */}
          <div className="flex-1 flex flex-col items-center justify-center py-6">
            <Activity className="w-12 h-12 text-white/20 mb-4 animate-pulse" />
            <h3 className="text-xl font-black text-white uppercase tracking-[0.3em]">Telemetry Offline</h3>
            <p className="text-white/40 max-w-sm text-center mt-2 text-xs font-bold uppercase tracking-widest leading-relaxed">
              Awaiting telemetry from {gameId.toUpperCase()}. Start the sim to resume live data.
            </p>
          </div>

          {/* Right: iRacing Profile Card */}
          {iRacingProfile && (
            <div className="w-auto border-l border-white/10 pl-6">
              <IRacingProfileCard profile={iRacingProfile} />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (compact) {
    return (
      <>
      <div className="w-full px-6 pt-4 animate-in slide-in-from-top-4 duration-700">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center justify-between overflow-hidden relative group backdrop-blur-md">
          <div className="absolute inset-0 bg-game-color/5 opacity-0 group-hover:opacity-100 transition-opacity"></div>

          <div className="flex items-center gap-6 relative">
            <div className="flex items-center gap-3 border-r border-white/10 pr-6 mr-2">
              <div className="p-2 bg-black/40 rounded-lg border border-white/5">
                <Activity className={`w-4 h-4 ${state.isConnected ? 'text-game-color animate-pulse' : 'text-white/20'}`} />
              </div>
              <div>
                <h4 className="text-[9px] font-black text-white/40 uppercase tracking-widest leading-none mb-1">Telemetry Link</h4>
                <span className="text-[10px] font-black text-white uppercase italic tracking-wider leading-none">
                  {state.isConnected ? 'Live Telemetry ACTIVE' : 'Awaiting Link'}
                </span>
                <div className="flex items-center gap-1 mt-1 text-[9px] font-mono text-white/40">
                  <span className={`inline-flex w-2 h-2 rounded-full ${heartbeatHealthy ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-rose-400 shadow-[0_0_6px_rgba(248,113,113,0.6)]'}`}></span>
                  <span>{heartbeatHealthy ? 'Pulse' : 'Waiting'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-8">
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Current Lap</span>
                <span className="text-sm font-mono font-black text-white tracking-tighter leading-none mt-1 transition-all duration-300">
                  L{frame?.currentLap || frame?.position?.lap || '0'}
                </span>
              </div>
              <div className="flex flex-col group/pb cursor-help relative">
                <div className="flex items-center gap-1">
                  <Target className="w-2.5 h-2.5 text-purple-400" />
                  <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">ALL-TIME BEST</span>
                  {personalBest && (
                    <Badge className="ml-2 bg-purple-500/10 text-purple-400 border-none text-[8px] h-3 px-1 font-black">REFERENCE</Badge>
                  )}
                </div>
                <div className="flex flex-col leading-none mt-1">
                  <span className="text-sm font-mono font-black text-purple-400 tracking-tighter shadow-purple-500/20 transition-all duration-300">
                    {personalBest ? formatTime(personalBest.lapTimeMs) : (session?.bestLap ? formatTime(session.bestLap.lapTime) : '--.---')}
                  </span>

                  {/* TRACK RECORD (any car) — show when no car PB or when record is from a different car */}
                  {trackRecord && (!personalBest || trackRecord.carModel !== personalBest?.carModel || trackRecord.lapTimeMs < personalBest?.lapTimeMs) && (
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[7px] font-bold text-amber-400/60 uppercase">Track Record:</span>
                      <span className="text-[9px] font-mono font-bold text-amber-400">
                        {formatTime(trackRecord.lapTimeMs)}
                      </span>
                      <span className="text-[7px] font-bold text-white/30 italic truncate max-w-[100px]">
                        {trackRecord.carModel}
                      </span>
                      <button
                        onClick={() => setShowComparison(true)}
                        className="ml-1 p-0.5 rounded bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/40 transition-all group/cmp"
                        title="Compare current car vs track record corner-by-corner"
                      >
                        <GitCompareArrows className="w-3 h-3 text-amber-400/60 group-hover/cmp:text-amber-400" />
                      </button>
                    </div>
                  )}

                  {/* PB SECTORS & CORNER DATA REFERENCE */}
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[7px] font-bold text-white/30 uppercase">Sectors:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[8px] font-mono font-bold text-white/60">{personalBest?.sector1Ms ? (personalBest.sector1Ms / 1000).toFixed(3) : 's1'}</span>
                        <span className="text-[8px] font-mono font-bold text-white/60">{personalBest?.sector2Ms ? (personalBest.sector2Ms / 1000).toFixed(3) : 's2'}</span>
                        <span className="text-[8px] font-mono font-bold text-white/60">{personalBest?.sector3Ms ? (personalBest.sector3Ms / 1000).toFixed(3) : 's3'}</span>
                      </div>
                    </div>
                    {personalBest?.corners?.length > 0 && (
                      <div className="flex items-center gap-2 border-l border-white/5 pl-4">
                        <span className="text-[7px] font-bold text-white/30 uppercase">Corners:</span>
                        <div className="flex gap-0.5">
                          {personalBest.corners.slice(0, 8).map((c, i) => (
                            <div key={i} className={`w-1 h-2 rounded-[1px] ${c.score > 90 ? 'bg-emerald-500' : c.score > 75 ? 'bg-blue-400' : 'bg-white/10'}`} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Live Delta</span>
                <span className={`text-sm font-mono font-black tracking-tighter leading-none mt-1 transition-all duration-300 ${frame?.delta > 0 ? 'text-rose-500' :
                  frame?.delta < 0 ? 'text-emerald-500' : 'text-white/40'
                  }`}>
                  {frame?.delta > 0 ? '+' : ''}{frame?.delta?.toFixed(3) || '0.000'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6 relative">
            {/* ═══════════════════════════════════════════════════════════════════
                🎛️ QUICK-ACCESS TOGGLES: Voice Coach & AHK Pit Control
                ISO-style switches for instant enable/disable without hunting in settings
            ═══════════════════════════════════════════════════════════════════ */}
            <div className="flex items-center gap-4 border-r border-white/10 pr-4">
              {/* Voice Coaching Toggle */}
              <div className="flex items-center gap-2 group cursor-pointer" title="Toggle AI Voice Coaching Output">
                <div className={`p-1.5 rounded-md transition-colors ${voiceCoachEnabled ? 'bg-cyan-500/20' : 'bg-white/5'}`}>
                  {voiceCoachEnabled ? (
                    <Mic className="w-3.5 h-3.5 text-cyan-400" />
                  ) : (
                    <MicOff className="w-3.5 h-3.5 text-white/30" />
                  )}
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[8px] font-black text-white/40 uppercase tracking-widest leading-none">Coaching</span>
                  <span className={`text-[9px] font-bold leading-none mt-0.5 ${voiceCoachEnabled ? 'text-cyan-400' : 'text-white/30'}`}>
                    {voiceCoachEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <Switch
                  checked={voiceCoachEnabled}
                  onCheckedChange={toggleVoiceCoach}
                  className="data-[state=checked]:bg-cyan-500 h-4 w-7"
                />
              </div>

              {/* AHK Pit Control Toggle */}
              <div className="flex items-center gap-2 group cursor-pointer" title="Toggle AutoHotkey Pit Control Automation">
                <div className={`p-1.5 rounded-md transition-colors ${ahkPitControlEnabled ? 'bg-purple-500/20' : 'bg-white/5'}`}>
                  <Gamepad2 className={`w-3.5 h-3.5 ${ahkPitControlEnabled ? 'text-purple-400' : 'text-white/30'}`} />
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[8px] font-black text-white/40 uppercase tracking-widest leading-none">Pit AHK</span>
                  <span className={`text-[9px] font-bold leading-none mt-0.5 ${ahkPitControlEnabled ? 'text-purple-400' : 'text-white/30'}`}>
                    {ahkPitControlEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <Switch
                  checked={ahkPitControlEnabled}
                  onCheckedChange={toggleAhkPitControl}
                  className="data-[state=checked]:bg-purple-500 h-4 w-7"
                />
              </div>

              {/* Pit Chief Toggle (The Organ Grinder) */}
              <div className="flex items-center gap-2 group cursor-pointer" title="Toggle Pit Chief - The Organ Grinder in your ear">
                <div className={`p-1.5 rounded-md transition-colors ${pitChiefEnabled ? 'bg-amber-500/20' : 'bg-white/5'}`}>
                  <Radio className={`w-3.5 h-3.5 ${pitChiefEnabled ? 'text-amber-400' : 'text-white/30'}`} />
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[8px] font-black text-white/40 uppercase tracking-widest leading-none">Pit Chief</span>
                  <span className={`text-[9px] font-bold leading-none mt-0.5 ${pitChiefEnabled ? 'text-amber-400' : 'text-white/30'}`}>
                    {pitChiefEnabled ? 'ON' : 'OFF'}
                  </span>
                </div>
                <Switch
                  checked={pitChiefEnabled}
                  onCheckedChange={togglePitChief}
                  className="data-[state=checked]:bg-amber-500 h-4 w-7"
                />
              </div>
            </div>

            <div className="flex flex-col items-end">
              <span className="text-[9px] font-black text-white/40 uppercase tracking-widest">Ingestion Priority</span>
              <div className="flex gap-1.5 mt-2">
                {[1, 2, 3, 4, 5, 6].map(i => (
                  <div key={i} className={`w-1 h-3 rounded-full ${state.isConnected ? 'bg-game-color/40 animate-pulse' : 'bg-white/10'}`} style={{ animationDelay: `${i * 150}ms` }}></div>
                ))}
              </div>
            </div>
            <div className="h-10 w-[1px] bg-white/10 mx-2"></div>
            <div className="flex flex-col items-center">
              <div className="w-10 h-10 border border-white/10 rounded-full flex items-center justify-center bg-black/40">
                <div className={`w-2 h-2 rounded-full ${state.isConnected ? 'bg-game-color shadow-[0_0_10px_rgba(var(--game-color-rgb),0.8)]' : 'bg-white/10'}`}></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Track Record Comparison Modal — rendered outside the layout, triggered by button */}
      <TrackRecordComparison
        open={showComparison}
        onOpenChange={setShowComparison}
        currentBest={personalBest}
        trackRecord={trackRecord}
        trackName={session?.trackName}
      />
      </>
    );
  }

  // Full Mode
  return (
    <div className="w-full px-6 pt-6 space-y-4 animate-in fade-in slide-in-from-top-6 duration-1000">
      <SimBanner
        frame={frame}
        session={session}
        state={state}
      />
      <TrackRecordComparison
        open={showComparison}
        onOpenChange={setShowComparison}
        currentBest={personalBest}
        trackRecord={trackRecord}
        trackName={session?.trackName}
      />
    </div>
  );
}

function formatTime(ms) {
  if (!ms || ms <= 0 || ms > 3600000) return '--.---';
  const m = Math.floor(ms / 60000);
  const s = ((ms % 60000) / 1000).toFixed(3);
  if (m > 0) {
    return `${m}:${s.padStart(6, '0')}`;
  }
  return s;
}

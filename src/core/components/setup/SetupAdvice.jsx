import React, { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { 
  AlertTriangle, 
  CheckCircle2,
  Lightbulb,
  Target,
  Volume2,
  VolumeX,
  Loader2,
  Share2,
  Check,
  Brain,
  Zap,
  Shield,
  Activity,
  Info
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';
import { synthesizeWithElevenLabs, hasElevenLabsKey } from '@/lib/ttsClient';
import PMRSetupConfigurator from './PMRSetupConfigurator';
import SetupDiffViewer from './SetupDiffViewer';
import { SetupDiffService } from '@/lib/setup-diff-service';

export default function SetupAdvice({ advice, session, voiceId, onShare, unitSystem = 'imperial' }) {
  const [isSharing, setIsSharing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const audioRef = useRef(null);

  if (!advice) return null;

  const parseJsonContent = (text) => {
    if (typeof text !== 'string') return null;
    try {
      const parsed = JSON.parse(text);
      return typeof parsed === 'object' ? parsed : null;
    } catch (_e) {
      return null;
    }
  };

  const formatPressure = (val) => {
    if (val === undefined || val === null || val === '') return '—';
    const num = Number(val);
    if (Number.isNaN(num)) return val;
    if (unitSystem === 'metric') {
      return `${(num / 14.5038).toFixed(2)} bar`;
    }
    return `${num.toFixed(1)} psi`;
  };

  const renderConfigCard = (config, idx) => (
    <div key={`${config.variant || config.name || 'config'}-${idx}`} className="border border-white/10 rounded-lg p-4 bg-white/5/40">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <div className="text-white font-semibold text-base">{config.name || config.variant || `Setup ${idx + 1}`}</div>
          {config.description && <p className="text-white/80 text-sm mt-1">{config.description}</p>}
        </div>
        {(config.variant || config.name) && (
          <Badge className="bg-rose-500/20 text-rose-300 border-rose-500/40 capitalize">
            {config.variant || 'setup'}
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {config.suspension && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <Target className="w-4 h-4 text-rose-400" /> Suspension
            </div>
            <div className="space-y-1 text-sm text-white">
              {config.suspension.rideHeight && (
                <div className="flex justify-between"><span className="text-white/80">Ride Height</span><span className="font-mono">F {config.suspension.rideHeight.front ?? '—'} • R {config.suspension.rideHeight.rear ?? '—'}</span></div>
              )}
              {config.suspension.camber && (
                <div className="flex justify-between"><span className="text-white/80">Camber</span><span className="font-mono">F {config.suspension.camber.front ?? '—'} • R {config.suspension.camber.rear ?? '—'}</span></div>
              )}
              {config.suspension.toe && (
                <div className="flex justify-between"><span className="text-white/80">Toe</span><span className="font-mono">F {config.suspension.toe.front ?? '—'} • R {config.suspension.toe.rear ?? '—'}</span></div>
              )}
            </div>
          </div>
        )}

        {config.aero && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <Target className="w-4 h-4 text-amber-400" /> Aero
            </div>
            <div className="space-y-1 text-sm text-white">
              {config.aero.frontWing && <div className="flex justify-between"><span className="text-white/80">Front Wing</span><span className="font-mono">{config.aero.frontWing}</span></div>}
              {config.aero.rearWing && <div className="flex justify-between"><span className="text-white/80">Rear Wing</span><span className="font-mono">{config.aero.rearWing}</span></div>}
              {config.aero.splitter && <div className="flex justify-between"><span className="text-white/80">Splitter</span><span className="font-mono">{config.aero.splitter}</span></div>}
            </div>
          </div>
        )}

        {config.differential && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <Target className="w-4 h-4 text-green-400" /> Differential
            </div>
            <div className="space-y-1 text-sm text-white">
              {Object.entries(config.differential).map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <span className="text-white/80 capitalize">{k}</span>
                  <span className="font-mono">{v}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {config.tires && (
          <div className="space-y-2">
            <div className="text-sm text-white font-semibold flex items-center gap-2">
              <Target className="w-4 h-4 text-cyan-400" /> Tires
            </div>
            <div className="space-y-1 text-sm text-white">
              {config.tires.pressures && (
                <div className="flex justify-between">
                  <span className="text-white/80">Pressures</span>
                  <span className="font-mono">
                    FL {formatPressure(config.tires.pressures.fl)} • FR {formatPressure(config.tires.pressures.fr)} • RL {formatPressure(config.tires.pressures.rl)} • RR {formatPressure(config.tires.pressures.rr)}
                  </span>
                </div>
              )}
              {config.tires.compound && (
                <div className="flex justify-between">
                  <span className="text-white/80">Compound</span>
                  <span className="font-mono">{config.tires.compound}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const parsedAdvice = parseJsonContent(advice);
  const hasJsonConfigs = parsedAdvice?.configurations?.length > 0;
  
  // Detect if this is a PMR setup (check game name in session or parsed advice)
  const isPMR = session?.game?.toLowerCase().includes('pmr') || 
                session?.game?.toLowerCase().includes('project motor racing') ||
                parsedAdvice?.game?.toLowerCase().includes('pmr');

  const handleShare = async () => {
    if (!session?.id) return;
    setIsSharing(true);
    try {
      await onShare(session.id);
    } finally {
      setIsSharing(false);
    }
  };

  const handleReadAloud = async () => {
    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
      return;
    }

    setIsLoading(true);
    try {
      let audioBlob;
      if (hasElevenLabsKey()) {
        audioBlob = await synthesizeWithElevenLabs(advice, voiceId);
      } else {
        const response = await fetch('/api/elevenlabs-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: advice,
            voice_id: voiceId
          }),
        });

        const data = await response.json();
        
        if (data.error) {
          toast.error(data.error);
          return;
        }

        audioBlob = new Blob(
          [Uint8Array.from(atob(data.audio), c => c.charCodeAt(0))],
          { type: data.mimeType }
        );
      }
      const audioUrl = URL.createObjectURL(audioBlob);
      
      if (audioRef.current) {
        audioRef.current.src = audioUrl;
        
        // Apply selected speaker device (use system default if not set)
        const deviceId = localStorage.getItem('audio_output_device');
        if (deviceId && deviceId !== 'default' && deviceId !== '' && audioRef.current.setSinkId) {
          try {
            await audioRef.current.setSinkId(deviceId);
            console.log('[SetupAdvice] Using audio device:', deviceId);
          } catch (err) {
            console.warn('[SetupAdvice] Custom device failed, using system default:', err.message);
          }
        }
        
        audioRef.current.play();
        setIsPlaying(true);
        
        audioRef.current.onended = () => {
          setIsPlaying(false);
          URL.revokeObjectURL(audioUrl);
        };
      }
    } catch (error) {
      toast.error('Failed to generate audio');
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <Card className="bg-gradient-to-br from-zinc-900 to-zinc-900/50 border-white/10 backdrop-blur overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl -translate-y-32 translate-x-32" />
        <CardHeader className="pb-4 relative">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
              <Target className="w-6 h-6 text-rose-500" />
              Setup Recommendations
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleReadAloud}
                disabled={isLoading}
                className="border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10 hover:text-cyan-300"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </Button>
              {session?.is_shared ? (
                <Badge className="bg-green-500/20 text-green-400 border-green-500/30 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  Shared
                </Badge>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleShare}
                  disabled={isSharing}
                  className="border-rose-500/30 text-rose-400 hover:bg-rose-500/10 hover:text-rose-300"
                >
                  {isSharing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Share2 className="w-4 h-4 mr-1" />
                      Share
                    </>
                  )}
                </Button>
              )}
              <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/30">
                {session?.car_name}
              </Badge>
            </div>
          </div>
          <audio ref={audioRef} style={{ display: 'none' }} />
          <p className="text-white/80 text-sm mt-1">
            {session?.track_name} • {session?.session_type?.charAt(0).toUpperCase() + session?.session_type?.slice(1)} • {session?.weather_condition?.charAt(0).toUpperCase() + session?.weather_condition?.slice(1)}
          </p>
        </CardHeader>
        <CardContent className="relative">
          {hasJsonConfigs && isPMR ? (
            <PMRSetupConfigurator
              configurations={parsedAdvice.configurations}
              metadata={{
                carName: session?.car_name,
                trackName: session?.track_name,
                conditions: session?.weather_condition,
                temperature: session?.track_temp
              }}
              unitSystem={unitSystem}
            />
          ) : hasJsonConfigs ? (
            <div className="space-y-3">
              {parsedAdvice.configurations.map((config, idx) => renderConfigCard(config, idx))}
            </div>
          ) : (
            <div className="prose prose-invert prose-sm max-w-none">
              <ReactMarkdown
                components={{
                  h1: ({ children }) => <h1 className="text-xl font-bold text-white mt-4 mb-2">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-lg font-semibold text-white mt-4 mb-2">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-base font-medium text-rose-400 mt-3 mb-2">{children}</h3>,
                  h4: ({ children }) => <h4 className="text-sm font-bold text-white mt-3 mb-1 uppercase tracking-wider">{children}</h4>,
                  h5: ({ children }) => <h5 className="text-xs font-bold text-white mt-2 mb-1 uppercase">{children}</h5>,
                  h6: ({ children }) => <h6 className="text-xs font-bold text-white mt-2 mb-1">{children}</h6>,
                  p: ({ children }) => <p className="text-white leading-relaxed mb-3">{children}</p>,
                  ul: ({ children }) => <ul className="space-y-2 my-3">{children}</ul>,
                  li: ({ children }) => (
                    <li className="flex items-start gap-2 text-white">
                      <CheckCircle2 className="w-4 h-4 text-rose-500 mt-1 flex-shrink-0" />
                      <span>{children}</span>
                    </li>
                  ),
                  strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
                  em: ({ children }) => <em className="text-cyan-400">{children}</em>,
                  code: ({ children }) => (
                    <code className="bg-white/10 text-amber-400 px-1.5 py-0.5 rounded text-sm font-mono">
                      {children}
                    </code>
                  ),
                  blockquote: ({ children }) => (
                    <blockquote className="border-l-2 border-rose-500 pl-4 my-4 text-white/80 italic">
                      {children}
                    </blockquote>
                  ),
                }}
              >
                {advice}
              </ReactMarkdown>
            </div>
          )}
        </CardContent>
      </Card>


      
      {/* 🧬 Manual Evolution Guide (Manual Backup List) */}
      {(hasJsonConfigs || (typeof advice === 'string' && advice.includes('delta'))) && (
        <Card className="bg-white/5 border-white/10 border-l-4 border-l-cyan-500 overflow-hidden">
          <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-cyan-400" />
                Manual Evolution Sheet
              </CardTitle>
              <CardDescription>
                Reference this list for manual in-game adjustments if the binary file fails to load.
              </CardDescription>
            </div>
            <Badge className="bg-cyan-500/10 text-cyan-400 border-cyan-500/30">
              Evolutionary Deltas
            </Badge>
          </CardHeader>
          <CardContent className="space-y-6">


            <div className="space-y-4">
              <div className="p-3 bg-white/10/30 rounded border border-white/15/50 text-xs text-white/80 flex items-start gap-3">
                <Info className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
                <p>
                  These values represent the <strong>precise shifts</strong> from your baseline. 
                  Apply them in-game manually using these offsets to achieve the Cathedral handle profile.
                </p>
              </div>

              {hasJsonConfigs && session?.current_setup ? (
                /* Interactive Diff Viewer if we have baseline + json recommendation */
                <SetupDiffViewer 
                   diffReport={SetupDiffService.compare(
                     session.current_setup.configurations?.[0] || {}, 
                     parsedAdvice.configurations[0]
                   )} 
                />
              ) : (
                /* Fallback bullet list of changes extracted from AI text if no direct baseline match */
                <div className="space-y-2">
                   <div className="text-xs uppercase font-bold text-white/60 tracking-wider px-2">Recommended Adjustments</div>
                   <div className="prose prose-invert prose-sm max-w-none bg-black/40 rounded-lg p-4 border border-white/10">
                     <ReactMarkdown>
                        {advice.match(/delta|change|adjust|increase|decrease/i) 
                          ? advice // Use full advice if it looks like a list
                          : "AI advice is semantic. Review the 'Setup Recommendations' section above for specific values."}
                     </ReactMarkdown>
                   </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            Pro Tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3 p-3 bg-white/10/30 rounded-lg border border-white/15/50">
            <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-white text-sm">
              Make one change at a time and test thoroughly before making additional adjustments. This helps identify which changes improve the car.
            </p>
          </div>
          <div className="flex items-start gap-3 p-3 bg-white/10/30 rounded-lg border border-white/15/50">
            <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
            <p className="text-white text-sm">
              Log your changes and their effects. Small incremental adjustments are more effective than large changes.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
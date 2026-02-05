import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Brain, Activity, AlertTriangle, Lightbulb, Volume2, VolumeX, History, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { callLLM } from '@/utils/llmClient';
import { synthesizeWithElevenLabs, hasElevenLabsKey } from '@/lib/ttsClient';
import { RealTimeCoachingService } from '@/lib/realtime-coaching-service';

export default function LiveCoachMonitor({ liveTelemetryData, isConnected, sessionId, steamId, driverDNA, aiDelta, aiTarget }) {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [warnings, setWarnings] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [comparisons, setComparisons] = useState([]);
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [speakWarnings, setSpeakWarnings] = useState(true);
  const [preSessionInsights, setPreSessionInsights] = useState([]);
  const analysisIntervalRef = useRef(null);
  const audioRef = useRef(null);
  const previousDataRef = useRef(null);
  const coachingServiceRef = useRef(null);
  const [activeZone, setActiveZone] = useState(null);
  const cooldownRef = useRef({ braking: 0, apex: 0, exit: 0, ai_pb: 0 });

  // Speak warning using ElevenLabs TTS with audio device routing
  const speakWarning = async (text) => {
    if (!speakWarnings || !text) return;
    
    try {
      if (hasElevenLabsKey()) {
        const voiceId = localStorage.getItem('tts_voice_id') || 'pNInz6obpgDQGcFmaJgB';
        const audioBlob = await synthesizeWithElevenLabs(text, voiceId);
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audioRef.current = audio;
        
        // Apply selected speaker device (use system default if not set)
        const deviceId = localStorage.getItem('audio_output_device');
        if (deviceId && deviceId !== 'default' && deviceId !== '' && audio.setSinkId) {
          try {
            await audio.setSinkId(deviceId);
            console.log('[LiveCoachMonitor] Using audio device:', deviceId);
          } catch (err) {
            console.warn('[LiveCoachMonitor] Custom device failed, using system default:', err.message);
          }
        }
        
        audio.onended = () => URL.revokeObjectURL(audioUrl);
        await audio.play();
      } else if ('speechSynthesis' in window) {
        // Fallback to browser TTS
        const utterance = new SpeechSynthesisUtterance(text);
        window.speechSynthesis.speak(utterance);
      }
    } catch (error) {
      console.error('[LiveCoachMonitor] TTS error:', error);
    }
  };

  // Check trigger zones for proactive coaching
  const checkTriggerZones = (telemetry) => {
    if (!telemetry) return;
    // This can be expanded with zone-specific coaching logic
    // For now, we'll rely on the coaching service analysis
  };

  // Initialize coaching service
  useEffect(() => {
    if (sessionId && steamId) {
      const service = new RealTimeCoachingService();
      service.initialize(sessionId, steamId).then(() => {
        coachingServiceRef.current = service;
        
        // Generate pre-session insights
        if (service.timeline && service.patterns) {
          service.generatePreSessionCoaching(
            { track_name: 'Current Track', driverDNA },
            service.timeline,
            service.patterns
          ).then(insights => {
            if (insights.length > 0) {
              setPreSessionInsights(insights);
              toast.info('Oracle has pre-session insights for you');
            }
          });
        }
      });
    }
  }, [sessionId, steamId, driverDNA]);

  useEffect(() => {
    if (isConnected && isMonitoring && liveTelemetryData) {
      checkTriggerZones(liveTelemetryData);
    }
  }, [isConnected, isMonitoring, liveTelemetryData]);

  // Proactive Pace Announcements
  useEffect(() => {
    if (!isMonitoring || !aiDelta || aiDelta > -0.05) return;
    const now = Date.now();
    if (now - cooldownRef.current.ai_pb > 45000) {
      handlePaceAnnouncement(aiDelta);
      cooldownRef.current.ai_pb = now;
    }
  }, [aiDelta, isMonitoring]);

  const handlePaceAnnouncement = (delta) => {
    const message = `📈 AI PACE ALERT: Beating Oracle Target by ${Math.abs(delta).toFixed(3)}s!`;
    const speech = `You are on pace for a new machine-predicted personal best. You're ${Math.abs(delta).toFixed(1)} tenths up on the oracle's target. Stay focused.`;
    
    setSuggestions(prev => [{ message, severity: 'success', type: 'pace' }, ...prev].slice(0, 5));
    speakWarning(speech);
  };

  const analyzeTelemetry = async () => {
    if (!liveTelemetryData) return;

    const current = liveTelemetryData;
    const previous = previousDataRef.current;

    // Use enhanced coaching service (Pure AI & Historical Context)
    if (coachingServiceRef.current) {
      try {
        const insights = await coachingServiceRef.current.analyzeFrame(current, {
          corner: current.corner,
          driverDNA: driverDNA || {}
        });

        setWarnings(insights.warnings || []);
        setSuggestions(insights.suggestions || []);
        setPredictions(insights.predictions || []);
        setComparisons(insights.comparisons || []);
        setLastAnalysis(new Date());
        previousDataRef.current = current;
      } catch (error) {
        console.error('Coaching analysis error:', error);
      }
    }
  };

  const toggleMonitoring = () => {
    setIsMonitoring(!isMonitoring);
    if (!isMonitoring) {
      toast.success('AI Coach monitoring started');
    } else {
      toast.info('AI Coach monitoring paused');
    }
  };

  if (!isConnected) {
    return (
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-500" />
            Live AI Coach Monitor
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-white/60 text-sm text-center py-8">
            Connect live telemetry to enable AI monitoring
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-500" />
            Live AI Coach Monitor
            {isMonitoring && (
              <Activity className="w-4 h-4 text-green-400 animate-pulse" />
            )}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSpeakWarnings(!speakWarnings)}
              className={speakWarnings ? 'text-purple-400' : 'text-white/60'}
            >
              {speakWarnings ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </Button>
            <Button
              size="sm"
              onClick={toggleMonitoring}
              className={isMonitoring ? 'bg-rose-600 hover:bg-rose-700' : 'bg-green-600 hover:bg-green-700'}
            >
              {isMonitoring ? 'Pause' : 'Start'} Monitoring
            </Button>
          </div>
        </div>
        {lastAnalysis && (
          <p className="text-white/40 text-xs mt-1">
            Last analysis: {lastAnalysis.toLocaleTimeString()}
          </p>
        )}
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[300px] pr-4">
          <div className="space-y-3">
            {/* Critical Warnings */}
            {warnings.length > 0 && (
              <div className="space-y-2">
                {warnings.map((warning, idx) => (
                  <div
                    key={`warning-${idx}`}
                    className="flex items-start gap-2 p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg"
                  >
                    <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 flex-shrink-0" />
                    <p className="text-rose-400 text-sm">{warning}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Suggestions */}
            {suggestions.length > 0 && (
              <div className="space-y-2">
                {suggestions.map((suggestion, idx) => (
                  <div
                    key={`suggestion-${idx}`}
                    className="flex items-start gap-2 p-3 bg-purple-500/10 border border-purple-500/30 rounded-lg"
                  >
                    <Lightbulb className="w-4 h-4 text-purple-400 mt-0.5 flex-shrink-0" />
                    <p className="text-purple-400 text-sm">{suggestion}</p>
                  </div>
                ))}
              </div>
            )}

            {/* No issues */}
            {warnings.length === 0 && suggestions.length === 0 && isMonitoring && (
              <div className="text-center py-8 text-white/60 text-sm">
                <Activity className="w-8 h-8 mx-auto mb-2 text-green-500 opacity-50" />
                All systems nominal. Monitoring...
              </div>
            )}

            {/* Not monitoring */}
            {!isMonitoring && (
              <div className="text-center py-8 text-white/60 text-sm">
                Click “Start Monitoring” to enable AI coach analysis
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
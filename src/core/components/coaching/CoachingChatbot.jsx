import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Badge } from "@core/components/ui/badge";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { MessageSquare, Send, Loader2, Brain, Zap, Database, TrendingUp, Volume2, VolumeX } from 'lucide-react';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import { callLLM } from '@/utils/llmClient';
import { synthesizeWithElevenLabs, hasElevenLabsKey } from '@/lib/ttsClient';
import { COACHING_AGENT_PROMPT } from '@/assets/setup/coaching-agent-spec';
import { detectArchetype } from '@/assets/setup/archetype-engine-logic';
import { TRACK_HISTORIAN_AGENT_PROMPT } from '@/assets/setup/track-historian-spec';
import { RACE_ENGINEER_AGENT_PROMPT } from '@/assets/setup/race-engineer-spec';
import { TRACK_HISTORIAN_VOICE_BIBLE } from '@/assets/setup/historian-voice-bible';
import { routeCoachingQuery, AGENT_TYPES } from '@/assets/setup/coaching-router';
import { TELEMETRY_FAULT_MATRIX } from '@/assets/setup/telemetry-fault-matrix';
import { MASTERY_PROTOCOL_FORMAT } from '@/assets/setup/mastery-protocol';
import { SPA_FRANCORCHAMPS_GRAPH } from '@/assets/setup/spa-track-graph';
import { calculatePaceGap, getGovernanceTier } from '@/assets/setup/skill-evaluation-logic';
import { analyzeSkillEvolution, getRecommendedDrills } from '@/assets/setup/driver-dna-engine';
import { ACADEMY_RANKS } from '@/assets/setup/progression-ranks';
import { evaluateRankProgression } from '@/assets/setup/ritual-progression-logic';

export default function CoachingChatbot({ currentSession, currentTelemetry, sessions, onTokenUpdate }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(null);
  const [currentRank, setCurrentRank] = useState(localStorage.getItem('academy_rank') || ACADEMY_RANKS.INITIATE.id);
  const audioRef = useRef(null);
  const scrollRef = useRef(null);

  // Rough token estimation function (4 chars ≈ 1 token)
  const estimateTokens = (text) => {
    return Math.ceil(text.length / 4);
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const analyzeDrivingTechniques = () => {
    if (!currentTelemetry?.statistics?.channels) return null;

    const stats = currentTelemetry.statistics.channels;
    const analysis = {};

    // Trail Braking Analysis
    if (stats.brake && stats.steering) {
      const avgBrakeWhileSteering = stats.brake.avg || 0;
      analysis.trailBraking = {
        detected: avgBrakeWhileSteering > 20,
        intensity: avgBrakeWhileSteering,
        assessment: avgBrakeWhileSteering > 40 ? 'Aggressive trail braking detected' :
          avgBrakeWhileSteering > 20 ? 'Moderate trail braking usage' :
            'Limited trail braking - potential for improvement'
      };
    }

    // Corner Speed Analysis
    if (stats.speed && stats.steering) {
      const minSpeed = stats.speed.min || 0;
      const maxSpeed = stats.speed.max || 0;
      const avgSpeed = stats.speed.avg || 0;
      const speedRange = maxSpeed - minSpeed;

      analysis.cornerSpeed = {
        minSpeed: minSpeed.toFixed(0),
        avgSpeed: avgSpeed.toFixed(0),
        maxSpeed: maxSpeed.toFixed(0),
        speedVariation: speedRange.toFixed(0),
        assessment: speedRange > 150 ? 'Good speed variation - proper corner exit acceleration' :
          speedRange > 100 ? 'Moderate speed variation' :
            'Limited speed variation - potential carrying too much/little speed'
      };
    }

    // Throttle Application Analysis
    if (stats.throttle && stats.speed) {
      const avgThrottle = stats.throttle.avg || 0;
      const maxThrottle = stats.throttle.max || 0;

      analysis.throttleControl = {
        avgApplication: avgThrottle.toFixed(1),
        maxApplication: maxThrottle.toFixed(1),
        assessment: avgThrottle > 60 ? 'High average throttle - good on straights' :
          avgThrottle > 40 ? 'Moderate throttle usage' :
            'Low throttle usage - check if being too cautious on exits'
      };
    }

    // Brake Pressure Analysis
    if (stats.brake) {
      const avgBrake = stats.brake.avg || 0;
      const maxBrake = stats.brake.max || 0;

      analysis.braking = {
        avgPressure: avgBrake.toFixed(1),
        maxPressure: maxBrake.toFixed(1),
        assessment: maxBrake > 90 ? 'Strong initial brake pressure - good' :
          maxBrake > 70 ? 'Moderate brake pressure' :
            'Low brake pressure - potentially leaving time on table'
      };
    }

    // G-Force Analysis (if available)
    if (stats.gforcelong || stats.gforcelat) {
      const gLong = stats.gforcelong || {};
      const gLat = stats.gforcelat || {};

      analysis.gForces = {
        maxBraking: Math.abs(gLong.min || 0).toFixed(2),
        maxAccel: (gLong.max || 0).toFixed(2),
        maxLateral: Math.max(Math.abs(gLat.min || 0), Math.abs(gLat.max || 0)).toFixed(2),
        assessment: 'G-force data available for detailed analysis'
      };
    }

    // Archetype Detection
    const archetype = detectArchetype(currentTelemetry.statistics);
    if (archetype) {
      analysis.archetype = archetype;
    }

    // Fault Detection logic integration
    analysis.faults = [];
    Object.values(TELEMETRY_FAULT_MATRIX).forEach(fault => {
      if (fault.detection(currentTelemetry.statistics, archetype)) {
        analysis.faults.push(fault);
      }
    });

    return analysis;
  };

  const formatHandlingIssues = (issues) => {
    if (!issues || issues.length === 0) return '';
    return issues.map(issue => {
      if (typeof issue === 'string') return issue;
      const phases = issue?.phases?.length ? ` (${issue.phases.join('/')})` : '';
      return `${issue.id}${phases}`;
    }).join(', ');
  };

  const buildContext = () => {
    let context = `You are an expert sim racing coach and race engineer. Provide concise, actionable advice based on the available data.

## AVAILABLE CONTEXT:
`;

    // Current Session Data
    if (currentSession) {
      context += `
### Current Session:
- **Track:** ${currentSession.track_name}
- **Car:** ${currentSession.car_name}
- **Game:** ${currentSession.game?.toUpperCase()}
- **Best Lap:** ${currentSession.lap_time || 'Not recorded'}
- **Weather:** ${currentSession.weather_condition}
- **Track Temp:** ${currentSession.track_temp}°C
- **Session Type:** ${currentSession.session_type}
${formatHandlingIssues(currentSession.handling_issues) ? `- **Handling Issues:** ${formatHandlingIssues(currentSession.handling_issues)}` : ''}
${currentSession.driver_feedback ? `- **Driver Notes:** ${currentSession.driver_feedback}` : ''}
`;

      // Include AI Advice if available
      if (currentSession.ai_advice) {
        context += `
### Previous Setup Analysis:
${currentSession.ai_advice.substring(0, 1500)}...
`;
      }

      // Include Coaching if available
      if (currentSession.driver_coaching) {
        context += `
### Previous Coaching Advice:
${currentSession.driver_coaching.substring(0, 1500)}...
`;
      }
    }

    // Telemetry Data with Technique Analysis
    if (currentTelemetry?.statistics) {
      const stats = currentTelemetry.statistics.channels;
      context += `
### Telemetry Data Available:
- **Channels:** ${currentTelemetry.statistics.availableChannels?.join(', ')}
- **Duration:** ${currentTelemetry.statistics.duration?.toFixed(1)}s
${stats.speed ? `- **Speed:** Avg ${stats.speed.avg?.toFixed(0)} km/h, Max ${stats.speed.max?.toFixed(0)} km/h, Min ${stats.speed.min?.toFixed(0)} km/h` : ''}
${stats.rpm ? `- **RPM:** Range ${stats.rpm.min?.toFixed(0)}-${stats.rpm.max?.toFixed(0)}` : ''}
${stats.throttle ? `- **Throttle:** Avg ${stats.throttle.avg?.toFixed(0)}%, Max ${stats.throttle.max?.toFixed(0)}%` : ''}
${stats.brake ? `- **Brake:** Avg ${stats.brake.avg?.toFixed(0)}%, Max ${stats.brake.max?.toFixed(0)}%` : ''}
${stats.steering ? `- **Steering:** Available for corner analysis` : ''}
${stats.gforcelong ? `- **Longitudinal G-Force:** ${stats.gforcelong.min?.toFixed(2)}g to ${stats.gforcelong.max?.toFixed(2)}g` : ''}
${stats.gforcelat ? `- **Lateral G-Force:** ${stats.gforcelat.min?.toFixed(2)}g to ${stats.gforcelat.max?.toFixed(2)}g` : ''}
`;

      // Add driving technique analysis
      const techniqueAnalysis = analyzeDrivingTechniques();
      if (techniqueAnalysis) {
        context += `
### 🎯 DRIVING TECHNIQUE ANALYSIS:
`;

        if (techniqueAnalysis.trailBraking) {
          context += `
**Trail Braking:**
- Intensity: ${techniqueAnalysis.trailBraking.intensity.toFixed(1)}%
- ${techniqueAnalysis.trailBraking.assessment}
`;
        }

        if (techniqueAnalysis.cornerSpeed) {
          context += `
**Corner Speed Profile:**
- Min: ${techniqueAnalysis.cornerSpeed.minSpeed} km/h
- Max: ${techniqueAnalysis.cornerSpeed.maxSpeed} km/h
- Speed Variation: ${techniqueAnalysis.cornerSpeed.speedVariation} km/h
- ${techniqueAnalysis.cornerSpeed.assessment}
`;
        }

        if (techniqueAnalysis.throttleControl) {
          context += `
**Throttle Application:**
- Average: ${techniqueAnalysis.throttleControl.avgApplication}%
- Maximum: ${techniqueAnalysis.throttleControl.maxApplication}%
- ${techniqueAnalysis.throttleControl.assessment}
`;
        }

        if (techniqueAnalysis.braking) {
          context += `
**Braking Performance:**
- Average Pressure: ${techniqueAnalysis.braking.avgPressure}%
- Peak Pressure: ${techniqueAnalysis.braking.maxPressure}%
- ${techniqueAnalysis.braking.assessment}
`;
        }

        if (techniqueAnalysis.gForces) {
          context += `
**G-Force Analysis:**
- Max Braking: ${techniqueAnalysis.gForces.maxBraking}g
- Max Acceleration: ${techniqueAnalysis.gForces.maxAccel}g
- Max Lateral: ${techniqueAnalysis.gForces.maxLateral}g
- ${techniqueAnalysis.gForces.assessment}
`;
        }

        // Add Archetype Context
        if (techniqueAnalysis.archetype) {
          context += `
### 🏁 DETECTED CORNER ARCHETYPE:
- **Type:** ${techniqueAnalysis.archetype.name}
- **Master Protocol:** ${techniqueAnalysis.archetype.protocol}
`;
        }

        // Add Fault Context
        if (techniqueAnalysis.faults?.length > 0) {
          context += `
### ⚠️ DETECTED TELEMETRY FAULTS:
${techniqueAnalysis.faults.map(f => `- **${f.name}**: ${f.message}`).join('\n')}
`;
        }
      }
    }

    // Historical Data Summary
    if (sessions?.length > 0) {
      const trackSessions = sessions.filter(s =>
        s.track_name === currentSession?.track_name &&
        s.car_name === currentSession?.car_name
      ).slice(0, 5);

      if (trackSessions.length > 0) {
        context += `
### Historical Performance (Same Track/Car):
${trackSessions.map((s, i) =>
          `${i + 1}. ${new Date(s.created_date).toLocaleDateString()} - Lap: ${s.lap_time || 'N/A'} - ${s.weather_condition}`
        ).join('\n')}
`;
      }
    }

    context += `

## RESPONSE GUIDELINES:
- **MASTER COACH PROTOCOL**: You are the Master Coach. Speak with authority but encouragement.
- **TELEMETRY EVIDENCE**: Always quote specific telemetry numbers (e.g., "trailing 25% brake into the apex") to back up your claims.
- **THE LIMIT**: If the setup is good but the lap is slow, push the driver to the **AI Coaching** tab for technique drills.
- Keep responses to 2-4 focused paragraphs.
`;

    return `${COACHING_AGENT_PROMPT}\n\n${context}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');

    // Add user message
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const context = buildContext();
      const techniqueAnalysis = analyzeDrivingTechniques();

      // Phase 4: Real-Time Skill Evaluation
      const trackGraph = currentSession?.track_name?.toLowerCase().includes('spa') ? SPA_FRANCORCHAMPS_GRAPH : null;
      const paceGap = calculatePaceGap(currentSession?.lap_time, trackGraph?.benchmarkLapTime);
      const governanceTier = getGovernanceTier(paceGap);

      // Phase 4: Driver Growth Summary
      const skillProfile = analyzeSkillEvolution(sessions);
      const recommendedDrills = getRecommendedDrills(skillProfile);

      // Phase 5: Ritual Progression
      const nextRank = evaluateRankProgression({
        paceGap,
        consistencyScore: skillProfile?.consistencyScore || 0,
        faultFrequency: skillProfile?.faultFrequency || {}
      }, currentRank);

      if (nextRank !== currentRank) {
        setCurrentRank(nextRank);
        localStorage.setItem('academy_rank', nextRank);
        routingNote = `🎊 **PROMOTION RITUAL**: You have been initiated as an **${ACADEMY_RANKS[nextRank].title}**!`;
      }

      // Determine the Specialist Agent
      const agentType = routeCoachingQuery(userMessage, {
        track: currentSession?.track_name,
        archetype: techniqueAnalysis?.archetype,
        paceGap: paceGap
      });

      let systemPrompt = COACHING_AGENT_PROMPT;
      const rankData = ACADEMY_RANKS[nextRank];

      // Specialist selection logic...
      if (agentType === AGENT_TYPES.HISTORIAN) {
        systemPrompt = `${TRACK_HISTORIAN_AGENT_PROMPT}\n\n## VOICE BIBLE:\n${JSON.stringify(TRACK_HISTORIAN_VOICE_BIBLE, null, 2)}`;
        const greeting = rankData.ritualGreeting;
        routingNote = routingNote ? `${routingNote}\n\n**Agent:** ${greeting}` : `**Agent:** ${greeting}`;

        // Add Spa data if applicable
        if (currentSession?.track_name?.toLowerCase().includes('spa')) {
          systemPrompt += `\n\n## TRACK GRAPH DATA (SPA-FRANCORCHAMPS):\n${JSON.stringify(SPA_FRANCORCHAMPS_GRAPH, null, 2)}`;
        }
      } else if (agentType === AGENT_TYPES.ANALYST) {
        routingNote = routingNote ? `${routingNote}\n\n**Agent:** The Telemetry Analyst is reviewing raw sensor data.` : `**Agent:** The Telemetry Analyst is reviewing raw sensor data.`;
      } else if (agentType === AGENT_TYPES.ENGINEER) {
        systemPrompt = RACE_ENGINEER_AGENT_PROMPT;
        routingNote = routingNote ? `${routingNote}\n\n**Agent:** ${rankData.ritualGreeting}` : `**Agent:** ${rankData.ritualGreeting}`;
      } else {
        // Master Coach greeting
        routingNote = routingNote ? `${routingNote}\n\n**Agent:** ${rankData.ritualGreeting}` : "";
      }

      // If pace gap is high but user asked for setup/historian, the router will have returned MASTER.
      // We should inform the user why they are being routed to the Master.
      if (paceGap > 1.5 && (userMessage.toLowerCase().includes('setup') || userMessage.toLowerCase().includes('corner'))) {
        routingNote = "**Academy Governance:** Your current pace gap (${paceGap}s) requires fundamental discipline. The Master Coach is intervening.";
      }

      const conversationHistory = messages.slice(-4).map(m =>
        `${m.role === 'user' ? 'Driver' : 'Coach'}: ${m.content}`
      ).join('\n\n');

      const protocolGuideline = `\n\n## RESPONSE PROTOCOL:\nAlways format your response using the **MASTERY PROTOCOL**:\n${MASTERY_PROTOCOL_FORMAT}`;

      const growthContext = `\n\n## DRIVER GROWTH ENGINE:\n- **Pace Gap**: ${paceGap.toFixed(3)}s\n- **Current Tier**: ${governanceTier}\n- **Recommended Drills**: ${recommendedDrills.join(', ')}`;

      const prompt = `${systemPrompt}\n\n${context}\n\n${growthContext}\n\n${protocolGuideline}\n\n## CONVERSATION HISTORY:\n${conversationHistory || 'This is the first message.'}\n\n## DRIVER QUESTION:\n${userMessage}`;

      const response = await callLLM(prompt);

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: routingNote ? `${routingNote}\n\n${response}` : response
      }]);

      // Track tokens used
      const promptTokens = estimateTokens(prompt);
      const responseTokens = estimateTokens(response);
      const totalTokens = promptTokens + responseTokens;

      if (onTokenUpdate) {
        onTokenUpdate(totalTokens);
      }
    } catch (error) {
      toast.error('Failed to get response: ' + error.message);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'I apologize, but I encountered an error. Please try again.'
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const suggestedQuestions = currentTelemetry ? [
    "Analyze my trail braking technique",
    "How's my corner exit speed and throttle application?",
    "What does my telemetry say about apex clipping?",
    "Suggest setup changes based on my driving data",
    "Am I using too much/too little brake pressure?"
  ] : [
    "Why am I losing time in the slow corners?",
    "How can I improve my tire management?",
    "What setup changes should I prioritize?",
    "Analyze my braking technique",
    "Suggest a setup for wet conditions"
  ];

  const handleSuggestionClick = (question) => {
    setInput(question);
  };

  const handleReadAloud = async (messageText, messageId) => {
    try {
      // If already playing this message, stop it
      if (playingMessageId === messageId && audioRef.current) {
        audioRef.current.pause();
        setPlayingMessageId(null);
        return;
      }

      // If playing another message, stop it first
      if (audioRef.current) {
        audioRef.current.pause();
      }

      setIsGeneratingAudio(messageId);

      const voiceId = localStorage.getItem('tts_voice_id') || 'pNInz6obpgDQGcFmaJgB'; // Default Adam voice
      let audioBlob;
      if (hasElevenLabsKey()) {
        audioBlob = await synthesizeWithElevenLabs(messageText, voiceId);
      } else {
        const response = await fetch('/api/functions/elevenlabs-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: messageText, voice_id: voiceId })
        });

        if (!response.ok) {
          throw new Error('Failed to generate audio');
        }

        audioBlob = await response.blob();
      }
      const audioUrl = URL.createObjectURL(audioBlob);

      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      // Apply selected speaker device (use system default if not set)
      const deviceId = localStorage.getItem('audio_output_device');
      // Only set sinkId if user explicitly selected a non-default device
      if (deviceId && deviceId !== 'default' && deviceId !== '' && audio.setSinkId) {
        try {
          await audio.setSinkId(deviceId);
          console.log('[CoachingChatbot] Using audio device:', deviceId);
        } catch (err) {
          console.warn('[CoachingChatbot] Custom device failed, using system default:', err.message);
        }
      }

      audio.onended = () => {
        setPlayingMessageId(null);
        URL.revokeObjectURL(audioUrl);
      };

      audio.onerror = () => {
        toast.error('Audio playback failed');
        setPlayingMessageId(null);
        URL.revokeObjectURL(audioUrl);
      };

      await audio.play();
      setPlayingMessageId(messageId);
      setIsGeneratingAudio(null);
    } catch (error) {
      toast.error('Failed to generate audio: ' + error.message);
      setIsGeneratingAudio(null);
      setPlayingMessageId(null);
    }
  };

  const contextBadges = [];
  if (currentSession) contextBadges.push('Session');
  if (currentTelemetry) contextBadges.push('Telemetry');
  if (sessions?.length > 0) contextBadges.push('History');

  return (
    <div className="space-y-4">
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <Brain className="w-5 h-5 text-purple-500" />
              AI Driving Coach
              {ACADEMY_RANKS[currentRank] && (
                <Badge variant="outline" className="ml-2 border-white/15 text-white/80 bg-white/10 flex items-center px-1.5 py-0.5">
                  <span className="mr-1 text-sm">{ACADEMY_RANKS[currentRank].symbol}</span>
                  <span className="text-[10px] uppercase tracking-wider font-bold">{ACADEMY_RANKS[currentRank].id}</span>
                </Badge>
              )}
            </CardTitle>
            <div className="flex items-center gap-2">
              {contextBadges.map(badge => (
                <Badge key={badge} className="bg-purple-500/20 text-purple-400 border-purple-500/30 text-xs">
                  {badge === 'Session' && <Database className="w-3 h-3 mr-1" />}
                  {badge === 'Telemetry' && <TrendingUp className="w-3 h-3 mr-1" />}
                  {badge === 'History' && <Zap className="w-3 h-3 mr-1" />}
                  {badge}
                </Badge>
              ))}
            </div>
          </div>
          <p className="text-white/60 text-sm mt-1">
            Ask questions about your driving, setup, or performance
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Chat Messages */}
          <ScrollArea
            ref={scrollRef}
            className="h-[500px] rounded-lg border border-white/10 bg-black/50 p-4"
          >
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <MessageSquare className="w-12 h-12 text-white/30 mb-3" />
                <p className="text-white/60 text-sm mb-4">Start a conversation with your AI coach</p>
                <div className="space-y-2 w-full max-w-md">
                  <p className="text-white/40 text-xs mb-2">Try asking:</p>
                  {suggestedQuestions.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => handleSuggestionClick(q)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-white/10 hover:bg-white/10 text-white/80 text-sm transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                        <Brain className="w-4 h-4 text-purple-400" />
                      </div>
                    )}
                    <div className="flex flex-col gap-2 max-w-[80%]">
                      <div
                        className={`rounded-lg px-4 py-3 ${msg.role === 'user'
                            ? 'bg-cyan-500/20 text-white border border-cyan-500/30'
                            : 'bg-white/10 text-white border border-white/15'
                          }`}
                      >
                        {msg.role === 'assistant' ? (
                          <div className="prose prose-sm prose-invert max-w-none">
                            <ReactMarkdown>{msg.content}</ReactMarkdown>
                          </div>
                        ) : (
                          <p className="text-sm">{msg.content}</p>
                        )}
                      </div>
                      {msg.role === 'assistant' && (
                        <Button
                          onClick={() => handleReadAloud(msg.content, idx)}
                          disabled={isGeneratingAudio === idx}
                          variant="ghost"
                          size="sm"
                          className="self-start text-white/60 hover:text-purple-400 hover:bg-purple-500/10"
                        >
                          {isGeneratingAudio === idx ? (
                            <>
                              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              Generating...
                            </>
                          ) : playingMessageId === idx ? (
                            <>
                              <VolumeX className="w-3 h-3 mr-1" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3 h-3 mr-1" />
                              Listen
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {isLoading && (
                  <div className="flex gap-3 justify-start">
                    <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                      <Brain className="w-4 h-4 text-purple-400" />
                    </div>
                    <div className="bg-white/10 rounded-lg px-4 py-3 border border-white/15">
                      <Loader2 className="w-4 h-4 text-purple-400 animate-spin" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>

          {/* Input Form */}
          <form onSubmit={handleSubmit} className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask your coach anything..."
              disabled={isLoading}
              className="flex-1 bg-white/10 border-white/15 text-white placeholder:text-white/60"
            />
            <Button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </Button>
          </form>

          {/* Context Info */}
          {!currentSession && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-xs text-amber-400">
              💡 Run a setup analysis first to give the coach more context about your driving
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
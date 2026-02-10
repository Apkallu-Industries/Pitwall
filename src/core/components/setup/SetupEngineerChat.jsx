import React, { useState, useRef, useEffect } from 'react';
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { ScrollArea } from "@core/components/ui/scroll-area";
import {
  Wrench,
  Send,
  Loader2,
  X,
  ChevronDown,
  Volume2,
  VolumeX,
  Settings2,
  Cog
} from 'lucide-react';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import { callLLM } from '@/utils/llmClient';
import { synthesizeWithElevenLabs, hasElevenLabsKey } from '@/lib/ttsClient';
import { AGENT_SYSTEM_PROMPT } from '@/assets/setup/setup-audit-agent-spec';
import { FLOWCHART_LOGIC_COMPLETE, SETUP_KNOWLEDGE } from '@/assets/setup/flowchart-knowledge-complete';
import { CORNER_BALANCE_LOGIC, ROAD_RACING_HANDLING_LADDERS, TIRE_TEMP_LOGIC, DIFF_LOGIC } from '@/assets/setup/flowchart-logic';

/**
 * SetupEngineerChat - Floating AI Setup Assistant
 * 
 * A slide-out chat panel that connects to LM Studio to help users
 * build and refine car setups for racing. Uses the Race Engineer
 * persona and setup knowledge base.
 */
export default function SetupEngineerChat({ session, frame, gameId: _gameId = 'iracing' }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState(null);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(null);
  const audioRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen && !isMinimized && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen, isMinimized]);

  // Build context from current session
  const buildSessionContext = () => {
    const ctx = [];
    
    if (session?.carName) {
      ctx.push(`Car: ${session.carName}`);
    }
    if (session?.trackName) {
      ctx.push(`Track: ${session.trackName}`);
    }
    if (session?.bestLap?.lapTime) {
      const mins = Math.floor(session.bestLap.lapTime / 60);
      const secs = (session.bestLap.lapTime % 60).toFixed(3);
      ctx.push(`Best Lap: ${mins}:${secs.padStart(6, '0')}`);
    }
    if (session?.laps?.length) {
      ctx.push(`Laps Completed: ${session.laps.length}`);
    }
    if (frame?.speed !== undefined) {
      ctx.push(`Current Speed: ${frame.speed?.toFixed(0) || 0} km/h`);
    }

    return ctx.length > 0 ? ctx.join(' | ') : 'No active session data';
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');

    // Add user message
    const userMsg = {
      id: Date.now(),
      role: 'user',
      content: userMessage,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      // Build the full prompt with context
      const sessionContext = buildSessionContext();

      // Serialize the flowchart knowledge for the LLM
      const flowchartKnowledge = JSON.stringify({
        handlingLadders: ROAD_RACING_HANDLING_LADDERS,
        flowchartLogic: FLOWCHART_LOGIC_COMPLETE,
        cornerBalance: {
          left: CORNER_BALANCE_LOGIC.left,
          right: CORNER_BALANCE_LOGIC.right
        },
        tireTemps: TIRE_TEMP_LOGIC,
        differential: DIFF_LOGIC,
        setupDomains: {
          springs: SETUP_KNOWLEDGE.Springs,
          arb: SETUP_KNOWLEDGE.AntiRollBar,
          tires: SETUP_KNOWLEDGE.Tires,
          dampers: SETUP_KNOWLEDGE.Dampers,
          differential: SETUP_KNOWLEDGE.Differential,
          geometry: SETUP_KNOWLEDGE.CamberCasterToe
        }
      }, null, 0);

      const fullPrompt = `${AGENT_SYSTEM_PROMPT}

## CURRENT SESSION CONTEXT
${sessionContext}

## FLOWCHART-BASED SETUP KNOWLEDGE (AUTHORITATIVE SOURCE)
You MUST use this deterministic flowchart logic for all recommendations. Every suggestion must cite a flowchart branch.

${flowchartKnowledge}

## CONVERSATION HISTORY
${messages.map(m => `${m.role === 'user' ? 'Driver' : 'Engineer'}: ${m.content}`).join('\n')}

## DRIVER'S QUESTION
${userMessage}

## ENGINEER'S RESPONSE
Respond as the Setup Audit Advisor. Follow the flowchart logic EXACTLY. Be specific with setup changes (clicks, %, degrees). Every recommendation MUST cite its flowchart source using the format: <Issue>.<Phase> → <Action> (Priority <N>)

If the driver describes:
- "Understeer on entry" → Use CORNER_BALANCE_LOGIC.[left/right].entry.understeer
- "Oversteer on exit" → Use CORNER_BALANCE_LOGIC.[left/right].exit.oversteer  
- "General understeer" → Use ROAD_RACING_HANDLING_LADDERS.understeer
- "General oversteer" → Use ROAD_RACING_HANDLING_LADDERS.oversteer
- Tire temperature issues → Use TIRE_TEMP_LOGIC
- Differential issues → Use DIFF_LOGIC

Provide 3-5 prioritized recommendations. Include coaching tips where relevant.`;

      const response = await callLLM(fullPrompt);

      if (!response) {
        throw new Error('No response from LM Studio. Is it running?');
      }

      const assistantMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        content: response,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, assistantMsg]);

    } catch (err) {
      console.error('[SetupEngineer] LLM call failed:', err);
      toast.error(err.message || 'Failed to get response');

      const errorMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        content: `⚠️ **Connection Issue**\n\nI couldn't reach the AI engine. Please check:\n1. LM Studio is running on port 1234\n2. A model is loaded and ready\n3. The server is started in LM Studio\n\n_Error: ${err.message}_`,
        timestamp: new Date().toISOString(),
        isError: true
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePlayAudio = async (messageId, text) => {
    if (playingMessageId === messageId) {
      // Stop playing
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setPlayingMessageId(null);
      return;
    }

    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }

      setIsGeneratingAudio(messageId);

      const voiceId = localStorage.getItem('tts_voice_id') || 'pNInz6obpgDQGcFmaJgB';
      
      if (!hasElevenLabsKey()) {
        toast.error('Configure ElevenLabs API key in Global Settings → Voice');
        return;
      }

      const audioBlob = await synthesizeWithElevenLabs(text, voiceId);
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      // Apply selected speaker device
      const deviceId = localStorage.getItem('audio_output_device');
      if (deviceId && deviceId !== 'default' && audio.setSinkId) {
        try {
          await audio.setSinkId(deviceId);
        } catch (err) {
          console.warn('[SetupEngineer] Audio device failed:', err);
        }
      }

      audio.onended = () => {
        setPlayingMessageId(null);
        URL.revokeObjectURL(audioUrl);
      };

      setPlayingMessageId(messageId);
      setIsGeneratingAudio(null);
      await audio.play();

    } catch (err) {
      console.error('[SetupEngineer] TTS failed:', err);
      toast.error('Voice synthesis failed');
      setIsGeneratingAudio(null);
    }
  };

  const quickPrompts = [
    { label: 'Entry understeer', prompt: 'I have understeer on corner entry - the front washes out when I turn in. Which setup changes will help?' },
    { label: 'Exit oversteer', prompt: 'I\'m getting oversteer on corner exit when applying throttle. The rear steps out. How do I fix this?' },
    { label: 'Braking instability', prompt: 'The car feels unstable under heavy braking, the rear wants to come around. What should I adjust?' },
    { label: 'Inner tyre hot', prompt: 'My front tyres have the inner edge running much hotter than the outer edge. What changes will even out the temperatures?' },
    { label: 'Diff tuning', prompt: 'I\'m getting wheelspin and understeer on power. How should I adjust the differential settings?' },
    { label: 'Mid-corner push', prompt: 'At the apex of corners the car pushes wide - mid-corner understeer. What setup changes address this?' },
  ];

  if (!isOpen) {
    // Floating Button
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-6 z-50 group"
        title="Setup Engineer"
      >
        <div className="relative">
          {/* Glow Effect */}
          <div className="absolute inset-0 bg-amber-500/30 rounded-full blur-xl group-hover:bg-amber-500/50 transition-all duration-300" />
          
          {/* Button */}
          <div className="relative flex items-center justify-center w-14 h-14 bg-gradient-to-br from-amber-500 to-orange-600 rounded-full shadow-lg shadow-amber-500/30 group-hover:shadow-amber-500/50 group-hover:scale-110 transition-all duration-300 border border-amber-400/30">
            <Wrench className="w-6 h-6 text-white drop-shadow-md" />
          </div>

          {/* Pulse Animation */}
          <div className="absolute inset-0 rounded-full border-2 border-amber-400/50 animate-ping opacity-75" />
        </div>

        {/* Label */}
        <div className="absolute right-16 top-1/2 -translate-y-1/2 whitespace-nowrap bg-zinc-900/95 px-3 py-1.5 rounded-lg border border-white/10 text-xs font-medium text-white opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none">
          Setup Engineer
        </div>
      </button>
    );
  }

  // Chat Panel
  return (
    <div
      className={`fixed bottom-0 right-0 z-50 transition-all duration-300 ease-out ${
        isMinimized ? 'h-14' : 'h-[600px]'
      } w-[420px] bg-zinc-950/98 border-l border-t border-white/10 shadow-2xl shadow-black/50 backdrop-blur-xl rounded-tl-2xl flex flex-col`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-gradient-to-r from-amber-500/10 to-orange-500/5">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl shadow-lg shadow-amber-500/20">
            <Wrench className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-black uppercase tracking-wider text-white">Setup Engineer</h3>
            <p className="text-[10px] text-white/50 font-medium">Mechanical Performance Advisor</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white/60 hover:text-white hover:bg-white/10"
            onClick={() => setIsMinimized(!isMinimized)}
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${isMinimized ? 'rotate-180' : ''}`} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-white/60 hover:text-red-400 hover:bg-red-500/10"
            onClick={() => setIsOpen(false)}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Session Context Badge */}
          <div className="px-4 py-2 border-b border-white/5 bg-white/[0.02]">
            <div className="flex items-center gap-2 text-[10px] text-white/50 font-mono">
              <Settings2 className="w-3 h-3 text-amber-400" />
              <span className="truncate">{buildSessionContext()}</span>
            </div>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 px-4 py-4" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-8">
                <div className="w-16 h-16 bg-amber-500/10 rounded-2xl flex items-center justify-center mb-4">
                  <Cog className="w-8 h-8 text-amber-400" />
                </div>
                <h4 className="text-sm font-bold text-white mb-2">Ready to Optimize</h4>
                <p className="text-xs text-white/50 max-w-[280px] mb-6">
                  Describe your handling issues or ask about specific setup changes. I&apos;ll provide engineering solutions.
                </p>

                {/* Quick Prompts */}
                <div className="grid grid-cols-2 gap-2 w-full">
                  {quickPrompts.map((qp, i) => (
                    <button
                      key={i}
                      onClick={() => setInput(qp.prompt)}
                      className="px-3 py-2 text-[10px] font-medium text-amber-300/80 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 rounded-lg transition-all text-left"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                        msg.role === 'user'
                          ? 'bg-amber-500/20 border border-amber-500/30 text-white'
                          : msg.isError
                          ? 'bg-red-500/10 border border-red-500/20 text-white'
                          : 'bg-white/5 border border-white/10 text-white'
                      }`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="flex items-center gap-2 mb-2">
                          <Wrench className="w-3 h-3 text-amber-400" />
                          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Engineer</span>
                          {!msg.isError && (
                            <button
                              onClick={() => handlePlayAudio(msg.id, msg.content)}
                              className="ml-auto text-white/40 hover:text-amber-400 transition-colors"
                              disabled={isGeneratingAudio === msg.id}
                            >
                              {isGeneratingAudio === msg.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : playingMessageId === msg.id ? (
                                <VolumeX className="w-3 h-3" />
                              ) : (
                                <Volume2 className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </div>
                      )}
                      <div className="text-xs leading-relaxed prose prose-invert prose-sm max-w-none">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                        <span className="text-xs text-white/60">Analyzing setup options...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-white/10 bg-white/[0.02]">
            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe your handling issue..."
                className="flex-1 bg-white/5 border-white/10 text-white placeholder:text-white/30 text-sm"
                disabled={isLoading}
              />
              <Button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="bg-amber-500 hover:bg-amber-400 text-zinc-900 font-bold px-4"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
            <p className="text-[10px] text-white/30 mt-2 text-center">
              Powered by LM Studio • Local AI • No data leaves your machine
            </p>
          </form>
        </>
      )}
    </div>
  );
}

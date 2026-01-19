import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Badge } from "@core/components/ui/badge";
import { MessageCircle, Send, Loader2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'framer-motion';
import { callLLM } from '@/utils/llmClient';

export default function AICoachChat({ currentSession, currentTelemetry, sessions }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `👋 Hi! I'm your AI Race Engineer. I can help you with:\n\n• Lap time analysis and sector comparisons\n• Setup recommendations for specific conditions\n• Tire management strategies\n• Telemetry-based driving improvements\n• Track-specific coaching\n\nWhat would you like to work on today?`
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const buildContext = () => {
    let context = `You are an expert AI race engineer and driving coach. Provide concise, actionable advice based on available data.\n\n`;

    const formatHandlingIssues = (issues) => {
      if (!issues || issues.length === 0) return '';
      return issues.map(issue => {
        if (typeof issue === 'string') return issue;
        const phases = issue?.phases?.length ? ` (${issue.phases.join('/')})` : '';
        return `${issue.id}${phases}`;
      }).join(', ');
    };

    // Current session context
    if (currentSession) {
      context += `## CURRENT SESSION:\n`;
      context += `**Track:** ${currentSession.track_name}\n`;
      context += `**Car:** ${currentSession.car_name}\n`;
      context += `**Game:** ${currentSession.game?.toUpperCase()}\n`;
      context += `**Best Lap:** ${currentSession.lap_time || 'N/A'}\n`;
      context += `**Weather:** ${currentSession.weather_condition}\n`;
      context += `**Track Temp:** ${currentSession.track_temp}°C\n`;
      
      const handlingIssues = formatHandlingIssues(currentSession.handling_issues);
      if (handlingIssues) {
        context += `**Handling Issues:** ${handlingIssues}\n`;
      }
      
      if (currentSession.ai_advice) {
        context += `\n**Previous Setup Analysis:**\n${currentSession.ai_advice.substring(0, 500)}...\n`;
      }
      
      if (currentSession.driver_coaching) {
        context += `\n**Previous Coaching:**\n${currentSession.driver_coaching.substring(0, 500)}...\n`;
      }
    }

    // Telemetry context
    if (currentTelemetry?.statistics) {
      const stats = currentTelemetry.statistics.channels;
      context += `\n## TELEMETRY DATA:\n`;
      context += `**Available Channels:** ${currentTelemetry.statistics.availableChannels.join(', ')}\n`;
      
      if (stats.speed) {
        context += `**Speed:** Avg ${stats.speed.avg?.toFixed(1)} km/h, Max ${stats.speed.max?.toFixed(1)} km/h\n`;
      }
      if (stats.rpm) {
        context += `**RPM:** Range ${stats.rpm.min?.toFixed(0)}-${stats.rpm.max?.toFixed(0)}\n`;
      }
      if (stats.throttle) {
        context += `**Throttle:** Avg ${stats.throttle.avg?.toFixed(1)}%\n`;
      }
      if (stats.brake) {
        context += `**Brake:** Avg ${stats.brake.avg?.toFixed(1)}%\n`;
      }
    }

    // Historical context
    if (sessions?.length > 0) {
      const recentSessions = sessions.slice(0, 5);
      const sameCombination = recentSessions.filter(s => 
        s.track_name === currentSession?.track_name && 
        s.car_name === currentSession?.car_name
      );
      
      if (sameCombination.length > 1) {
        const lapTimes = sameCombination.map(s => s.lap_time).filter(Boolean);
        context += `\n## HISTORICAL DATA (${currentSession?.track_name} + ${currentSession?.car_name}):\n`;
        context += `**Sessions:** ${sameCombination.length}\n`;
        context += `**Recent Lap Times:** ${lapTimes.slice(0, 3).join(', ')}\n`;
      }
    }

    context += `\n## INSTRUCTIONS:\n`;
    context += `- Answer questions concisely (2-4 sentences unless detailed analysis is needed)\n`;
    context += `- Reference specific data when available\n`;
    context += `- Provide actionable recommendations\n`;
    context += `- Use technical racing terminology\n`;
    context += `- If no data is available for a question, say so and provide general guidance\n`;
    
    return context;
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const context = buildContext();
      const conversationHistory = messages.slice(-6).map(m => 
        `${m.role === 'user' ? 'User' : 'Coach'}: ${m.content}`
      ).join('\n\n');

      const prompt = `${context}\n\n## CONVERSATION HISTORY:\n${conversationHistory}\n\n## USER QUESTION:\n${input}\n\n## YOUR RESPONSE (be concise and helpful):`;

      const response = await callLLM(prompt);
      
      setMessages(prev => [...prev, { role: 'assistant', content: response }]);
    } catch (error) {
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: '❌ Sorry, I encountered an error. Please try again.' 
      }]);
      console.error('Chat error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickQuestions = [
    "Why am I losing time in Turn 3?",
    "How can I improve tire management?",
    "Suggest a setup for wet conditions",
    "What's causing my understeer on exit?",
    "How do I reduce lap time by 1 second?"
  ];

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur h-[700px] flex flex-col">
      <CardHeader className="pb-4 flex-shrink-0">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-cyan-500" />
          AI Race Engineer Chat
          {currentSession && (
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30 text-xs ml-auto">
              {currentSession.car_name} @ {currentSession.track_name}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col min-h-0 space-y-4">
        {/* Messages Area */}
        <ScrollArea ref={scrollRef} className="flex-1 pr-4">
          <div className="space-y-4">
            <AnimatePresence>
              {messages.map((message, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] ${
                    message.role === 'user' 
                      ? 'bg-cyan-600 text-white rounded-2xl px-4 py-2.5' 
                      : 'bg-white/10 text-white rounded-2xl px-4 py-2.5 border border-white/15'
                  }`}>
                    {message.role === 'assistant' ? (
                      <div className="prose prose-invert prose-sm max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
                        <ReactMarkdown>{message.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="text-sm">{message.content}</p>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isLoading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex justify-start"
              >
                <div className="bg-white/10 rounded-2xl px-4 py-3 border border-white/15">
                  <div className="flex items-center gap-2 text-white/80">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Analyzing...</span>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </ScrollArea>

        {/* Quick Questions */}
        {messages.length <= 1 && (
          <div className="flex-shrink-0">
            <p className="text-white/60 text-xs mb-2">Quick questions:</p>
            <div className="flex flex-wrap gap-2">
              {quickQuestions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => setInput(q)}
                  className="text-xs px-3 py-1.5 bg-white/10 hover:bg-white/10 border border-white/15 rounded-full text-white/80 hover:text-white transition-all"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Area */}
        <div className="flex-shrink-0 flex items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask about setup, driving technique, lap times..."
            className="bg-white/10 border-white/15 text-white placeholder:text-white/60 flex-1"
            disabled={isLoading}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="bg-cyan-600 hover:bg-cyan-700 text-white px-4"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </Button>
        </div>

        {!currentSession && (
          <p className="text-white/40 text-xs text-center">
            💡 Analyze a session first for context-aware coaching
          </p>
        )}
      </CardContent>
    </Card>
  );
}
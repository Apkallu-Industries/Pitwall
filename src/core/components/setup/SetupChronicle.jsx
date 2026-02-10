import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { History, TrendingUp, Brain, Wrench, Sparkles, ChevronRight } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import { toast } from 'sonner';

export default function SetupChronicle({ sessionId, steamId }) {
  const [timeline, setTimeline] = useState([]);
  const [patterns, setPatterns] = useState(null);
  const [dnaInsights, setDnaInsights] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (sessionId) {
      loadTimeline();
      analyzePatterns();
    }
  }, [sessionId]);

  useEffect(() => {
    if (steamId) {
      loadDNAInsights();
    }
  }, [steamId]);

  const loadTimeline = async () => {
    setIsLoading(true);
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.setupTimeline.getSessionTimeline(sessionId);
        if (result.success) {
          setTimeline(result.data);
        }
      }
    } catch (error) {
      console.error('Failed to load timeline:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const analyzePatterns = async () => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.setupTimeline.analyzePatterns(sessionId);
        if (result.success) {
          setPatterns(result.data);
        }
      }
    } catch (error) {
      console.error('Failed to analyze patterns:', error);
    }
  };

  const loadDNAInsights = async () => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.setupTimeline.getDNAInsights(steamId);
        if (result.success && result.data.hasInsights) {
          setDnaInsights(result.data);
        }
      }
    } catch (error) {
      console.error('Failed to load DNA insights:', error);
    }
  };

  const getEventIcon = (eventType) => {
    switch (eventType) {
      case 'setup_loaded': return <History className="w-4 h-4" />;
      case 'setup_generated': return <Sparkles className="w-4 h-4" />;
      case 'manual_edit': return <Wrench className="w-4 h-4" />;
      case 'ai_tuned': return <Brain className="w-4 h-4" />;
      case 'dna_adjusted': return <TrendingUp className="w-4 h-4" />;
      default: return <History className="w-4 h-4" />;
    }
  };

  const getEventColor = (eventType) => {
    switch (eventType) {
      case 'setup_loaded': return 'bg-white/30/20 text-white/80 border-white/30/30';
      case 'setup_generated': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
      case 'manual_edit': return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
      case 'ai_tuned': return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
      case 'dna_adjusted': return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
      default: return 'bg-white/30/20 text-white/80 border-white/30/30';
    }
  };

  const formatEventType = (eventType) => {
    return eventType.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  return (
    <div className="space-y-4">
      {/* DNA Insights Card */}
      {dnaInsights && (
        <Card className="bg-gradient-to-br from-rose-500/10 to-purple-500/10 border-rose-500/20">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
              <Brain className="w-4 h-4 text-rose-400" />
              Inferred Driver DNA
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="bg-white/5/50 rounded-lg p-2 border border-white/10">
                <div className="text-white/60 mb-1">Braking</div>
                <div className="text-white font-semibold">
                  {(dnaInsights.inferredDNA.brakingStyle * 100).toFixed(0)}%
                </div>
              </div>
              <div className="bg-white/5/50 rounded-lg p-2 border border-white/10">
                <div className="text-white/60 mb-1">Rotation</div>
                <div className="text-white font-semibold">
                  {(dnaInsights.inferredDNA.rotationPreference * 100).toFixed(0)}%
                </div>
              </div>
              <div className="bg-white/5/50 rounded-lg p-2 border border-white/10">
                <div className="text-white/60 mb-1">Curbs</div>
                <div className="text-white font-semibold">
                  {(dnaInsights.inferredDNA.curbAggression * 100).toFixed(0)}%
                </div>
              </div>
            </div>
            <p className="text-xs text-white/80">
              Based on {dnaInsights.sampleSize} setup events
            </p>
          </CardContent>
        </Card>
      )}

      {/* Pattern Analysis Card */}
      {patterns && patterns.hasPatterns && (
        <Card className="bg-white/5/50 border-white/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              Convergent Parameters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(patterns.convergentParams).map(([param, value]) => (
                <div key={param} className="flex items-center justify-between text-xs">
                  <span className="text-white/80">{param}</span>
                  <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                    {value}
                  </Badge>
                </div>
              ))}
            </div>
            <p className="text-xs text-white/60 mt-3">
              These parameters have stabilized across your last 3+ adjustments
            </p>
          </CardContent>
        </Card>
      )}

      {/* Timeline Card */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
            <History className="w-4 h-4 text-game-color" />
            Setup Evolution Timeline
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-white/60">Loading timeline...</div>
          ) : timeline.length === 0 ? (
            <div className="text-center py-8 text-white/60">
              No setup events recorded yet
            </div>
          ) : (
            <div className="space-y-3">
              {timeline.map((event, idx) => (
                <div 
                  key={event.eventId || idx}
                  className="flex items-start gap-3 p-3 rounded-lg bg-white/10 border border-white/15/50 hover:border-game-color/30 transition-colors"
                >
                  <div className={`p-2 rounded-lg ${getEventColor(event.eventType)}`}>
                    {getEventIcon(event.eventType)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-white">
                        {formatEventType(event.eventType)}
                      </span>
                      <span className="text-xs text-white/60">
                        {new Date(event.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    {event.delta?.semantic && (
                      <p className="text-xs text-white/80 mb-2">
                        {event.delta.semantic}
                      </p>
                    )}
                    {event.context?.issue && (
                      <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">
                        {event.context.issue}
                      </Badge>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/40" />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

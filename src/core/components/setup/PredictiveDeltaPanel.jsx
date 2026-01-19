import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Sparkles, TrendingUp, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';
import { PredictiveSetupDeltaService } from '@/lib/predictive-setup-delta-service';
import { toast } from 'sonner';

export default function PredictiveDeltaPanel({ sessionId, steamId, context, currentSetup }) {
  const [recommendations, setRecommendations] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [timeline, setTimeline] = useState([]);
  const [patterns, setPatterns] = useState(null);

  useEffect(() => {
    if (sessionId && context) {
      loadDataAndGenerateDeltas();
    }
  }, [sessionId, context]);

  const loadDataAndGenerateDeltas = async () => {
    setIsLoading(true);
    try {
      // Load Chronicle data
      if (window.electronAPI) {
        const timelineResult = await window.electronAPI.setupTimeline.getSessionTimeline(sessionId);
        const patternsResult = await window.electronAPI.setupTimeline.analyzePatterns(sessionId);

        if (timelineResult.success) {
          setTimeline(timelineResult.data);
        }

        if (patternsResult.success) {
          setPatterns(patternsResult.data);
        }

        // Generate predictions
        if (timelineResult.success && patternsResult.success) {
          const deltas = await PredictiveSetupDeltaService.generatePreSessionDeltas(
            context,
            timelineResult.data,
            patternsResult.data,
            currentSetup
          );

          setRecommendations(deltas);

          if (deltas.hasRecommendations) {
            toast.success(`Oracle generated ${deltas.recommendations.deltas.length} pre-session recommendations`);
          }
        }
      }
    } catch (error) {
      console.error('Failed to generate deltas:', error);
      toast.error('Failed to generate predictions');
    } finally {
      setIsLoading(false);
    }
  };

  const getConfidenceBadge = (confidence) => {
    if (typeof confidence === 'string') {
      const colors = {
        high: 'bg-green-500/20 text-green-400 border-green-500/30',
        medium: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
        low: 'bg-white/30/20 text-white/80 border-white/30/30'
      };
      return colors[confidence] || colors.low;
    }

    if (confidence >= 0.8) return 'bg-green-500/20 text-green-400 border-green-500/30';
    if (confidence >= 0.6) return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    return 'bg-white/30/20 text-white/80 border-white/30/30';
  };

  const getSourceIcon = (source) => {
    switch (source) {
      case 'track_car_history': return '🏁';
      case 'session_type_pattern': return '⏱️';
      case 'convergent_pattern': return '🎯';
      case 'dna_braking_style':
      case 'dna_rotation_preference':
      case 'dna_curb_aggression':
        return '🧬';
      default: return '💡';
    }
  };

  if (isLoading) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-8">
          <div className="text-center text-white/60">
            <Sparkles className="w-8 h-8 mx-auto mb-2 animate-pulse text-purple-500" />
            Oracle analyzing your history...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!recommendations || !recommendations.hasRecommendations) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-500" />
            Predictive Setup Deltas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-white/60 text-sm">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            Insufficient historical data for predictions
            <p className="text-xs mt-2">Complete more sessions to enable Oracle predictions</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { recommendations: recs } = recommendations;

  return (
    <Card className="bg-gradient-to-br from-purple-500/10 to-cyan-500/10 border-purple-500/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />
            Oracle Pre-Session Recommendations
          </CardTitle>
          <Badge className={getConfidenceBadge(recs.confidence)}>
            {recs.confidence} confidence
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Estimated Impact */}
        {recs.estimatedImpact && (
          <div className="bg-white/5/50 rounded-lg p-3 border border-white/10">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-medium text-white">Estimated Impact</span>
            </div>
            <p className="text-sm text-cyan-400">{recs.estimatedImpact.estimatedGain}</p>
            <p className="text-xs text-white/60 mt-1">
              Based on {recs.estimatedImpact.highConfidenceCount} high-confidence recommendations
            </p>
          </div>
        )}

        {/* Reasoning */}
        {recs.reasoning.length > 0 && (
          <div className="space-y-1">
            {recs.reasoning.map((reason, idx) => (
              <p key={idx} className="text-xs text-white/80 flex items-center gap-2">
                <CheckCircle2 className="w-3 h-3 text-green-500" />
                {reason}
              </p>
            ))}
          </div>
        )}

        {/* Delta Recommendations */}
        <ScrollArea className="max-h-[400px]">
          <div className="space-y-2">
            {recs.deltas.map((delta, idx) => (
              <div
                key={idx}
                className="bg-white/5/50 rounded-lg p-3 border border-white/15/50 hover:border-purple-500/30 transition-colors"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{getSourceIcon(delta.source)}</span>
                    <span className="text-sm font-medium text-white">{delta.parameter}</span>
                  </div>
                  <Badge className={getConfidenceBadge(delta.confidence)}>
                    {(delta.confidence * 100).toFixed(0)}%
                  </Badge>
                </div>

                <div className="flex items-center gap-2 mb-2">
                  {delta.currentValue && (
                    <>
                      <span className="text-xs text-white/60">{delta.currentValue}</span>
                      <ArrowRight className="w-3 h-3 text-white/40" />
                    </>
                  )}
                  <span className="text-sm text-purple-400 font-semibold">
                    {delta.recommendedValue}
                  </span>
                </div>

                <p className="text-xs text-white/80">{delta.reason}</p>
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Refresh Button */}
        <Button
          onClick={loadDataAndGenerateDeltas}
          className="w-full bg-purple-600 hover:bg-purple-700"
          size="sm"
        >
          <Sparkles className="w-4 h-4 mr-2" />
          Regenerate Predictions
        </Button>
      </CardContent>
    </Card>
  );
}

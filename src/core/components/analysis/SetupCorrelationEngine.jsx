import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Progress } from "@core/components/ui/progress";
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/apiClient';
import { 
  TrendingUp, 
  TrendingDown,
  Brain, 
  AlertTriangle,
  CheckCircle,
  Info,
  Loader2,
  Target,
  ArrowRight
} from 'lucide-react';

export default function SetupCorrelationEngine() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const response = await apiClient.functions.invoke('analyze-setup-correlations');
      if (response.data.success) {
        setAnalysis(response.data);
      }
    } catch (error) {
      console.error('Correlation analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getConfidenceColor = (confidence) => {
    if (confidence >= 0.7) return 'text-green-400';
    if (confidence >= 0.5) return 'text-amber-400';
    return 'text-white/80';
  };

  const getPriorityColor = (priority) => {
    if (priority === 'high') return 'bg-red-500/20 text-red-400 border-red-500/30';
    if (priority === 'medium') return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
  };

  const getInsightIcon = (type) => {
    switch (type) {
      case 'category_focus': return Info;
      case 'recurring_parameter': return AlertTriangle;
      case 'high_confidence': return CheckCircle;
      default: return Info;
    }
  };

  return (
    <Card className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border-purple-500/30 backdrop-blur">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-400" />
            Setup Correlation Engine
            <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30 ml-2">
              AI Analysis
            </Badge>
          </CardTitle>
          <Button
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Brain className="w-4 h-4 mr-2" />
                Analyze Patterns
              </>
            )}
          </Button>
        </div>
        <p className="text-white/60 text-sm mt-2">
          Identifies setup parameters that correlate with recurring handling issues
        </p>
      </CardHeader>

      <CardContent className="space-y-6">
        {!analysis && !isAnalyzing && (
          <div className="text-center py-8">
            <Brain className="w-12 h-12 text-purple-400 mx-auto mb-3 opacity-50" />
            <p className="text-white/80 text-sm">
              Click "Analyze Patterns" to discover setup correlations
            </p>
            <p className="text-white/40 text-xs mt-1">
              Requires at least 3 sessions with setup data
            </p>
          </div>
        )}

        {analysis?.insufficient_data && (
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-amber-400 font-medium text-sm">Insufficient Data</p>
                <p className="text-white/80 text-xs mt-1">
                  {analysis.message}
                </p>
              </div>
            </div>
          </div>
        )}

        {analysis && !analysis.insufficient_data && (
          <>
            {/* Summary Stats */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white/5/50 rounded-lg p-3 border border-white/10">
                <p className="text-white/60 text-xs">Issues Analyzed</p>
                <p className="text-white text-2xl font-bold mt-1">
                  {analysis.total_issues_analyzed}
                </p>
              </div>
              <div className="bg-white/5/50 rounded-lg p-3 border border-white/10">
                <p className="text-white/60 text-xs">Sessions Scanned</p>
                <p className="text-white text-2xl font-bold mt-1">
                  {analysis.total_sessions_analyzed}
                </p>
              </div>
              <div className="bg-white/5/50 rounded-lg p-3 border border-white/10">
                <p className="text-white/60 text-xs">Correlations Found</p>
                <p className="text-purple-400 text-2xl font-bold mt-1">
                  {Object.keys(analysis.correlations).length}
                </p>
              </div>
            </div>

            {/* Insights */}
            {analysis.insights && analysis.insights.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-white font-medium text-sm flex items-center gap-2">
                  <Target className="w-4 h-4 text-cyan-400" />
                  Key Insights
                </h3>
                {analysis.insights.map((insight, i) => {
                  const Icon = getInsightIcon(insight.type);
                  return (
                    <div 
                      key={i} 
                      className="bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-3"
                    >
                      <div className="flex items-start gap-3">
                        <Icon className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                        <p className="text-white text-sm">{insight.message}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Issue-Specific Correlations */}
            {Object.entries(analysis.correlations).map(([issueId, data]) => (
              <div key={issueId} className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-medium text-sm">
                      {data.issue_label}
                    </h3>
                    <Badge className={`text-xs ${
                      data.phase === 'entry' ? 'bg-cyan-500/20 text-cyan-400' :
                      data.phase === 'mid' ? 'bg-amber-500/20 text-amber-400' :
                      'bg-green-500/20 text-green-400'
                    }`}>
                      {data.phase}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-white/60">{data.occurrence_count}x reported</span>
                    <span className="text-white/40">•</span>
                    <span className={getConfidenceColor(data.confidence)}>
                      {(data.confidence * 100).toFixed(0)}% confidence
                    </span>
                  </div>
                </div>

                {/* Recommendations */}
                {data.recommendations && data.recommendations.length > 0 && (
                  <div className="bg-white/5/50 rounded-lg p-4 space-y-3">
                    <p className="text-purple-400 font-medium text-xs flex items-center gap-2">
                      <Target className="w-3 h-3" />
                      Recommended Adjustments
                    </p>
                    {data.recommendations.map((rec, idx) => (
                      <div 
                        key={idx}
                        className="bg-white/10 rounded-lg p-3 border-l-4 border-purple-500"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {rec.action.startsWith('INCREASE') ? (
                              <TrendingUp className="w-4 h-4 text-green-400" />
                            ) : (
                              <TrendingDown className="w-4 h-4 text-red-400" />
                            )}
                            <span className="text-white font-medium text-sm">
                              {rec.action}
                            </span>
                          </div>
                          <Badge className={getPriorityColor(rec.priority)}>
                            {rec.priority}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-4 text-xs text-white/80 mb-2">
                          <span>Current avg: {rec.current_avg}</span>
                          {rec.suggested_value !== null && (
                            <>
                              <ArrowRight className="w-3 h-3" />
                              <span className="text-purple-400">
                                Target: {rec.suggested_value}
                              </span>
                            </>
                          )}
                        </div>

                        <p className="text-white/60 text-xs italic">{rec.reasoning}</p>
                        
                        <div className="mt-2 flex items-center gap-2">
                          <Progress 
                            value={rec.confidence * 100} 
                            className="h-1 flex-1"
                          />
                          <span className={`text-xs ${getConfidenceColor(rec.confidence)}`}>
                            {(rec.confidence * 100).toFixed(0)}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Top Correlations */}
                {data.correlations && data.correlations.length > 0 && (
                  <details className="bg-white/5/30 rounded-lg">
                    <summary className="p-3 cursor-pointer text-white/80 text-xs hover:text-white">
                      View detailed correlations ({data.correlations.length})
                    </summary>
                    <div className="p-3 pt-0 space-y-2">
                      {data.correlations.map((corr, idx) => (
                        <div key={idx} className="text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-white">{corr.parameter}</span>
                            <span className={`font-mono ${
                              corr.percent_difference > 0 ? 'text-red-400' : 'text-green-400'
                            }`}>
                              {corr.percent_difference > 0 ? '+' : ''}{corr.percent_difference}%
                            </span>
                          </div>
                          <div className="text-white/40 mt-0.5">
                            Issue avg: {corr.issue_avg} {corr.unit}
                            {corr.no_issue_avg !== null && (
                              <> • No issue avg: {corr.no_issue_avg} {corr.unit}</>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            ))}
          </>
        )}
      </CardContent>
    </Card>
  );
}
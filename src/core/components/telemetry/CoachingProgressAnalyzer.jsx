import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Progress } from "@core/components/ui/progress";
import { CheckCircle2, XCircle, TrendingUp, Activity, Loader2, Target } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';

export default function CoachingProgressAnalyzer({ currentTelemetry, coachingAdvice, sessionId }) {
  const [analyzing, setAnalyzing] = useState(false);
  const [progressReport, setProgressReport] = useState(null);

  const analyzeTelemetryProgress = async () => {
    setAnalyzing(true);

    try {
      // Get previous telemetry sessions for comparison
      const previousSessions = await apiClient.entities.TelemetrySession.filter(
        { setup_session_id: sessionId },
        '-created_date',
        5
      );

      const previousTelemetry = previousSessions.find(t => t.id !== currentTelemetry.id);

      const currentStats = currentTelemetry.statistics?.channels || {};
      const previousStats = previousTelemetry?.statistics?.channels || {};

      // Build detailed analysis prompt
      const prompt = `You are an expert racing coach analyzing driver progress. Compare telemetry data to verify if coaching advice was successfully implemented.

## COACHING ADVICE PROVIDED:
${coachingAdvice}

## CURRENT TELEMETRY DATA:
**Session:** ${currentTelemetry.file_name}
**Date:** ${new Date(currentTelemetry.created_date).toLocaleDateString()}

### Key Metrics:
${Object.entries(currentStats).slice(0, 12).map(([channel, data]) => 
  `- **${channel.toUpperCase()}:** Min: ${data.min?.toFixed(2)}, Avg: ${data.avg?.toFixed(2)}, Max: ${data.max?.toFixed(2)}, StdDev: ${data.stdDev?.toFixed(2)}`
).join('\n')}

${previousTelemetry ? `
## PREVIOUS TELEMETRY DATA (BASELINE):
**Session:** ${previousTelemetry.file_name}
**Date:** ${new Date(previousTelemetry.created_date).toLocaleDateString()}

### Previous Metrics:
${Object.entries(previousStats).slice(0, 12).map(([channel, data]) => 
  `- **${channel.toUpperCase()}:** Min: ${data.min?.toFixed(2)}, Avg: ${data.avg?.toFixed(2)}, Max: ${data.max?.toFixed(2)}, StdDev: ${data.stdDev?.toFixed(2)}`
).join('\n')}
` : '**No previous telemetry available for comparison**'}

## YOUR ANALYSIS TASK:

### 1. Match Coaching to Data
For EACH specific coaching point provided (e.g., "smoother throttle", "earlier braking", "reduce steering corrections"):
- Identify the relevant telemetry channel(s)
- Compare before/after metrics
- Calculate percentage improvement/decline

### 2. Objective Metrics Analysis

**Smoothness Metrics:**
- Throttle StdDev: Lower = smoother application ✓
- Brake StdDev: Lower = smoother braking ✓
- Steering StdDev: Lower = fewer corrections ✓

**Speed & Performance:**
- Max Speed: Higher = better momentum ✓
- Avg Speed: Higher = carrying more speed ✓
- Speed consistency (StdDev): Lower = more consistent ✓

**Braking Performance:**
- Peak Brake: Consistent high values = confidence ✓
- Brake StdDev: Analyze if coaching was about trail-braking (should increase slightly) or stability (should decrease)

**Throttle Application:**
- Throttle Avg: Higher = more time on gas ✓
- Throttle Max: Should be 100% frequently
- Throttle StdDev: Lower = smoother (unless coaching was about aggression)

### 3. Progress Score
For each coaching point:
- ✅ **IMPLEMENTED** (70-100%): Clear data-driven improvement
- ⚠️ **PARTIAL** (40-69%): Some improvement, needs more work
- ❌ **NOT IMPLEMENTED** (0-39%): No improvement or regression

### 4. Response Format

Provide your analysis in this structure:

**🎯 Overall Progress Score:** X/100

**📊 Coaching Implementation Analysis:**

1. **[Coaching Point 1]**
   - Status: ✅ IMPLEMENTED / ⚠️ PARTIAL / ❌ NOT IMPLEMENTED
   - Data Evidence: [specific metrics]
   - Change: +X% improvement / -X% regression
   - Details: [explanation]

2. **[Coaching Point 2]**
   - Status: ...
   - Data Evidence: ...
   - Change: ...
   - Details: ...

**📈 Key Improvements:**
- List measurable improvements with percentages
- Highlight best progress areas

**⚠️ Areas Needing Work:**
- List coaching points not yet implemented
- Provide specific next steps

**💡 Next Session Focus:**
- Top 3 priorities based on data
- Specific measurable goals (e.g., "Reduce throttle StdDev from X to Y")

Be DATA-DRIVEN, SPECIFIC, and ENCOURAGING but HONEST. Use exact numbers and percentages.`;

      const analysis = await apiClient.integrations.Core.InvokeLLM({
        prompt,
        add_context_from_internet: false,
      });

      setProgressReport(analysis);
      toast.success('Progress analysis complete!');
    } catch (error) {
      toast.error('Failed to analyze progress');
      console.error(error);
    } finally {
      setAnalyzing(false);
    }
  };

  if (!coachingAdvice) {
    return (
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardContent className="py-8 text-center">
          <Activity className="w-12 h-12 text-white/30 mx-auto mb-3" />
          <p className="text-white/60 text-sm">No coaching advice available for analysis</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-cyan-500/5 to-purple-500/5 border-cyan-500/20 backdrop-blur">
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Target className="w-5 h-5 text-cyan-500" />
          Coaching Progress Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!progressReport ? (
          <div className="space-y-4">
            <p className="text-white/80 text-sm">
              Analyze your telemetry data to verify if you've successfully implemented the coaching advice. 
              The AI will compare your inputs against previous sessions and provide objective feedback.
            </p>
            
            <div className="grid grid-cols-3 gap-3 p-3 bg-white/5/50 rounded-lg border border-white/10">
              <div className="text-center">
                <Activity className="w-6 h-6 text-cyan-400 mx-auto mb-1" />
                <p className="text-xs text-white/60">Throttle</p>
              </div>
              <div className="text-center">
                <Activity className="w-6 h-6 text-rose-400 mx-auto mb-1" />
                <p className="text-xs text-white/60">Braking</p>
              </div>
              <div className="text-center">
                <Activity className="w-6 h-6 text-amber-400 mx-auto mb-1" />
                <p className="text-xs text-white/60">Steering</p>
              </div>
            </div>

            <Button
              onClick={analyzeTelemetryProgress}
              disabled={analyzing}
              className="w-full bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing Progress...
                </>
              ) : (
                <>
                  <Target className="w-4 h-4 mr-2" />
                  Analyze My Progress
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="prose prose-sm prose-invert max-w-none">
              <ReactMarkdown
                components={{
                  h3: ({ children }) => <h3 className="text-white text-base font-semibold mt-4 mb-2 flex items-center gap-2">{children}</h3>,
                  p: ({ children }) => <p className="text-white text-sm leading-relaxed my-2">{children}</p>,
                  ul: ({ children }) => <ul className="space-y-1 my-2">{children}</ul>,
                  li: ({ children }) => <li className="text-white text-sm">{children}</li>,
                  strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
                }}
              >
                {progressReport}
              </ReactMarkdown>
            </div>

            <Button
              onClick={analyzeTelemetryProgress}
              variant="outline"
              className="w-full border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
              disabled={analyzing}
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Re-analyzing...
                </>
              ) : (
                <>
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Re-analyze Progress
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Loader2, Zap, TrendingUp, AlertTriangle, Target, Wrench } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import ReactMarkdown from 'react-markdown';
import { toast } from 'sonner';

export default function AITelemetryInsights({ telemetryData, statistics, trackName, carName, game }) {
  const [analyzing, setAnalyzing] = useState(false);
  const [insights, setInsights] = useState(null);

  const analyzeWithAI = async () => {
    setAnalyzing(true);
    try {
      const stats = statistics?.channels || {};
      const availableChannels = statistics?.availableChannels || [];
      
      const prompt = `You are an expert race engineer analyzing telemetry data. Provide detailed, actionable insights to improve lap times and car setup.

## TELEMETRY DATA:
**Track:** ${trackName || 'Unknown'}
**Car:** ${carName || 'Unknown'}
**Game:** ${game?.toUpperCase() || 'Unknown'}
**Session Duration:** ${statistics?.duration?.toFixed(1)}s
**Total Samples:** ${statistics?.sampleCount}

**Available Channels:** ${availableChannels.join(', ')}

### Key Telemetry Statistics:
${Object.entries(stats).slice(0, 15).map(([channel, data]) => 
  `**${channel.toUpperCase()}:**
  - Min: ${data.min?.toFixed(2)}, Avg: ${data.avg?.toFixed(2)}, Max: ${data.max?.toFixed(2)}
  - Std Dev: ${data.stdDev?.toFixed(2)}`
).join('\n\n')}

${statistics?.sectorTimes ? `
### Sector Times:
${statistics.sectorTimes.map((time, i) => `Sector ${i + 1}: ${time.toFixed(3)}s`).join('\n')}
` : ''}

${statistics?.bestLapTime ? `**Best Lap Time:** ${statistics.bestLapTime.toFixed(3)}s` : ''}

---

## YOUR ANALYSIS MUST INCLUDE:

### 1. 🏁 LAP TIME ANALYSIS
- Identify time loss areas (compare to theoretical optimal)
- Sector-by-sector breakdown and improvement potential
- Consistency analysis (lap time variation)
- Compare current pace to typical pace for this track/car combo

### 2. 🚗 DRIVING TECHNIQUE INSIGHTS
Analyze:
- **Braking:** Late/early braking, trail-braking effectiveness, brake pressure consistency
- **Throttle:** Application smoothness, full throttle % of lap, traction management
- **Steering:** Input smoothness, corrections, corner entry/exit precision
- **Corner Speed:** Min speeds in key corners, apex speeds vs optimal
- **Gear Selection:** Optimal shift points, time spent in each gear

Provide specific data-backed recommendations (e.g., "Brake pressure drops from 90% to 40% too quickly - work on trail braking")

### 3. 🔧 SETUP RECOMMENDATIONS
Based on telemetry patterns, suggest:
- **Suspension:** Spring rates, dampers, anti-roll bars
- **Aero:** Wing angles, ride height adjustments
- **Differential:** Power/coast settings for better traction
- **Tire Pressures:** Based on observed behavior
- **Brake Balance:** Front/rear distribution adjustments

Reference SPECIFIC telemetry data (e.g., "High steering corrections at 120+ km/h suggest high-speed instability - reduce rear wing 1 click")

### 4. 📊 CONSISTENCY & RACECRAFT
- Lap-to-lap consistency score
- Areas with high variation (inconsistent braking/throttle)
- Tire degradation signs (if visible in data)
- Fuel consumption rate (if applicable)

### 5. 🎯 TOP 3 PRIORITIES
List the 3 most impactful changes:
1. Setup change with biggest lap time gain
2. Driving technique with biggest improvement potential  
3. Consistency improvement area

For each, provide:
- Expected lap time improvement
- Difficulty level (easy/medium/hard)
- How to implement/practice

---

**IMPORTANT:** 
- Reference SPECIFIC numbers from telemetry
- Be precise (e.g., "Reduce front ARB by 1-2 clicks" not "adjust suspension")
- Prioritize by impact
- Consider the game/sim's physics model
- Format for readability with headers, bullet points, and bold text`;

      const response = await apiClient.integrations.Core.InvokeLLM({
        prompt,
        add_context_from_internet: false
      });

      setInsights(response);
      toast.success('AI analysis complete!');
    } catch (error) {
      toast.error('Failed to analyze telemetry');
      console.error(error);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-cyan-500" />
            AI Telemetry Insights
          </CardTitle>
          <Button
            onClick={analyzeWithAI}
            disabled={analyzing}
            size="sm"
            className="bg-cyan-600 hover:bg-cyan-700"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                Analyze with AI
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {!insights && !analyzing && (
          <div className="text-center py-8">
            <TrendingUp className="w-12 h-12 text-white/30 mx-auto mb-3" />
            <p className="text-white/80 text-sm">
              Get AI-powered insights on lap times, driving technique, and setup recommendations
            </p>
          </div>
        )}

        {analyzing && (
          <div className="py-8 text-center">
            <Loader2 className="w-8 h-8 text-cyan-500 animate-spin mx-auto mb-3" />
            <p className="text-white/80 text-sm">Analyzing telemetry patterns and performance data...</p>
          </div>
        )}

        {insights && (
          <div className="prose prose-sm prose-invert max-w-none">
            <ReactMarkdown
              components={{
                h1: ({ children }) => <h1 className="text-xl font-bold text-cyan-400 mt-6 mb-3 flex items-center gap-2">{children}</h1>,
                h2: ({ children }) => <h2 className="text-lg font-semibold text-white mt-5 mb-2 flex items-center gap-2">{children}</h2>,
                h3: ({ children }) => <h3 className="text-base font-medium text-white mt-4 mb-2">{children}</h3>,
                p: ({ children }) => <p className="text-white/80 leading-relaxed my-2">{children}</p>,
                ul: ({ children }) => <ul className="list-disc list-inside space-y-1 my-2 text-white/80">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 my-2 text-white/80">{children}</ol>,
                li: ({ children }) => <li className="text-white/80">{children}</li>,
                strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
                code: ({ inline, children }) => 
                  inline ? (
                    <code className="px-1 py-0.5 bg-white/10 text-cyan-400 rounded text-xs">{children}</code>
                  ) : (
                    <code className="block p-2 bg-white/10 text-cyan-400 rounded text-xs my-2">{children}</code>
                  ),
                blockquote: ({ children }) => (
                  <blockquote className="border-l-4 border-cyan-500 pl-4 my-3 text-white/80 italic">
                    {children}
                  </blockquote>
                ),
              }}
            >
              {insights}
            </ReactMarkdown>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
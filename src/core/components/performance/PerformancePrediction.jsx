import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { SearchableSelect } from "@core/components/ui/searchable-select";
import { Badge } from "@core/components/ui/badge";
import { Loader2, TrendingUp, Target, Zap, Brain, BarChart3, Clock, Share2, MonitorPlay, History } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { callLLM } from '@/utils/llmClient';
import { logPrediction, calculateConfidenceBreakdown, checkRateLimit, getPredictionHistory } from '@/lib/PredictionVault';
import { dispatchPrediction, dispatchMilestone, isDiscordConfigured } from '@/lib/DiscordEventService';
import { recordPredictionResult, getCurrentArchetype } from '@/lib/PredictionMilestoneTracker';
import { relayToCollective } from '@/lib/GlobalSyncService';
import { recordEvolutionShift } from '@/lib/ArchetypeEvolutionService';
import { useAdapterController } from '@/context/AdapterControllerContext.jsx';

export default function PerformancePrediction() {
  const [selectedGame, setSelectedGame] = useState('');
  const [selectedTrack, setSelectedTrack] = useState('');
  const [selectedCar, setSelectedCar] = useState('');
  const [targetConditions, setTargetConditions] = useState({
    weather: 'dry',
    track_temp: 30,
    air_temp: 25,
    setup_variant: 'balanced'
  });
  const [isPredicting, setIsPredicting] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [vaultPrediction, setVaultPrediction] = useState(null);
  const [showHistory, setShowHistory] = useState(false);
  const [predictionHistory, setPredictionHistory] = useState([]);
  const [actualTimeInput, setActualTimeInput] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  
  const { activeAdapter } = useAdapterController();

  // Auto-sync from background simulation
  React.useEffect(() => {
    if (activeAdapter?.currentSession) {
      const { game, trackName, carModel } = activeAdapter.currentSession;
      
      if (!selectedGame) setSelectedGame(game?.toLowerCase());
      if (!selectedTrack || selectedTrack === 'None') setSelectedTrack(trackName);
      if (!selectedCar || selectedCar === 'None') setSelectedCar(carModel);
    }
  }, [activeAdapter?.currentSession]);

  const { data: sessions = [] } = useQuery({
    queryKey: ['setupSessions'],
    queryFn: () => apiClient.entities.SetupSession.list('-created_date', 200),
  });

  const { data: leaderboard = [] } = useQuery({
    queryKey: ['leaderboardData'],
    queryFn: () => apiClient.entities.Leaderboard.list('-created_date', 500),
  });

  // Get unique combinations from historical data
  const uniqueTracks = [...new Set(sessions.map(s => s.track_name).filter(Boolean))];
  const uniqueCars = [...new Set(sessions.map(s => s.car_name).filter(Boolean))];
  const uniqueGames = [...new Set(sessions.map(s => s.game).filter(Boolean))];

  const parseTimeToSeconds = (timeStr) => {
    if (!timeStr) return null;
    const parts = timeStr.split(':');
    if (parts.length === 2) {
      const [mins, secs] = parts;
      return parseFloat(mins) * 60 + parseFloat(secs);
    }
    return parseFloat(timeStr);
  };

  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(3);
    return `${mins}:${secs.padStart(6, '0')}`;
  };

  const formatHandlingIssues = (issues) => {
    if (!issues || issues.length === 0) return 'None';
    const entries = issues.map(issue => {
      if (typeof issue === 'string') return issue;
      const phases = issue?.phases?.length ? ` (${issue.phases.join('/')})` : '';
      return `${issue.id}${phases}`;
    });
    return entries.join(', ');
  };

  const generatePrediction = async () => {
    if (!selectedTrack || !selectedCar || !selectedGame) {
      toast.error('Please select game, track, and car');
      return;
    }

    // Rate limiting check
    const inputs = { game: selectedGame, track: selectedTrack, car: selectedCar, ...targetConditions };
    const rateCheck = await checkRateLimit(inputs);
    if (!rateCheck.allowed) {
      toast.error(`Please wait ${Math.ceil(rateCheck.waitMs / 1000)}s before generating another prediction`);
      return;
    }

    setIsPredicting(true);

    try {
      // Filter relevant historical data
      const relevantSessions = sessions.filter(s => 
        s.track_name === selectedTrack && 
        s.car_name === selectedCar &&
        s.game === selectedGame
      );

      const relevantLeaderboard = leaderboard.filter(l =>
        l.track_name === selectedTrack &&
        l.car_name === selectedCar &&
        l.game === selectedGame
      );

      // Calculate statistics
      const lapTimes = relevantSessions
        .map(s => parseTimeToSeconds(s.lap_time))
        .filter(t => t !== null);

      const bestLap = lapTimes.length > 0 ? Math.min(...lapTimes) : null;
      const avgLap = lapTimes.length > 0 ? lapTimes.reduce((a, b) => a + b, 0) / lapTimes.length : null;
      const consistency = lapTimes.length > 1 ? 
        Math.sqrt(lapTimes.reduce((sum, t) => sum + Math.pow(t - avgLap, 2), 0) / lapTimes.length) : null;

      // World best from leaderboard
      const worldBest = relevantLeaderboard.length > 0 ? 
        Math.min(...relevantLeaderboard.map(l => l.lap_time_ms / 1000)) : null;

      const historicalData = relevantSessions.map(s => ({
        date: new Date(s.created_date).toLocaleDateString(),
        lap_time: s.lap_time,
        weather: s.weather_condition,
        track_temp: s.track_temp,
        air_temp: s.air_temp,
        handling_issues_count: s.handling_issues?.length || 0,
        handling_issues_list: formatHandlingIssues(s.handling_issues),
        setup_configs: s.setup_configurations?.length || 0,
      }));

      const prompt = `You are an expert AI performance analyst for sim racing. Analyze the following data and provide detailed predictions and insights.

## HISTORICAL DATA:
**Track:** ${selectedTrack}
**Car:** ${selectedCar}
**Game:** ${selectedGame.toUpperCase()}
**Total Sessions:** ${relevantSessions.length}

### Performance Statistics:
- **Personal Best:** ${bestLap ? formatTime(bestLap) : 'No data'}
- **Average Lap Time:** ${avgLap ? formatTime(avgLap) : 'No data'}
- **Consistency (Std Dev):** ${consistency ? consistency.toFixed(3) + 's' : 'No data'}
- **World Best Time:** ${worldBest ? formatTime(worldBest) : 'No data'}
- **Gap to World Best:** ${bestLap && worldBest ? (bestLap - worldBest).toFixed(3) + 's' : 'No data'}

### Session History:
${historicalData.slice(0, 10).map((s, i) => `
${i + 1}. Date: ${s.date}
   - Lap Time: ${s.lap_time}
   - Weather: ${s.weather}
   - Track Temp: ${s.track_temp}°C
  - Handling Issues: ${s.handling_issues_count} (${s.handling_issues_list})
   - Setup Configs Tested: ${s.setup_configs}
`).join('\n')}

### Target Conditions:
- Weather: ${targetConditions.weather}
- Track Temperature: ${targetConditions.track_temp}°C
- Air Temperature: ${targetConditions.air_temp}°C
- Setup Variant: ${targetConditions.setup_variant}

## YOUR TASK:

Provide a comprehensive performance prediction analysis with the following sections:

### 1. 📊 Predicted Lap Time
Based on the historical data, current conditions, and setup variant, predict:
- **Most Likely Lap Time:** (realistic prediction)
- **Optimistic Scenario:** (if everything clicks)
- **Conservative Scenario:** (safe estimate)
- **Confidence Level:** (high/medium/low) with reasoning

### 2. 🎯 Performance Potential Analysis
- **Current Performance Level:** Where does the driver stand?
- **Theoretical Maximum:** Based on world best times and car potential
- **Realistic Improvement Ceiling:** What lap time is achievable with practice?
- **Key Limiting Factors:** What's holding them back most?

### 3. 🔧 Setup Impact Prediction
Analyze how setup changes could affect lap time:
- **Aerodynamic Adjustments:** Potential gain/loss (e.g., "-0.2s from lower wing")
- **Suspension Changes:** Expected impact on consistency and lap time
- **Differential Tuning:** Corner exit improvements
- **Tire Strategy:** Pressure/camber optimization gains

### 4. 🏁 Driving Technique Improvements
Identify the biggest time gains from technique:
- **Braking Points:** Potential time savings
- **Corner Entry:** Optimization opportunities
- **Mid-Corner Speed:** Where time is lost
- **Throttle Application:** Traction improvements
- **Consistency Focus:** Reducing deviation

### 5. 📈 Progressive Improvement Plan
Provide a realistic 4-week improvement timeline:
- **Week 1 Goal:** Initial target lap time
- **Week 2 Goal:** With basic improvements
- **Week 3 Goal:** With refined technique
- **Week 4 Goal:** Approaching personal limit

### 6. 🎓 Data-Driven Recommendations
- **Top 3 Priorities:** What to focus on first
- **Session Strategy:** How to structure practice
- **Telemetry Focus Points:** What data to watch
- **Success Metrics:** How to measure progress

### 7. 🌡️ Conditions Impact Analysis
Explain how the target conditions differ from historical sessions:
- Temperature impact on tire grip and lap times
- Weather effects on setup requirements
- Track evolution considerations

Be specific with time predictions (e.g., "1:45.234") and improvement estimates (e.g., "-0.3s from better trail braking"). Use historical trends to justify predictions.`;

      const response = await callLLM(prompt);

      // Extract predicted times if possible
      const predictedTimes = {
        mostLikely: null,
        optimistic: null,
        conservative: null
      };

      const timeRegex = /\*\*Most Likely[^:]*:\*\*\s*([0-9]+:[0-9]+\.[0-9]+)/i;
      const optimisticRegex = /\*\*Optimistic[^:]*:\*\*\s*([0-9]+:[0-9]+\.[0-9]+)/i;
      const conservativeRegex = /\*\*Conservative[^:]*:\*\*\s*([0-9]+:[0-9]+\.[0-9]+)/i;

      const mostLikelyMatch = response.match(timeRegex);
      const optimisticMatch = response.match(optimisticRegex);
      const conservativeMatch = response.match(conservativeRegex);

      if (mostLikelyMatch) predictedTimes.mostLikely = mostLikelyMatch[1];
      if (optimisticMatch) predictedTimes.optimistic = optimisticMatch[1];
      if (conservativeMatch) predictedTimes.conservative = conservativeMatch[1];

      // Calculate confidence breakdown for Cathedral-grade provenance
      const confidenceBreakdown = calculateConfidenceBreakdown(relevantSessions, targetConditions);

      // Log prediction to Vault with full provenance
      const vaultEntry = await logPrediction({
        driverId: localStorage.getItem('ddre_steam_id') || 'anonymous',
        inputs: {
          game: selectedGame,
          track: selectedTrack,
          car: selectedCar,
          weather: targetConditions.weather,
          track_temp: targetConditions.track_temp,
          air_temp: targetConditions.air_temp,
          setup_variant: targetConditions.setup_variant
        },
        predictions: {
          conservative: predictedTimes.conservative,
          most_likely: predictedTimes.mostLikely,
          optimistic: predictedTimes.optimistic
        },
        confidenceBreakdown,
        historicalDataHash: btoa(JSON.stringify(historicalData.slice(0, 5))).slice(0, 32)
      });

      setVaultPrediction(vaultEntry);

      setPrediction({
        analysis: response,
        predictedTimes,
        statistics: {
          bestLap: bestLap ? formatTime(bestLap) : null,
          avgLap: avgLap ? formatTime(avgLap) : null,
          consistency,
          worldBest: worldBest ? formatTime(worldBest) : null,
          gapToWorld: bestLap && worldBest ? (bestLap - worldBest) : null,
          totalSessions: relevantSessions.length
        },
        chartData: historicalData.slice(0, 10).reverse().map(s => ({
          date: s.date,
          lapTime: parseTimeToSeconds(s.lap_time) || 0,
          issues: s.handling_issues_count
        })),
        qualityScore: vaultEntry.quality_score,
        confidenceNarrative: vaultEntry.confidence_narrative,
        predictionId: vaultEntry.prediction_id
      });

      toast.success(`Prediction generated! Quality: ${vaultEntry.quality_score}%`);
    } catch (error) {
      toast.error('Failed to generate prediction: ' + error.message);
      console.error(error);
    } finally {
      setIsPredicting(false);
    }
  };

  const handleVerify = async () => {
    if (!actualTimeInput) {
      toast.error('Please enter your actual lap time');
      return;
    }

    const actualSecs = parseTimeToSeconds(actualTimeInput);
    const mostLikelySecs = parseTimeToSeconds(prediction.predictedTimes.mostLikely);
    const optimisticSecs = parseTimeToSeconds(prediction.predictedTimes.optimistic);
    
    if (!actualSecs || !mostLikelySecs) {
      toast.error('Invalid lap time formats');
      return;
    }

    setIsVerifying(true);
    const delta = mostLikelySecs - actualSecs; // Positive means faster than predicted

    try {
      const newlyUnlocked = recordPredictionResult({
        predictionId: prediction.predictionId,
        actualLapTime: actualTimeInput,
        predictedLapTime: prediction.predictedTimes.mostLikely,
        optimisticLapTime: prediction.predictedTimes.optimistic,
        track: selectedTrack,
        weather: targetConditions.weather,
        delta,
        qualityScore: prediction.qualityScore
      });

      if (newlyUnlocked.length > 0) {
        newlyUnlocked.forEach(async (milestone) => {
          const driverName = localStorage.getItem('ddre_steam_name') || 'Driver';
          if (milestone.isArchetype) {
             toast.success(`Identity revealed: ${milestone.emoji} ${milestone.name}!`, {
               description: milestone.description,
               duration: 6000
             });
          } else {
            toast.success(`Milestone Unlocked: ${milestone.emoji} ${milestone.name}!`, {
              description: milestone.description,
              duration: 5000
            });
          }
          
          if (isDiscordConfigured()) {
            await dispatchMilestone(milestone, driverName);
          }
        });
      } else {
        const deltaText = delta > 0 ? 
          `Excellent work. You were ${delta.toFixed(3)}s faster than the machine predicted.` : 
          `Keep refining. You were ${Math.abs(delta).toFixed(3)}s shy of the target.`;
        toast.info(deltaText);
      }

      // --- Global Collective Relay ---
      const currentArch = getCurrentArchetype();
      await relayToCollective(
        { game: selectedGame, track_name: selectedTrack, car_name: selectedCar, weather: targetConditions.weather, best_lap: actualTimeInput },
        { delta, accuracyScore: 100 - (Math.abs(delta) * 10), archetype: currentArch?.name || 'Untethered' }
      );
      toast.info('Collective Sync: Results relayed to the Global Vault.');
    } catch (error) {
      console.error(error);
      toast.error('Failed to record result');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Input Card */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
                <Brain className="w-5 h-5 text-purple-500" />
                AI Performance Prediction Engine
              </CardTitle>
              <p className="text-white/60 text-sm mt-1">
                Analyze your historical data to predict lap times and identify improvement opportunities
              </p>
            </div>
            {activeAdapter?.currentSession && (
              <div className="flex items-center gap-2">
                {activeAdapter.detectedGame && selectedGame && activeAdapter.detectedGame.toLowerCase() !== selectedGame.toLowerCase() && (
                  <Badge variant="destructive" className="flex items-center gap-1.5 animate-bounce shadow-lg shadow-rose-500/20">
                    <Zap className="w-3.5 h-3.5" />
                    Sim Mismatch
                  </Badge>
                )}
                <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 flex items-center gap-1.5 animate-pulse shrink-0">
                  <MonitorPlay className="w-3.5 h-3.5" />
                  Sim Context Linked
                </Badge>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Game</Label>
              <SearchableSelect
                items={uniqueGames.map(g => g.toUpperCase())}
                value={selectedGame?.toUpperCase()}
                onValueChange={(val) => setSelectedGame(val?.toLowerCase())}
                placeholder="Select game..."
              />
            </div>

            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Track</Label>
              <SearchableSelect
                items={uniqueTracks}
                value={selectedTrack}
                onValueChange={setSelectedTrack}
                placeholder="Select track..."
              />
            </div>

            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Car</Label>
              <SearchableSelect
                items={uniqueCars}
                value={selectedCar}
                onValueChange={setSelectedCar}
                placeholder="Select car..."
              />
            </div>
          </div>

          <div className="border-t border-white/10 pt-4 mt-12">
            <Label className="text-white/80 text-sm mb-3 block">Target Session Conditions</Label>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label className="text-white/60 text-xs">Weather</Label>
                <Select 
                  value={targetConditions.weather} 
                  onValueChange={(v) => setTargetConditions({...targetConditions, weather: v})}
                >
                  <SelectTrigger className="bg-white/10 border-white/15 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white/10 border-white/15">
                    <SelectItem value="dry">Dry</SelectItem>
                    <SelectItem value="damp">Damp</SelectItem>
                    <SelectItem value="wet">Wet</SelectItem>
                    <SelectItem value="mixed">Mixed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-white/60 text-xs">Track Temp: {targetConditions.track_temp}°C</Label>
                <Input
                  type="number"
                  value={targetConditions.track_temp}
                  onChange={(e) => setTargetConditions({...targetConditions, track_temp: parseInt(e.target.value)})}
                  className="bg-white/10 border-white/15 text-white"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-white/60 text-xs">Air Temp: {targetConditions.air_temp}°C</Label>
                <Input
                  type="number"
                  value={targetConditions.air_temp}
                  onChange={(e) => setTargetConditions({...targetConditions, air_temp: parseInt(e.target.value)})}
                  className="bg-white/10 border-white/15 text-white"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-white/60 text-xs">Setup Variant</Label>
                <Select 
                  value={targetConditions.setup_variant} 
                  onValueChange={(v) => setTargetConditions({...targetConditions, setup_variant: v})}
                >
                  <SelectTrigger className="bg-white/10 border-white/15 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white/10 border-white/15">
                    <SelectItem value="balanced">Balanced</SelectItem>
                    <SelectItem value="stable">Stable</SelectItem>
                    <SelectItem value="aggressive">Aggressive</SelectItem>
                    <SelectItem value="qualifying">Qualifying</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <Button
            onClick={generatePrediction}
            disabled={isPredicting || !selectedTrack || !selectedCar || !selectedGame}
            className="w-full bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400 text-white font-semibold py-6 text-lg"
          >
            {isPredicting ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Analyzing Performance Data...
              </>
            ) : (
              <>
                <Brain className="w-5 h-5 mr-2" />
                Generate AI Prediction
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {prediction && (
        <>
          {/* Key Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="bg-gradient-to-br from-green-900/20 to-green-900/10 border-green-500/30 backdrop-blur">
              <CardContent className="py-4">
                <div className="flex items-center gap-3">
                  <Target className="w-8 h-8 text-green-400" />
                  <div>
                    <p className="text-white/60 text-xs">Personal Best</p>
                    <p className="text-white text-xl font-bold">{prediction.statistics.bestLap || 'N/A'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-blue-900/20 to-blue-900/10 border-blue-500/30 backdrop-blur">
              <CardContent className="py-4">
                <div className="flex items-center gap-3">
                  <Clock className="w-8 h-8 text-blue-400" />
                  <div>
                    <p className="text-white/60 text-xs">Average Time</p>
                    <p className="text-white text-xl font-bold">{prediction.statistics.avgLap || 'N/A'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-purple-900/20 to-purple-900/10 border-purple-500/30 backdrop-blur">
              <CardContent className="py-4">
                <div className="flex items-center gap-3">
                  <BarChart3 className="w-8 h-8 text-purple-400" />
                  <div>
                    <p className="text-white/60 text-xs">Consistency</p>
                    <p className="text-white text-xl font-bold">
                      {prediction.statistics.consistency ? `±${prediction.statistics.consistency.toFixed(3)}s` : 'N/A'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-amber-900/20 to-amber-900/10 border-amber-500/30 backdrop-blur">
              <CardContent className="py-4">
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-8 h-8 text-amber-400" />
                  <div>
                    <p className="text-white/60 text-xs">Gap to World Best</p>
                    <p className="text-white text-xl font-bold">
                      {prediction.statistics.gapToWorld ? `+${prediction.statistics.gapToWorld.toFixed(3)}s` : 'N/A'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Action Buttons & Quality Score */}
          <div className="flex flex-wrap gap-3 items-center justify-between bg-white/10/30 rounded-lg p-4 border border-white/15/50">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${prediction.qualityScore >= 85 ? 'bg-green-500' : prediction.qualityScore >= 60 ? 'bg-yellow-500' : 'bg-red-500'}`} />
                <span className="text-white font-semibold">Quality: {prediction.qualityScore}%</span>
              </div>
              <span className="text-white/60 text-sm hidden md:block">{prediction.confidenceNarrative}</span>
            </div>
            <div className="flex gap-2">
              {isDiscordConfigured() && (
                <Button
                  variant="outline"
                  size="sm"
                  className="border-purple-500/50 text-purple-400 hover:bg-purple-500/20"
                  onClick={async () => {
                    const result = await dispatchPrediction(vaultPrediction, 'Driver');
                    if (result.success) {
                      toast.success('Shared to Discord!');
                    } else {
                      toast.error('Failed to share to Discord');
                    }
                  }}
                >
                  <Share2 className="w-4 h-4 mr-1" />
                  Share to Discord
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                className="border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/20"
                onClick={() => {
                  localStorage.setItem('ddre_overlay_target', JSON.stringify({
                    lapTime: prediction.predictedTimes.mostLikely,
                    track: selectedTrack,
                    car: selectedCar,
                    timestamp: new Date().toISOString()
                  }));
                  toast.success('Target set! Overlay will display target lap.');
                }}
              >
                <MonitorPlay className="w-4 h-4 mr-1" />
                Set as Overlay Target
              </Button>
            </div>
          </div>

          {/* Verify Prediction Section */}
          <Card className="bg-white/5 border-white/10 border-2 overflow-hidden shadow-2xl">
            <CardHeader className="py-3 bg-white/10 border-b border-white/10">
              <CardTitle className="text-sm font-black text-white flex items-center gap-2 uppercase tracking-tight">
                <Target className="w-4 h-4 text-orange-500" />
                Vault Verification Check
              </CardTitle>
            </CardHeader>
            <CardContent className="py-4">
              <div className="flex flex-col md:flex-row items-end gap-4">
                <div className="flex-1 space-y-2">
                  <Label className="text-[10px] font-black uppercase text-white/60 tracking-[0.2em]">Actual Best Lap Time</Label>
                  <Input 
                    placeholder="e.g. 1:45.123" 
                    value={actualTimeInput}
                    onChange={(e) => setActualTimeInput(e.target.value)}
                    className="bg-black border-white/10 text-white font-mono text-lg focus:border-orange-500/50 transition-colors"
                  />
                </div>
                <Button 
                  onClick={handleVerify}
                  disabled={isVerifying || !actualTimeInput}
                  className="bg-white text-white hover:bg-zinc-200 font-black uppercase text-xs px-10 py-6 transition-all transform active:scale-95 shadow-lg shadow-white/5"
                >
                  {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify & Record"}
                </Button>
              </div>
              <p className="text-[10px] text-white/40 mt-4 leading-relaxed font-medium uppercase tracking-wide">
                Verifying anchors this result to Prediction ID: <span className="text-white/70">{prediction.predictionId}</span> and checks for milestone eligibility in the Hall of Fame.
              </p>
            </CardContent>
          </Card>

          {/* Predicted Times */}
          {(prediction.predictedTimes.mostLikely || prediction.predictedTimes.optimistic || prediction.predictedTimes.conservative) && (
            <Card className="bg-gradient-to-br from-purple-900/20 to-cyan-900/20 border-purple-500/30 backdrop-blur">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
                  <Zap className="w-5 h-5 text-purple-400" />
                  Predicted Lap Times
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {prediction.predictedTimes.conservative && (
                    <div className="bg-white/10 rounded-lg p-4 border border-white/15">
                      <p className="text-white/80 text-sm mb-2">Conservative</p>
                      <p className="text-white text-2xl font-bold">{prediction.predictedTimes.conservative}</p>
                      <Badge className="mt-2 bg-blue-500/20 text-blue-400 border-blue-500/30">Safe Target</Badge>
                    </div>
                  )}
                  {prediction.predictedTimes.mostLikely && (
                    <div className="bg-white/10 rounded-lg p-4 border border-purple-500/50 shadow-lg shadow-purple-500/20">
                      <p className="text-white/80 text-sm mb-2">Most Likely</p>
                      <p className="text-white text-2xl font-bold">{prediction.predictedTimes.mostLikely}</p>
                      <Badge className="mt-2 bg-purple-500/20 text-purple-400 border-purple-500/30">Realistic Goal</Badge>
                    </div>
                  )}
                  {prediction.predictedTimes.optimistic && (
                    <div className="bg-white/10 rounded-lg p-4 border border-white/15">
                      <p className="text-white/80 text-sm mb-2">Optimistic</p>
                      <p className="text-white text-2xl font-bold">{prediction.predictedTimes.optimistic}</p>
                      <Badge className="mt-2 bg-green-500/20 text-green-400 border-green-500/30">Best Case</Badge>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Performance Chart */}
          {prediction.chartData && prediction.chartData.length > 0 && (
            <Card className="bg-white/5/50 border-white/10 backdrop-blur">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-cyan-500" />
                  Historical Performance Trend
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={prediction.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#3f3f46" />
                    <XAxis dataKey="date" stroke="#71717a" style={{ fontSize: '12px' }} />
                    <YAxis stroke="#71717a" style={{ fontSize: '12px' }} domain={['auto', 'auto']} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#18181b', border: '1px solid #3f3f46', borderRadius: '8px' }}
                      labelStyle={{ color: '#a1a1aa' }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="lapTime" stroke="#8b5cf6" strokeWidth={2} name="Lap Time (s)" dot={{ fill: '#8b5cf6', r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Full Analysis */}
          <Card className="bg-white/5/50 border-white/10 backdrop-blur">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
                <Brain className="w-5 h-5 text-purple-500" />
                AI Performance Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-invert prose-sm max-w-none">
                <ReactMarkdown>{prediction.analysis}</ReactMarkdown>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
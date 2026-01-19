import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Switch } from "@core/components/ui/switch";
import { 
  Sparkles, 
  Target, 
  Share2, 
  Loader2,
  Sliders,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';
import { callLLM } from '@/utils/llmClient';

// ISO parameter availability per sim
const SIM_PARAMETERS = {
  acevo: {
    suspension: { springs: true, arbs: true, rideHeight: true, camber: true, toe: true, caster: true, trackWidth: true },
    dampers: { bump: true, rebound: true, fastBump: true, fastRebound: true },
    aero: { frontWing: true, rearWing: true, splitter: false, brakeDucts: true, diffuser: true, rideHeightSensitivity: true },
    differential: { preload: true, power: true, coast: true, rampAngles: true },
    brakes: { balance: true, pressure: true, ductSize: true, padType: true, discType: false },
    transmission: { ratios: true, finalDrive: true, shiftTime: false },
    electronics: { tc: true, abs: true, engineBraking: true, fuelMap: true },
    tires: { pressures: true, compound: true, camberCurves: false }
  },
  acc: {
    suspension: { springs: true, arbs: true, rideHeight: true, camber: true, toe: true, caster: true, trackWidth: false },
    dampers: { bump: true, rebound: true, fastBump: true, fastRebound: true },
    aero: { frontWing: true, rearWing: true, splitter: true, brakeDucts: true, diffuser: false, rideHeightSensitivity: true },
    differential: { preload: true, power: false, coast: false, rampAngles: false },
    brakes: { balance: true, pressure: true, ductSize: false, padType: true, discType: false },
    transmission: { ratios: false, finalDrive: false, shiftTime: false },
    electronics: { tc: true, abs: true, engineBraking: true, fuelMap: true },
    tires: { pressures: true, compound: false, camberCurves: false }
  },
  pmr: {
    suspension: { springs: true, arbs: true, rideHeight: true, camber: true, toe: true, caster: true, trackWidth: true },
    dampers: { bump: true, rebound: true, fastBump: true, fastRebound: true },
    aero: { frontWing: true, rearWing: true, splitter: true, brakeDucts: true, diffuser: true, rideHeightSensitivity: true },
    differential: { preload: true, power: true, coast: true, rampAngles: true },
    brakes: { balance: true, pressure: true, ductSize: true, padType: true, discType: true },
    transmission: { ratios: true, finalDrive: true, shiftTime: true },
    electronics: { tc: true, abs: true, engineBraking: true, fuelMap: true },
    tires: { pressures: true, compound: true, camberCurves: true }
  },
  lmu: {
    suspension: { springs: true, arbs: true, rideHeight: true, camber: true, toe: true, caster: true, trackWidth: true },
    dampers: { bump: true, rebound: true, fastBump: true, fastRebound: true },
    aero: { frontWing: true, rearWing: true, splitter: false, brakeDucts: true, diffuser: true, rideHeightSensitivity: true },
    differential: { preload: true, power: true, coast: true, rampAngles: true },
    brakes: { balance: true, pressure: true, ductSize: true, padType: true, discType: true },
    transmission: { ratios: true, finalDrive: true, shiftTime: false },
    electronics: { tc: true, abs: true, engineBraking: true, fuelMap: true },
    tires: { pressures: true, compound: true, camberCurves: false }
  },
  iracing: {
    suspension: { springs: true, arbs: true, rideHeight: true, camber: true, toe: true, caster: true, trackWidth: false },
    dampers: { bump: true, rebound: true, fastBump: true, fastRebound: true },
    aero: { frontWing: true, rearWing: true, splitter: true, brakeDucts: false, diffuser: false, rideHeightSensitivity: false },
    differential: { preload: true, power: false, coast: false, rampAngles: false },
    brakes: { balance: true, pressure: false, ductSize: false, padType: false, discType: false },
    transmission: { ratios: false, finalDrive: false, shiftTime: false },
    electronics: { tc: true, abs: true, engineBraking: false, fuelMap: false },
    tires: { pressures: true, compound: false, camberCurves: false }
  }
};

export default function AdvancedSetupConfigurator({ config, game, sessionId: _sessionId, trackName, carName }) {
  const [targets, setTargets] = useState({
    lapTime: '',
    tireTempFL: '', tireTempFR: '', tireTempRL: '', tireTempRR: '',
    topSpeed: '',
    corneringG: ''
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [activeParameters, setActiveParameters] = useState(SIM_PARAMETERS[game] || SIM_PARAMETERS.acevo);
  const [shareSelection, setShareSelection] = useState({
    suspension: false,
    dampers: false,
    aero: false,
    differential: false,
    brakes: false,
    electronics: false,
    tires: false
  });

  const generateAISuggestions = async () => {
    setIsGenerating(true);
    try {
      const targetContext = Object.entries(targets)
        .filter(([_, value]) => value)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ');

      const prompt = `You are an expert race engineer. Analyze the current setup and provide specific adjustments to achieve these targets:

CURRENT SETUP:
${JSON.stringify(config, null, 2)}

TARGET METRICS:
${targetContext || 'General optimization'}

GAME: ${game.toUpperCase()}
TRACK: ${trackName}
CAR: ${carName}

TASK: Provide 3-5 specific, actionable adjustments with:
1. Parameter to change (e.g., "Front ARB")
2. Direction and amount (e.g., "Reduce by 2 clicks")
3. Expected impact on target metric
4. Confidence level (High/Medium/Low)

Format as a numbered list with clear explanations.`;

      const response = await callLLM(prompt);
      setAiSuggestions(response);
      toast.success('AI suggestions generated!');
    } catch (error) {
      toast.error('Failed to generate suggestions: ' + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const shareComponents = async () => {
    const selectedComponents = Object.entries(shareSelection)
      .filter(([_, selected]) => selected)
      .reduce((acc, [component]) => {
        if (config[component]) {
          acc[component] = config[component];
        }
        return acc;
      }, {});

    if (Object.keys(selectedComponents).length === 0) {
      toast.error('Select at least one component to share');
      return;
    }

    try {
      const prompt = `Explain these setup components in detail:

COMPONENTS:
${JSON.stringify(selectedComponents, null, 2)}

GAME: ${game.toUpperCase()}
TRACK: ${trackName}
CAR: ${carName}

Provide:
1. What each setting does
2. Why these specific values were chosen
3. Trade-offs and considerations
4. Recommended use cases

Keep it concise but technical.`;

      const explanation = await callLLM(prompt);
      
      const shareData = {
        components: selectedComponents,
        explanation,
        metadata: { game, track: trackName, car: carName }
      };

      navigator.clipboard.writeText(JSON.stringify(shareData, null, 2));
      toast.success('Setup components copied with explanation!');
    } catch (error) {
      toast.error('Failed to share components: ' + error.message);
    }
  };

  const toggleParameter = (category, param) => {
    setActiveParameters(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [param]: !prev[category][param]
      }
    }));
  };

  return (
    <div className="space-y-4">
      {/* Target-Based AI Suggestions */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader>
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Target className="w-5 h-5 text-purple-500" />
            Target-Based Optimization
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-white/80 text-xs">Target Lap Time</Label>
              <Input
                placeholder="1:45.234"
                value={targets.lapTime}
                onChange={(e) => setTargets({ ...targets, lapTime: e.target.value })}
                className="bg-white/10 border-white/15 text-white h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-white/80 text-xs">Tire Temp FL (°C)</Label>
              <Input
                placeholder="85"
                value={targets.tireTempFL}
                onChange={(e) => setTargets({ ...targets, tireTempFL: e.target.value })}
                className="bg-white/10 border-white/15 text-white h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-white/80 text-xs">Tire Temp FR (°C)</Label>
              <Input
                placeholder="85"
                value={targets.tireTempFR}
                onChange={(e) => setTargets({ ...targets, tireTempFR: e.target.value })}
                className="bg-white/10 border-white/15 text-white h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-white/80 text-xs">Tire Temp RL (°C)</Label>
              <Input
                placeholder="85"
                value={targets.tireTempRL}
                onChange={(e) => setTargets({ ...targets, tireTempRL: e.target.value })}
                className="bg-white/10 border-white/15 text-white h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-white/80 text-xs">Tire Temp RR (°C)</Label>
              <Input
                placeholder="85"
                value={targets.tireTempRR}
                onChange={(e) => setTargets({ ...targets, tireTempRR: e.target.value })}
                className="bg-white/10 border-white/15 text-white h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-white/80 text-xs">Top Speed (km/h)</Label>
              <Input
                placeholder="280"
                value={targets.topSpeed}
                onChange={(e) => setTargets({ ...targets, topSpeed: e.target.value })}
                className="bg-white/10 border-white/15 text-white h-9"
              />
            </div>
          </div>

          <Button
            onClick={generateAISuggestions}
            disabled={isGenerating}
            className="w-full bg-gradient-to-r from-purple-600 to-purple-500 hover:from-purple-500 hover:to-purple-400"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Generating AI Suggestions...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate AI Adjustment Suggestions
              </>
            )}
          </Button>

          {aiSuggestions && (
            <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-4">
              <h4 className="text-purple-400 font-medium mb-2 flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                AI Recommendations
              </h4>
              <div className="text-sm text-white whitespace-pre-wrap">{aiSuggestions}</div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Component Sharing */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader>
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Share2 className="w-5 h-5 text-cyan-500" />
            Share Specific Components
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Object.keys(shareSelection).map(component => (
              <div key={component} className="flex items-center justify-between bg-white/10/30 rounded-lg p-3 border border-white/15">
                <Label className="text-white text-sm capitalize">{component}</Label>
                <Switch
                  checked={shareSelection[component]}
                  onCheckedChange={(checked) => setShareSelection({ ...shareSelection, [component]: checked })}
                />
              </div>
            ))}
          </div>

          <Button
            onClick={shareComponents}
            variant="outline"
            className="w-full border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
          >
            <Share2 className="w-4 h-4 mr-2" />
            Copy Selected Components with AI Explanation
          </Button>
        </CardContent>
      </Card>

      {/* ISO Parameter Toggles */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader>
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-500" />
            Available Parameters for {game.toUpperCase()}
          </CardTitle>
          <p className="text-white/60 text-sm mt-1">Toggle parameters available in this simulator</p>
        </CardHeader>
        <CardContent className="space-y-6">
          {Object.entries(activeParameters).map(([category, params]) => (
            <div key={category} className="space-y-3">
              <h4 className="text-white font-medium capitalize border-b border-white/10 pb-2">{category}</h4>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {Object.entries(params).map(([param, available]) => (
                  <button
                    key={param}
                    onClick={() => toggleParameter(category, param)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-all text-sm ${
                      available
                        ? 'bg-green-500/20 border-green-500/30 text-green-400'
                        : 'bg-white/10/30 border-white/15 text-white/60'
                    }`}
                  >
                    <span className="capitalize text-xs">{param}</span>
                    {available ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <AlertCircle className="w-3 h-3" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
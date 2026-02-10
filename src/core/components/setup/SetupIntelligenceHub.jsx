import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Progress } from "@core/components/ui/progress";
import { 
  Brain, 
  Settings, 
  Activity, 
  AlertTriangle, 
  TrendingUp, 
  Wind, 
  Zap,
  Target
} from 'lucide-react';
import { SetupArchetypeEngine, SETUP_ARCHETYPES } from '@/lib/setup-archetype-engine';
import { CathedralPhysicsModel } from '@/lib/cathedral-physics-model';
import { getTrackProfile } from '@/lib/track-profiles';

export default function SetupIntelligenceHub({ setup, trackName, onApplyArchetype }) {
  // 1. Analyze Setup
  const analysis = useMemo(() => {
    if (!setup) return null;
    
    const archetypeData = SetupArchetypeEngine.identifyArchetype(setup);
    const trackProfile = getTrackProfile(trackName);
    const physicsData = CathedralPhysicsModel.evaluate(setup, trackProfile);
    
    return {
      archetype: archetypeData.archetype,
      confidence: archetypeData.confidence,
      factors: physicsData.factors,
      predictions: physicsData.predictions,
      findings: physicsData.performance,
      trackProfile
    };
  }, [setup, trackName]);

  if (!analysis) return null;

  return (
    <div className="space-y-4">
      {/* 🏛️ Archetype Section */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur-md overflow-hidden border-l-4 border-l-purple-500">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-purple-400" />
              <CardTitle className="text-lg text-white">Detected Archetype</CardTitle>
            </div>
            <Badge variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/30">
              {(analysis.confidence * 100).toFixed(0)}% Confidence
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <h3 className="text-xl font-bold font-orbitron tracking-wider text-white">
              {analysis.archetype.name}
            </h3>
            <p className="text-white text-sm mt-1">{analysis.archetype.description}</p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {analysis.archetype.traits?.map(trait => (
              <Badge key={trait} variant="secondary" className="bg-white/10 text-white">
                {trait}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 🌡️ Handling Dynamics (Physics Model) */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            <CardTitle className="text-lg text-white">Handling Dynamics</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {/* Aero Balance */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-white">
                <span className="flex items-center gap-1"><Wind className="w-3 h-3"/> Aero Balance</span>
                <span className="text-white">{(analysis.factors.aeroBalance * 100).toFixed(0)}% F</span>
              </div>
              <Progress value={analysis.factors.aeroBalance * 100} className="h-1.5" indicatorClassName="bg-cyan-500" />
            </div>

            {/* Mechanical Grip */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-white">
                <span className="flex items-center gap-1"><Zap className="w-3 h-3"/> Mech Grip</span>
                <span className="text-white">{(analysis.factors.mechanicalGrip * 100).toFixed(0)}%</span>
              </div>
              <Progress value={analysis.factors.mechanicalGrip * 100} className="h-1.5" indicatorClassName="bg-emerald-500" />
            </div>

            {/* Compliance */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-white">
                <span className="flex items-center gap-1"><Activity className="w-3 h-3"/> Compliance</span>
                <span className="text-white">{(analysis.factors.compliance * 100).toFixed(0)}%</span>
              </div>
              <Progress value={analysis.factors.compliance * 100} className="h-1.5" indicatorClassName="bg-amber-500" />
            </div>

            {/* Yaw Stability */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-white">
                <span className="flex items-center gap-1"><Target className="w-3 h-3"/> Stability</span>
                <span className="text-white">{(analysis.factors.yawStability * 100).toFixed(0)}%</span>
              </div>
              <Progress value={analysis.factors.yawStability * 100} className="h-1.5" indicatorClassName="bg-blue-500" />
            </div>
          </div>

          <div className="p-3 bg-white/10 rounded-lg border border-white/15/50">
            <p className="text-xs italic text-white">{analysis.predictions.summary}</p>
          </div>
        </CardContent>
      </Card>

      {/* ⚠️ Handling Risks & Circuit Match */}
      {analysis.findings.length > 0 && (
        <Card className="bg-rose-500/5 border-rose-500/20">
          <CardHeader className="py-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <CardTitle className="text-sm font-bold text-rose-400">Circuit Incompatibilities</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pb-3">
            {analysis.findings.map((finding, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs">
                <div className={`w-1 h-1 rounded-full mt-1.5 shrink-0 ${finding.severity === 'critical' ? 'bg-rose-500' : 'bg-amber-500'}`} />
                <p className="text-white"><span className="font-bold text-white">[{finding.area}]</span> {finding.message}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* 🛠️ Archetype Transformation Strategy */}
      <Card className="bg-white/5 border-white/10">
        <CardHeader className="py-3">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-white" />
            <CardTitle className="text-sm font-medium text-white">Evolution Strategies</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 pb-3">
          {Object.entries(SETUP_ARCHETYPES).map(([key, data]) => (
            key !== analysis.archetype.key && (
              <Button 
                key={key}
                type="button"
                variant="outline" 
                size="sm"
                className="justify-start gap-2 h-auto py-2 bg-purple-500/20 border-purple-500/30 hover:bg-purple-500/30"
                onClick={() => onApplyArchetype(key)}
              >
                <div className="text-left">
                  <p className="text-[10px] font-bold text-white">{data.name}</p>
                  <p className="text-[8px] text-purple-200 line-clamp-1">{data.description}</p>
                </div>
              </Button>
            )
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

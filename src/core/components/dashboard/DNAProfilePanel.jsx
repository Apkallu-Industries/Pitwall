import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { Progress } from "@core/components/ui/progress";
import { Brain, TrendingUp, AlertCircle, RefreshCw, History } from 'lucide-react';
import { SessionDNAAnalyzer } from '@/lib/session-dna-analyzer';
import { toast } from 'sonner';

export default function DNAProfilePanel({ steamId }) {
  const [dnaProfile, setDnaProfile] = useState(null);
  const [sessionSnapshots, setSessionSnapshots] = useState([]);
  const [driftAnalysis, setDriftAnalysis] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (steamId) {
      loadDNAProfile();
    }
  }, [steamId]);

  const loadDNAProfile = async () => {
    setIsLoading(true);
    try {
      if (window.electronAPI) {
        // Get all DNA snapshots for this driver
        const result = await window.electronAPI.dna.getSnapshots(steamId, 50);
        
        if (result.success && result.data.length > 0) {
          setSessionSnapshots(result.data);
          
          // Aggregate into total DNA profile
          const aggregated = SessionDNAAnalyzer.aggregateSessionDNA(result.data, {
            recencyWeight: 0.3,
            minSessions: 3
          });

          if (aggregated.hasProfile) {
            setDnaProfile(aggregated.profile);
            
            // Detect drift
            const drift = SessionDNAAnalyzer.detectDNADrift(result.data, 3);
            setDriftAnalysis(drift);

            if (drift.hasDrift) {
              toast.warning('DNA drift detected in recent sessions');
            }
          } else {
            toast.info(aggregated.message);
          }
        } else {
          toast.info('No DNA data available yet. Complete more sessions to build your profile.');
        }
      }
    } catch (error) {
      console.error('Failed to load DNA profile:', error);
      toast.error('Failed to load DNA profile');
    } finally {
      setIsLoading(false);
    }
  };

  const getTraitColor = (value) => {
    if (value >= 0.7) return 'text-rose-400';
    if (value >= 0.4) return 'text-amber-400';
    return 'text-cyan-400';
  };

  const getTraitBarColor = (value) => {
    if (value >= 0.7) return 'bg-rose-500';
    if (value >= 0.4) return 'bg-amber-500';
    return 'bg-cyan-500';
  };

  const getTraitLabel = (trait, value) => {
    const labels = {
      brakingStyle: value > 0.7 ? 'Late Braker' : value < 0.3 ? 'Trail Braker' : 'Balanced',
      rotationPreference: value > 0.7 ? 'Oversteer Hunter' : value < 0.3 ? 'Stability Seeker' : 'Neutral',
      curbAggression: value > 0.7 ? 'Curb Rider' : value < 0.3 ? 'Smooth Operator' : 'Tactical'
    };
    return labels[trait] || 'Unknown';
  };

  const getQualityBadge = (quality) => {
    const colors = {
      excellent: 'bg-green-500/20 text-green-400 border-green-500/30',
      good: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
      fair: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
      limited: 'bg-white/30/20 text-white/80 border-white/30/30'
    };
    return colors[quality] || colors.limited;
  };

  if (isLoading) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-8">
          <div className="text-center text-white/60">
            <Brain className="w-8 h-8 mx-auto mb-2 animate-pulse text-purple-500" />
            Analyzing your driving DNA...
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!dnaProfile) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
            <Brain className="w-4 h-4 text-purple-500" />
            Your Driver DNA
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-white/60 text-sm">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            Complete at least 3 sessions to build your DNA profile
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Main DNA Profile Card */}
      <Card className="bg-gradient-to-br from-purple-500/10 to-rose-500/10 border-purple-500/20">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
              <Brain className="w-4 h-4 text-purple-400" />
              Your Driver DNA
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge className={getQualityBadge(dnaProfile.dataQuality)}>
                {dnaProfile.dataQuality}
              </Badge>
              <Button
                size="sm"
                variant="ghost"
                onClick={loadDNAProfile}
                className="h-7 px-2"
              >
                <RefreshCw className="w-3 h-3" />
              </Button>
            </div>
          </div>
          <p className="text-xs text-white/60 mt-1">
            Based on {dnaProfile.sessionCount} sessions
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Braking Style */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white flex items-center gap-2">
                🔥 Braking Style
              </span>
              <span className={`text-sm font-semibold ${getTraitColor(dnaProfile.brakingStyle)}`}>
                {getTraitLabel('brakingStyle', dnaProfile.brakingStyle)}
              </span>
            </div>
            <Progress 
              value={dnaProfile.brakingStyle * 100} 
              className="h-2"
              indicatorClassName={getTraitBarColor(dnaProfile.brakingStyle)}
            />
            <div className="text-xs text-white/60">
              {(dnaProfile.brakingStyle * 100).toFixed(0)}% aggressive
            </div>
          </div>

          {/* Rotation Preference */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white flex items-center gap-2">
                🌪️ Rotation Preference
              </span>
              <span className={`text-sm font-semibold ${getTraitColor(dnaProfile.rotationPreference)}`}>
                {getTraitLabel('rotationPreference', dnaProfile.rotationPreference)}
              </span>
            </div>
            <Progress 
              value={dnaProfile.rotationPreference * 100} 
              className="h-2"
              indicatorClassName={getTraitBarColor(dnaProfile.rotationPreference)}
            />
            <div className="text-xs text-white/60">
              {(dnaProfile.rotationPreference * 100).toFixed(0)}% oversteer-seeking
            </div>
          </div>

          {/* Curb Aggression */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white flex items-center gap-2">
                🏎️ Curb Aggression
              </span>
              <span className={`text-sm font-semibold ${getTraitColor(dnaProfile.curbAggression)}`}>
                {getTraitLabel('curbAggression', dnaProfile.curbAggression)}
              </span>
            </div>
            <Progress 
              value={dnaProfile.curbAggression * 100} 
              className="h-2"
              indicatorClassName={getTraitBarColor(dnaProfile.curbAggression)}
            />
            <div className="text-xs text-white/60">
              {(dnaProfile.curbAggression * 100).toFixed(0)}% aggressive
            </div>
          </div>

          {/* Additional Metrics */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
            <div className="text-center p-2 bg-white/5/50 rounded-lg">
              <div className="text-xs text-white/60 mb-1">Throttle Control</div>
              <div className="text-sm font-semibold text-white">
                {(dnaProfile.throttleControl * 100).toFixed(0)}%
              </div>
            </div>
            <div className="text-center p-2 bg-white/5/50 rounded-lg">
              <div className="text-xs text-white/60 mb-1">Consistency</div>
              <div className="text-sm font-semibold text-white">
                {(dnaProfile.consistencyScore * 100).toFixed(0)}%
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* DNA Drift Warning */}
      {driftAnalysis && driftAnalysis.hasDrift && (
        <Card className="bg-amber-500/10 border-amber-500/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              DNA Drift Detected
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-amber-400">{driftAnalysis.message}</p>
            <div className="space-y-1 text-xs text-white/80">
              {Object.entries(driftAnalysis.drift).map(([trait, delta]) => (
                Math.abs(delta) > 0.15 && (
                  <div key={trait} className="flex items-center justify-between">
                    <span>{trait}:</span>
                    <span className={delta > 0 ? 'text-rose-400' : 'text-cyan-400'}>
                      {delta > 0 ? '+' : ''}{(delta * 100).toFixed(0)}%
                    </span>
                  </div>
                )
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Session History */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
            <History className="w-4 h-4 text-cyan-500" />
            DNA Evolution
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-xs text-white/60">
            {sessionSnapshots.length} session snapshots analyzed
          </div>
          <div className="text-xs text-white/40 mt-1">
            Last updated: {new Date(dnaProfile.lastUpdated).toLocaleString()}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

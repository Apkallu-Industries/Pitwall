import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Progress } from "@core/components/ui/progress";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Users, TrendingUp, Award, Target } from 'lucide-react';
import { CrossDriverDNAService } from '@/lib/cross-driver-dna-service';

export default function DNAComparisonPanel({ driverDNA, steamId }) {
  const [comparison, setComparison] = useState(null);
  const [communityData, setCommunityData] = useState([]);

  useEffect(() => {
    if (driverDNA) {
      loadCommunityDataAndCompare();
    }
  }, [driverDNA]);

  const loadCommunityDataAndCompare = async () => {
    // TODO: In production, fetch real community data from backend
    // For now, use mock data
    const mockCommunity = CrossDriverDNAService.generateMockCommunityData(100);
    setCommunityData(mockCommunity);

    const result = await CrossDriverDNAService.compareToCommu(driverDNA, mockCommunity);
    setComparison(result);
  };

  const getPercentileColor = (percentile) => {
    const p = parseInt(percentile);
    if (p >= 90) return 'text-purple-400';
    if (p >= 75) return 'text-cyan-400';
    if (p >= 50) return 'text-green-400';
    if (p >= 25) return 'text-amber-400';
    return 'text-white/80';
  };

  const getPercentileBarColor = (percentile) => {
    const p = parseInt(percentile);
    if (p >= 90) return 'bg-purple-500';
    if (p >= 75) return 'bg-cyan-500';
    if (p >= 50) return 'bg-green-500';
    if (p >= 25) return 'bg-amber-500';
    return 'bg-white/30';
  };

  if (!comparison || !comparison.hasComparison) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-500" />
            Community DNA Comparison
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-white/60 text-sm">
            <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
            Loading community data...
          </div>
        </CardContent>
      </Card>
    );
  }

  const { comparison: comp, styleProfile, similarDrivers, communitySize } = comparison;

  return (
    <div className="space-y-4">
      {/* Archetype Card */}
      <Card className="bg-gradient-to-br from-purple-500/10 to-cyan-500/10 border-purple-500/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-purple-400" />
            Your Driver Archetype
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center mb-4">
            <div className="text-4xl mb-2">{styleProfile.archetype.icon}</div>
            <h3 className="text-xl font-bold text-white mb-1">
              {styleProfile.archetype.name}
            </h3>
            <p className="text-sm text-white/80 mb-2">
              {styleProfile.archetype.description}
            </p>
            <p className="text-xs text-purple-400">
              {styleProfile.archetype.famousDriver}
            </p>
          </div>

          {/* Style Profiles */}
          <div className="grid grid-cols-3 gap-2">
            {styleProfile.profiles.map((profile, idx) => (
              <div key={idx} className="bg-white/5/50 rounded-lg p-2 border border-white/10 text-center">
                <div className="text-2xl mb-1">{profile.icon}</div>
                <div className="text-xs font-medium text-white mb-1">{profile.style}</div>
                <div className="text-[10px] text-white/60">{profile.trait}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Community Comparison */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-500" />
              Community Comparison
            </CardTitle>
            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/30">
              {communitySize} drivers
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Braking Style */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white flex items-center gap-2">
                🔥 Braking Style
              </span>
              <span className={`text-sm font-semibold ${getPercentileColor(comp.brakingStyle.percentile)}`}>
                {comp.brakingStyle.percentile}th percentile
              </span>
            </div>
            <Progress 
              value={parseInt(comp.brakingStyle.percentile)} 
              className="h-2"
              indicatorClassName={getPercentileBarColor(comp.brakingStyle.percentile)}
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/60">{comp.brakingStyle.interpretation}</span>
              <span className={comp.brakingStyle.delta > 0 ? 'text-green-400' : 'text-amber-400'}>
                {comp.brakingStyle.delta > 0 ? '+' : ''}{comp.brakingStyle.delta}% vs avg
              </span>
            </div>
          </div>

          {/* Rotation Preference */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white flex items-center gap-2">
                🌪️ Rotation Preference
              </span>
              <span className={`text-sm font-semibold ${getPercentileColor(comp.rotationPreference.percentile)}`}>
                {comp.rotationPreference.percentile}th percentile
              </span>
            </div>
            <Progress 
              value={parseInt(comp.rotationPreference.percentile)} 
              className="h-2"
              indicatorClassName={getPercentileBarColor(comp.rotationPreference.percentile)}
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/60">{comp.rotationPreference.interpretation}</span>
              <span className={comp.rotationPreference.delta > 0 ? 'text-green-400' : 'text-amber-400'}>
                {comp.rotationPreference.delta > 0 ? '+' : ''}{comp.rotationPreference.delta}% vs avg
              </span>
            </div>
          </div>

          {/* Curb Aggression */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-white flex items-center gap-2">
                🏎️ Curb Aggression
              </span>
              <span className={`text-sm font-semibold ${getPercentileColor(comp.curbAggression.percentile)}`}>
                {comp.curbAggression.percentile}th percentile
              </span>
            </div>
            <Progress 
              value={parseInt(comp.curbAggression.percentile)} 
              className="h-2"
              indicatorClassName={getPercentileBarColor(comp.curbAggression.percentile)}
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/60">{comp.curbAggression.interpretation}</span>
              <span className={comp.curbAggression.delta > 0 ? 'text-green-400' : 'text-amber-400'}>
                {comp.curbAggression.delta > 0 ? '+' : ''}{comp.curbAggression.delta}% vs avg
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Similar Drivers */}
      {similarDrivers && similarDrivers.length > 0 && (
        <Card className="bg-white/5/50 border-white/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-green-500" />
              Similar Drivers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="max-h-[200px]">
              <div className="space-y-2">
                {similarDrivers.map((driver, idx) => (
                  <div
                    key={driver.id}
                    className="flex items-center justify-between p-2 bg-white/10 rounded-lg border border-white/15/50"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-500 to-purple-500 flex items-center justify-center text-white text-xs font-bold">
                        {idx + 1}
                      </div>
                      <span className="text-sm text-white/80">Anonymous Driver</span>
                    </div>
                    <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                      {driver.similarity.toFixed(0)}% match
                    </Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

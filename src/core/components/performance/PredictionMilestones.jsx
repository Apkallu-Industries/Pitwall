/**
 * PredictionMilestones.jsx
 * Displays prediction milestones from the PredictionMilestoneTracker
 * Shows progress bars for locked milestones and badges for unlocked ones
 */

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Progress } from "@core/components/ui/progress";
import { Button } from "@core/components/ui/button";
import { 
  Trophy, 
  Target, 
  Zap, 
  Crown, 
  Puzzle, 
  Sparkles,
  Lock,
  Unlock
} from 'lucide-react';
import { 
  getUnlockedMilestones, 
  getMilestoneProgress, 
  getAllMilestoneDefinitions,
  getCurrentArchetype
} from '@/lib/PredictionMilestoneTracker';

// Icon mapping for milestones
const MILESTONE_ICONS = {
  prediction_beaten: Trophy,
  prediction_accuracy: Target,
  consistent_improvement: Zap,
  prediction_master: Crown,
  adaptive_driver: Puzzle,
  prophet_slayer: Sparkles
};

// Tier colors for milestones
const MILESTONE_TIERS = {
  core: {
    color: 'text-cyan-400 border-cyan-400/20 bg-cyan-400/10',
    gradient: 'from-cyan-500/5 to-transparent',
    accent: 'bg-cyan-500',
    label: 'Core'
  },
  meta: {
    color: 'text-purple-400 border-purple-400/20 bg-purple-400/10',
    gradient: 'from-purple-500/5 to-transparent',
    accent: 'bg-purple-500',
    label: 'Meta'
  },
  legendary: {
    color: 'text-amber-400 border-amber-400/20 bg-amber-400/10',
    gradient: 'from-amber-500/5 to-transparent',
    accent: 'bg-amber-500',
    label: 'Legendary'
  }
};

function MilestoneCard({ milestone, isUnlocked, progress, unlockedAt }) {
  const Icon = MILESTONE_ICONS[milestone.id] || Trophy;
  const tier = MILESTONE_TIERS[milestone.category] || MILESTONE_TIERS.core;
  
  return (
    <Card className={`relative overflow-hidden transition-all duration-300 hover:scale-[1.02] border-l-4 ${tier.color.split(' ')[1]} bg-white/5/40 backdrop-blur-sm group`}>
      <div className={`absolute inset-0 bg-gradient-to-br ${tier.gradient} opacity-30 group-hover:opacity-50 transition-opacity`} />
      
      <CardContent className="p-4 flex items-start space-x-4 relative z-10 font-sans">
        <div className={`p-3 rounded-xl ${isUnlocked ? tier.color : 'bg-muted/30 text-muted-foreground/40'} shadow-sm transition-colors`}>
          <Icon className="w-8 h-8" />
        </div>
        
        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between">
            <h3 className={`font-bold text-lg ${isUnlocked ? 'text-white' : 'text-white/60'}`}>
              {milestone.emoji} {milestone.name}
            </h3>
            {isUnlocked ? (
              <Badge variant="outline" className={`${tier.color} border border-current animate-pulse`}>
                <Unlock className="w-3 h-3 mr-1" />
                Unlocked
              </Badge>
            ) : (
              <Badge variant="outline" className="text-white/40 border-white/10">
                <Lock className="w-3 h-3 mr-1" />
                Locked
              </Badge>
            )}
          </div>
          
          <p className="text-[10px] font-black uppercase tracking-widest text-white/60">
            {tier.label} Accolade
          </p>
          
          <p className="text-sm text-white/90 leading-snug">
            {milestone.description}
          </p>

          {isUnlocked && milestone.mythos && (
            <p className="text-xs italic text-white/60 mt-2 border-t border-white/10 pt-2">
              "{milestone.mythos}"
            </p>
          )}
          
          {!isUnlocked && progress && (
            <div className="pt-2 space-y-1.5">
              <div className="flex justify-between text-[10px] uppercase font-bold text-white/60">
                <span>Progress</span>
                <span>{progress.current} / {progress.required}</span>
              </div>
              <Progress value={progress.percent} className="h-1.5 bg-white/10" indicatorClassName={tier.accent} />
            </div>
          )}
          
          {isUnlocked && unlockedAt && (
            <div className="pt-2 text-[10px] text-white/40 flex items-center">
              <Sparkles className="w-3 h-3 mr-1" />
              RECORDED IN VAULT: {new Date(unlockedAt).toLocaleDateString()}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function PredictionMilestones() {
  const allMilestones = getAllMilestoneDefinitions();
  const unlockedMilestones = getUnlockedMilestones();
  const progress = getMilestoneProgress();
  const currentArchetype = getCurrentArchetype();
  
  // Build lookup for unlocked status
  const unlockedMap = {};
  unlockedMilestones.forEach(m => {
    unlockedMap[m.id] = m.unlockedAt;
  });
  
  const unlockedCount = unlockedMilestones.length;
  const totalCount = allMilestones.length;
  const progressPercentage = totalCount > 0 ? (unlockedCount / totalCount) * 100 : 0;
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Header Card (Left/Main) */}
        <Card className="lg:col-span-2 bg-white/5/80 border-white/10 overflow-hidden relative group">
          <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
            <Target className="w-64 h-64 rotate-12" />
          </div>
          
          <CardHeader className="pb-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/20">
                <Target className="w-6 h-6 text-orange-500" />
              </div>
              <div>
                <CardTitle className="text-2xl font-black text-white tracking-tight uppercase">
                  Prediction Oracle
                </CardTitle>
                <p className="text-white/60 text-sm font-medium">
                  Cathedral Mastery Logic & Data Provenance
                </p>
              </div>
            </div>
          </CardHeader>
          
          <CardContent className="relative z-10">
            <div className="flex items-center justify-between mb-3 text-sm">
              <span className="font-bold text-white/70 uppercase tracking-widest">Mastery Level</span>
              <span className="font-black text-white">{Math.round(progressPercentage)}%</span>
            </div>
            <Progress 
              value={progressPercentage} 
              className="h-4 bg-white/10" 
              indicatorClassName="bg-gradient-to-r from-orange-500 to-amber-500" 
            />
            <div className="flex justify-between mt-2">
              <p className="text-xs text-white/40 font-bold uppercase">
                {unlockedCount} of {totalCount} Artifacts Recovered
              </p>
              {unlockedCount >= 6 && (
                <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/40 text-[10px] font-black uppercase">
                  Prophet Tier Reached
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Archetype Card (Right/Profile) */}
        <Card className={`border-white/10 overflow-hidden relative ${currentArchetype ? 'bg-white/5' : 'bg-white/5/40'}`}>
          {currentArchetype ? (
            <>
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-amber-500/5 opacity-50" />
              <CardHeader className="relative z-10 pb-2">
                <Badge className="w-fit mb-2 bg-white/10 text-white/70 border-white/15">DRIVER IDENTITY</Badge>
                <CardTitle className="text-3xl font-black text-white flex items-center gap-2">
                  <span className="text-4xl">{currentArchetype.emoji}</span>
                  {currentArchetype.name.toUpperCase()}
                </CardTitle>
              </CardHeader>
              <CardContent className="relative z-10 space-y-4">
                <p className="text-sm text-white/70 font-medium italic">
                  "{currentArchetype.commentary}"
                </p>
                <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                  <p className="text-xs text-white/60 leading-relaxed font-sans">
                    {currentArchetype.description}
                  </p>
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="p-4 rounded-full bg-white/10 text-white/30 border border-white/15/30">
                <Sparkles className="w-12 h-12 opacity-20" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white/60 uppercase">Identity Unknown</h3>
                <p className="text-xs text-white/40 mt-1">Unlock more milestones to reveal your driver archetype within the Cathedral.</p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
      
      {/* Categories Divider */}
      <div className="flex items-center gap-4 py-4">
        <div className="h-px flex-1 bg-white/10" />
        <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">The Sacred Accolades</span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      {/* Milestones Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {allMilestones.map(milestone => (
          <MilestoneCard
            key={milestone.id}
            milestone={milestone}
            isUnlocked={!!unlockedMap[milestone.id]}
            progress={progress[milestone.id]}
            unlockedAt={unlockedMap[milestone.id]}
          />
        ))}
      </div>
      
      {/* Academy Logbook Entry */}
      <Card className="bg-white/5/50 border-white/10/50 border-dashed">
        <CardContent className="py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="border-white/15 text-white/60 font-mono">LOGBOOK_ENTRY</Badge>
            <p className="text-xs text-white/60 font-medium">
              Every milestone is anchored to a unique Prediction ID in the Vault, ensuring objective truth and provenance.
            </p>
          </div>
          <Button variant="ghost" size="sm" className="text-[10px] uppercase font-black text-white/60 hover:text-white transition-colors">
            View Analytics →
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Progress } from "@core/components/ui/progress";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { 
  Trophy, 
  Medal, 
  Star, 
  Crown, 
  Zap, 
  Timer, 
  Car, 
  Map, 
  GraduationCap,
  Lock,
  Unlock,
  Target,
  History
} from 'lucide-react';
import PredictionMilestones from '@core/components/performance/PredictionMilestones';
import EvolutionTimeline from '@core/components/performance/EvolutionTimeline';

const mockAchievements = [
  {
    id: 'track_mastery_cathedral',
    title: 'Cathedral Guardian',
    description: 'Master all corners at Cathedral Mountain to 92% efficiency.',
    icon: 'Crown',
    tier: 'fusion',
    unlockedAt: new Date().toISOString(),
    progress: 100,
    maxProgress: 100,
  },
  {
    id: 'sim_master_pmr',
    title: 'PMR Specialist',
    description: 'Complete 50 sessions in Project Motor Racing.',
    icon: 'Trophy',
    tier: 'gold',
    unlockedAt: null,
    progress: 32,
    maxProgress: 50,
  },
  {
    id: 'corner_mastery_silver',
    title: 'Apex Hunter',
    description: 'Master 10 corners with Silver rating or higher.',
    icon: 'Zap',
    tier: 'silver',
    unlockedAt: '2024-12-20T10:00:00Z',
    progress: 10,
    maxProgress: 10,
  },
  {
    id: 'safety_first',
    title: 'Clean Driver',
    description: 'Complete 5 consecutive sessions with 0 incidents.',
    icon: 'Medal',
    tier: 'bronze',
    unlockedAt: null,
    progress: 3,
    maxProgress: 5,
  }
];

// Icon mapping
const ICONS = {
  Trophy, Medal, Star, Crown, Zap, Timer, Car, Map, GraduationCap
};

const TIER_COLORS = {
  bronze: 'text-orange-400 border-orange-400/20 bg-orange-400/10',
  silver: 'text-slate-300 border-slate-300/20 bg-slate-300/10',
  gold: 'text-yellow-400 border-yellow-400/20 bg-yellow-400/10',
  platinum: 'text-cyan-400 border-cyan-400/20 bg-cyan-400/10',
  fusion: 'text-fuchsia-400 border-fuchsia-400/20 bg-fuchsia-400/10', // Mystic/Special
};

const TIER_BG_GRADIENTS = {
  bronze: 'from-orange-500/5 to-transparent',
  silver: 'from-slate-400/5 to-transparent',
  gold: 'from-yellow-500/5 to-transparent',
  platinum: 'from-cyan-500/5 to-transparent',
  fusion: 'from-fuchsia-500/5 to-transparent',
};

function AchievementCard({ achievement }) {
  const Icon = ICONS[achievement.icon] || Trophy;
  const isUnlocked = !!achievement.unlockedAt;
  const tierClass = TIER_COLORS[achievement.tier] || TIER_COLORS.bronze;
  const gradientClass = TIER_BG_GRADIENTS[achievement.tier] || TIER_BG_GRADIENTS.bronze;
  
  return (
    <Card className={`relative overflow-hidden transition-all duration-300 hover:scale-[1.02] border-l-4 ${tierClass.split(' ')[1]} bg-secondary/20`}>
      <div className={`absolute inset-0 bg-gradient-to-br ${gradientClass} opacity-50`} />
      
      <CardContent className="p-4 flex items-start space-x-4 relative z-10">
        <div className={`p-3 rounded-xl ${isUnlocked ? tierClass : 'bg-muted text-muted-foreground'} shadow-sm`}>
          <Icon className="w-8 h-8" />
        </div>
        
        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between">
            <h3 className={`font-bold text-lg ${isUnlocked ? 'text-foreground' : 'text-muted-foreground'}`}>
              {achievement.title}
            </h3>
            {isUnlocked ? (
              <Badge variant="outline" className={`${tierClass} border`}>
                <Unlock className="w-3 h-3 mr-1" />
                Unlocked
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground border-muted-foreground/30">
                <Lock className="w-3 h-3 mr-1" />
                Locked
              </Badge>
            )}
          </div>
          
          <p className="text-sm text-muted-foreground leading-snug">
            {achievement.description}
          </p>
          
          {!isUnlocked && achievement.maxProgress > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Progress</span>
                <span>{achievement.progress} / {achievement.maxProgress}</span>
              </div>
              <Progress value={(achievement.progress / achievement.maxProgress) * 100} className="h-2" />
            </div>
          )}
          
          {isUnlocked && (
             <div className="pt-2 text-xs text-muted-foreground/60 flex items-center">
               <GraduationCap className="w-3 h-3 mr-1" />
               Unlocked on {new Date(achievement.unlockedAt).toLocaleDateString()}
             </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Achievements() {
  // In a real implementation, fetch from /api/achievements
  // const { data: achievements } = useQuery({ 
  //   queryKey: ['achievements'],
  //   queryFn: () => fetch('/api/achievements').then(r => r.json()) 
  // });
  
  // Using mock data for now as per plan
  const achievements = mockAchievements;

  const unlockedCount = achievements.filter(a => a.unlockedAt).length;
  const totalCount = achievements.length;
  const progressPercentage = totalCount > 0 ? (unlockedCount / totalCount) * 100 : 0;

  if (achievements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-center space-y-4 animate-fade-in">
        <div className="p-6 rounded-full bg-muted/30">
          <Trophy className="w-12 h-12 text-muted-foreground/50" />
        </div>
        <div className="space-y-2">
          <h3 className="text-xl font-semibold">No Achievements Yet</h3>
          <p className="text-muted-foreground max-w-sm">
            Start driving to earn your first accolades. Your journey to the Hall of Fame begins now.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-1 h-full animate-fade-in">
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center bg-card p-6 rounded-lg border shadow-sm">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Trophy className="w-8 h-8 text-yellow-500" />
            Hall of Fame
          </h1>
          <p className="text-muted-foreground">
            Track your progress across all simulators and disciplines.
          </p>
        </div>
        
        <div className="w-full md:w-64 space-y-2">
          <div className="flex justify-between text-sm font-medium">
            <span>Career Completion</span>
            <span>{Math.round(progressPercentage)}%</span>
          </div>
          <Progress value={progressPercentage} className="h-3" />
          <p className="text-xs text-muted-foreground text-right">
            {unlockedCount} of {totalCount} Unlocked
          </p>
        </div>
      </div>

      <Tabs defaultValue="all" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="all">All Achievements</TabsTrigger>
          <TabsTrigger value="predictions" className="flex items-center gap-1">
            <Target className="w-3 h-3" />
            Prediction Oracles
          </TabsTrigger>
          <TabsTrigger value="evolution" className="flex items-center gap-1">
            <History className="w-3 h-3" />
            Evolution Journey
          </TabsTrigger>
          <TabsTrigger value="unlocked">Unlocked</TabsTrigger>
          <TabsTrigger value="locked">Locked</TabsTrigger>
        </TabsList>

        <TabsContent value="all" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {achievements.map(achievement => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="predictions" className="space-y-4">
          <PredictionMilestones />
        </TabsContent>

        <TabsContent value="evolution" className="space-y-4">
          <EvolutionTimeline />
        </TabsContent>
        
        <TabsContent value="unlocked" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {achievements.filter(a => a.unlockedAt).map(achievement => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </div>
        </TabsContent>
        
        <TabsContent value="locked" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {achievements.filter(a => !a.unlockedAt).map(achievement => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

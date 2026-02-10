import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Progress } from "@core/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { 
  X, 
  TrendingUp, 
  Target, 
  Award, 
  BarChart3,
  Zap,
  CheckCircle2,
  Trophy,
  Medal,
  Star,
  Brain,
  Sparkles,
  ChevronRight,
  Infinity
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Radar, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  ResponsiveContainer 
} from 'recharts';
import DNAChart from './DNAChart';
import CornerMasteryHeatmap from './CornerMasteryHeatmap';
import { calculateDriverScore, getRatingLevel } from '@/utils/scoreCalculation';
import { ACHIEVEMENT_REGISTRY, calculateAchievementProgress } from '@/data/achievements';

const GAME_LABELS = {
  acevo: 'AC EVO',
  acc: 'ACC',
  pmr: 'PMR',
  lmu: 'LMU',
  iracing: 'iRacing',
  fusion: 'Fusion'
};

export default function DriverLogbook({ isOpen, onClose, sessions, activeGame }) {
  const [selectedGame, setSelectedGame] = useState('all');

  // Sync with active game when it changes
  useMemo(() => {
    if (activeGame && (selectedGame === 'all' || !GAME_LABELS[selectedGame])) {
       setSelectedGame(activeGame);
    }
  }, [activeGame, isOpen]);

  // Calculate metrics per game
  const gameMetrics = useMemo(() => {
    const metrics = {};
    const games = ['acevo', 'acc', 'pmr', 'lmu', 'iracing'];

    games.forEach(game => {
      const gameSessions = sessions.filter(s => s.game === game);
      if (gameSessions.length === 0) return;

      // Extract lap times
      const lapTimes = gameSessions
        .map(s => s.lap_time)
        .filter(Boolean)
        .map(time => {
          const parts = time.split(':');
          if (parts.length === 2) {
            return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
          }
          return parseFloat(time);
        })
        .filter(t => !isNaN(t));

      // Calculate consistency (standard deviation)
      const avgTime = lapTimes.length > 0 ? lapTimes.reduce((a, b) => a + b, 0) / lapTimes.length : 0;
      const variance = lapTimes.length > 1 
        ? lapTimes.reduce((sum, t) => sum + Math.pow(t - avgTime, 2), 0) / lapTimes.length 
        : 0;
      const stdDev = Math.sqrt(variance);
      const consistencyScore = Math.max(0, 100 - (stdDev * 10));

      // Calculate improvement trend
      const recentSessions = gameSessions.slice(0, 5);
      const olderSessions = gameSessions.slice(5, 10);
      const recentAvg = recentSessions.length > 0 
        ? recentSessions.filter(s => s.lap_time).length / recentSessions.length 
        : 0;
      const olderAvg = olderSessions.length > 0 
        ? olderSessions.filter(s => s.lap_time).length / olderSessions.length 
        : 0;
      const improvementTrend = recentAvg > olderAvg ? 100 : recentAvg === olderAvg ? 50 : 0;

      // Racecraft score (based on handling issues reported)
      const totalIssues = gameSessions.reduce((sum, s) => sum + (s.handling_issues?.length || 0), 0);
      const racecraftScore = Math.max(0, 100 - (totalIssues / gameSessions.length) * 5);

      // Setup knowledge (based on setup configs saved)
      const setupsCreated = gameSessions.reduce((sum, s) => sum + (s.setup_configurations?.length || 0), 0);
      const setupKnowledgeScore = Math.min(100, setupsCreated * 10);

      // Telemetry usage
      const telemetryUploads = gameSessions.filter(s => s.telemetry_session_id).length;
      const telemetryScore = Math.min(100, (telemetryUploads / gameSessions.length) * 100);

      const scoreResult = calculateDriverScore(gameSessions);

      metrics[game] = {
        sessions: gameSessions.length,
        consistency: Math.round(consistencyScore),
        improvement: Math.round(improvementTrend),
        racecraft: Math.round(racecraftScore),
        setupKnowledge: Math.round(setupKnowledgeScore),
        telemetryUsage: Math.round(telemetryScore),
        overall: scoreResult.overall,
        bestLap: lapTimes.length > 0 ? Math.min(...lapTimes) : null,
        avgLap: avgTime,
        tracks: [...new Set(gameSessions.map(s => s.track_name).filter(Boolean))].length,
        cars: [...new Set(gameSessions.map(s => s.car_name).filter(Boolean))].length,
        
        // Deep DNA Markers (Phase 7 standardized)
        dna: [
          { subject: 'Consistency', A: scoreResult.dna.consistency, fullMark: 100 },
          { subject: 'Safety', A: scoreResult.dna.safety, fullMark: 100 },
          { subject: 'Speed', A: scoreResult.dna.speed, fullMark: 100 },
          { subject: 'Racing Line', A: scoreResult.dna.racingLine, fullMark: 100 },
          { subject: 'Apex Control', A: scoreResult.dna.apexControl, fullMark: 100 },
          { subject: 'Brake Mastery', A: scoreResult.dna.brakeMastery, fullMark: 100 },
        ],
        rawDNA: scoreResult.dna,
        markers: [...new Set(gameSessions.flatMap(s => (s.markers?.markers || [])))],
      };
    });

    return metrics;
  }, [sessions]);

  // Calculate achievements
  const achievements = useMemo(() => {
    const list = [...ACHIEVEMENT_REGISTRY.global];
    
    // Add game-specific achievements
    if (selectedGame !== 'all' && ACHIEVEMENT_REGISTRY[selectedGame]) {
      list.push(...ACHIEVEMENT_REGISTRY[selectedGame]);
    } else if (selectedGame === 'all') {
      // If all, show Global + Fusion
      if (ACHIEVEMENT_REGISTRY.fusion) {
         list.push(...ACHIEVEMENT_REGISTRY.fusion);
      }
      
      const activeGameCode = activeGame || sessions[0]?.game;
      if (activeGameCode && ACHIEVEMENT_REGISTRY[activeGameCode]) {
         ACHIEVEMENT_REGISTRY[activeGameCode].forEach(a => {
           if (!list.find(ex => ex.id === a.id)) list.push(a);
         });
      }
    }

    return list.map(achievement => {
      const progress = calculateAchievementProgress(achievement, sessions, gameMetrics);
      
      // Find current tier
      const tiers = achievement.tiers;
      const currentTierIndex = [...tiers].reverse().findIndex(t => progress >= t.target);
      const currentTier = currentTierIndex !== -1 ? tiers[tiers.length - 1 - currentTierIndex] : null;
      const nextTier = currentTierIndex !== -1 && (tiers.length - 1 - currentTierIndex + 1) < tiers.length 
        ? tiers[tiers.length - 1 - currentTierIndex + 1] 
        : (currentTier ? null : tiers[0]);

      const unlocked = !!currentTier;
      const percent = nextTier 
        ? Math.min(100, (progress / nextTier.target) * 100) 
        : (unlocked ? 100 : 0);

      return {
        ...achievement,
        progress,
        currentTier,
        nextTier,
        unlocked,
        percent,
        gameOrigin: ACHIEVEMENT_REGISTRY.pmr.find(a => a.id === achievement.id) ? 'pmr' : 
                    ACHIEVEMENT_REGISTRY.acevo.find(a => a.id === achievement.id) ? 'acevo' : 
                    ACHIEVEMENT_REGISTRY.fusion?.find(a => a.id === achievement.id) ? 'fusion' : 'global'
      };
    });
  }, [sessions, gameMetrics, selectedGame]);

  const GAME_COLORS = {
    pmr: 'from-amber-500/10 to-amber-600/10 border-amber-500/30',
    acevo: 'from-purple-500/10 to-purple-600/10 border-purple-500/30',
    acc: 'from-red-500/10 to-red-600/10 border-red-500/30',
    global: 'from-white/20 to-white/10 border-white/20',
    fusion: 'from-fuchsia-500/10 to-fuchsia-600/10 border-fuchsia-500/30'
  };

  const formatTime = (seconds) => {
    if (!seconds) return '--:--.---';
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(3);
    return `${mins}:${secs.padStart(6, '0')}`;
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-400';
    if (score >= 60) return 'text-amber-400';
    return 'text-rose-400';
  };

  const getScoreLabel = (score) => {
    if (score >= 90) return 'Expert';
    if (score >= 75) return 'Advanced';
    if (score >= 60) return 'Intermediate';
    if (score >= 40) return 'Novice';
    return 'Beginner';
  };

  const filteredMetrics = selectedGame === 'all' 
    ? gameMetrics 
    : { [selectedGame]: gameMetrics[selectedGame] };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-4 md:inset-8 lg:inset-16 z-50 overflow-hidden"
          >
            <Card className="h-full bg-white/5 border-white/10 flex flex-col">
              <CardHeader className="border-b border-white/10 flex-shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg">
                      <Trophy className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-xl text-white">Driver Logbook</CardTitle>
                      <p className="text-white/60 text-sm mt-1">Track your performance metrics and achievements</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    className="text-white/80 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="flex-1 overflow-auto p-6">
                <Tabs defaultValue="metrics" className="space-y-6">
                  <TabsList className="bg-white/10 border border-white/15">
                    <TabsTrigger value="metrics" className="data-[state=active]:bg-purple-500/20">
                      <BarChart3 className="w-4 h-4 mr-2" />
                      Performance Metrics
                    </TabsTrigger>
                    <TabsTrigger value="achievements" className="data-[state=active]:bg-purple-500/20">
                      <Award className="w-4 h-4 mr-2" />
                      Achievements
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="metrics" className="space-y-6">
                    {/* Game Filter */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button
                        variant={selectedGame === 'all' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setSelectedGame('all')}
                        className={selectedGame === 'all' ? 'bg-purple-500 hover:bg-purple-600' : ''}
                      >
                        All Games
                      </Button>
                      {Object.keys(gameMetrics).map(game => (
                        <Button
                          key={game}
                          variant={selectedGame === game ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setSelectedGame(game)}
                          className={selectedGame === game ? 'bg-purple-500 hover:bg-purple-600' : ''}
                        >
                          {GAME_LABELS[game]}
                        </Button>
                      ))}
                    </div>

                    {/* Metrics Grid */}
                    {Object.entries(filteredMetrics).map(([game, metrics]) => (
                      <Card key={game} className="bg-white/10 border-white/15">
                        <CardHeader className="pb-4">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-lg text-white flex items-center gap-2">
                              {GAME_LABELS[game]}
                              <Badge className={`${getScoreColor(metrics.overall)} bg-white/5 border-white/15`}>
                                {getScoreLabel(metrics.overall)} • {metrics.overall}/600
                              </Badge>
                            </CardTitle>
                            <div className="text-sm text-white/80">
                              {metrics.sessions} sessions • {metrics.tracks} tracks • {metrics.cars} cars
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          {/* Overall Progress */}
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-white/80">Overall Proficiency</span>
                              <span className={`font-bold ${getScoreColor(metrics.overall)}`}>
                                {metrics.overall}%
                              </span>
                            </div>
                            <Progress value={(metrics.overall / 600) * 100} className="h-3 bg-white/5" />
                          </div>

                          {/* Individual Metrics */}
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* DNA Radar Chart */}
                            <div className="bg-white/5/50 rounded-xl p-4 border border-white/15/50">
                               <h4 className="text-xs font-bold text-white/60 uppercase tracking-widest mb-4 flex items-center gap-2">
                                 <Brain className="w-3.5 h-3.5" /> Performance DNA
                               </h4>
                               <DNAChart 
                                 dna={metrics.rawDNA} 
                                 sessions={sessions.filter(s => s.game === game)}
                                 noWrapper={true}
                                 className="bg-transparent border-none shadow-none"
                               />
                               <div className="mt-8 border-t border-white/10/50 pt-8">
                                  <CornerMasteryHeatmap 
                                    sectorDNA={metrics.sectorDNA} 
                                    trackMastery={metrics.trackMastery}
                                    sectorTrends={metrics.sectorTrends}
                                    className="bg-black/30 border-white/10/30 shadow-inner"
                                  />
                               </div>
                            </div>

                            <div className="space-y-6">
                               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between text-sm">
                                      <span className="text-white/80">Consistency</span>
                                      <span className={`font-bold ${getScoreColor(metrics.consistency)}`}>
                                        {metrics.consistency}%
                                      </span>
                                    </div>
                                    <Progress value={metrics.consistency} className="h-2 bg-white/5" />
                                  </div>

                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between text-sm">
                                      <span className="text-white/80">Safety</span>
                                      <span className={`font-bold ${getScoreColor(metrics.rawDNA.safety)}`}>
                                        {metrics.rawDNA.safety}%
                                      </span>
                                    </div>
                                    <Progress value={metrics.rawDNA.safety} className="h-2 bg-white/5" />
                                  </div>

                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between text-sm">
                                      <span className="text-white/80">Racing Line</span>
                                      <span className={`font-bold ${getScoreColor(metrics.rawDNA.racingLine)}`}>
                                        {metrics.rawDNA.racingLine}%
                                      </span>
                                    </div>
                                    <Progress value={metrics.rawDNA.racingLine} className="h-2 bg-white/5" />
                                  </div>

                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between text-sm">
                                      <span className="text-white/80">Brake Mastery</span>
                                      <span className={`font-bold ${getScoreColor(metrics.rawDNA.brakeMastery)}`}>
                                        {metrics.rawDNA.brakeMastery}%
                                      </span>
                                    </div>
                                    <Progress value={metrics.rawDNA.brakeMastery} className="h-2 bg-white/5" />
                                  </div>
                               </div>

                               {/* Technique Markers */}
                               <div className="pt-4 border-t border-white/15/50">
                                  <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest mb-3 flex items-center gap-2">
                                     <Sparkles className="w-3 h-3" /> Technique Markers
                                  </h4>
                                  <div className="flex flex-wrap gap-2">
                                     {metrics.markers.length > 0 ? metrics.markers.map(marker => (
                                        <Badge key={marker} variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/20 text-[10px] py-1 px-2">
                                           {marker}
                                        </Badge>
                                     )) : (
                                        <span className="text-xs text-white/40 italic">No advanced markers earned yet</span>
                                     )}
                                  </div>
                               </div>
                            </div>
                          </div>

                          {/* Best Lap */}
                          {metrics.bestLap && (
                            <div className="pt-4 border-t border-white/15">
                              <div className="flex items-center justify-between">
                                <span className="text-white/80 text-sm">Personal Best Lap</span>
                                <span className="text-green-400 font-mono font-bold">
                                  {formatTime(metrics.bestLap)}
                                </span>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}

                    {Object.keys(filteredMetrics).length === 0 && (
                      <div className="text-center py-12">
                        <BarChart3 className="w-16 h-16 text-white/30 mx-auto mb-4" />
                        <p className="text-white/60">No metrics available for this game yet.</p>
                        <p className="text-white/40 text-sm mt-2">Complete some sessions to see your performance data.</p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="achievements" className="space-y-4">
                    {/* Game Filter (Synced with Metrics) */}
                    <div className="flex items-center justify-between bg-white/10/20 p-4 rounded-xl border border-white/10/50">
                       <div className="flex items-center gap-3">
                          <Trophy className="w-5 h-5 text-purple-400" />
                          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                             {selectedGame === 'all' ? 'Universal Milestones' : `${GAME_LABELS[selectedGame]} Achievements`}
                          </h3>
                       </div>
                       <div className="flex items-center gap-2">
                          <Button 
                             variant="ghost" 
                             size="sm" 
                             className={`text-[10px] ${selectedGame === 'all' ? 'bg-white/10 text-white' : 'text-white/60'}`}
                             onClick={() => setSelectedGame('all')}
                          >
                             ALL
                          </Button>
                          {Object.keys(gameMetrics).map(game => (
                             <Button 
                                key={game}
                                variant="ghost" 
                                size="sm" 
                                className={`text-[10px] uppercase ${selectedGame === game ? 'bg-purple-500/20 text-purple-400' : 'text-white/60'}`}
                                onClick={() => setSelectedGame(game)}
                             >
                                {game}
                             </Button>
                          ))}
                       </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {achievements.map((achievement) => {
                        const Icon = achievement.icon;
                        const theme = GAME_COLORS[achievement.gameOrigin] || GAME_COLORS.global;
                        
                        return (
                          <Card
                            key={achievement.id}
                            className={`${
                              achievement.unlocked
                                ? `bg-gradient-to-br ${theme}`
                                : 'bg-white/5/30 border-white/10/50 opacity-60'
                            }`}
                          >
                            <CardContent className="py-4">
                              <div className="flex items-start gap-4">
                                <div
                                  className={`p-3 rounded-lg flex-shrink-0 ${
                                    achievement.unlocked
                                      ? 'bg-white/5 border-white/15/50'
                                      : 'bg-white/10'
                                  }`}
                                >
                                  <Icon className={`w-6 h-6 ${achievement.unlocked ? achievement.color : 'text-white/40'}`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <h4 className={`text-sm font-bold truncate ${achievement.unlocked ? 'text-white' : 'text-white/40'}`}>
                                          {achievement.name}
                                        </h4>
                                        {achievement.currentTier && (
                                          <Badge variant="outline" className={`text-[9px] px-1.5 py-0 border-white/15 bg-white/5 h-4 ${
                                            achievement.currentTier.level === 'Gold' ? 'text-yellow-400' :
                                            achievement.currentTier.level === 'Silver' ? 'text-white' :
                                            'text-orange-400'
                                          }`}>
                                            {achievement.currentTier.level}
                                          </Badge>
                                        )}
                                      </div>
                                      <p className="text-[10px] text-white/60 mt-0.5 line-clamp-1">{achievement.desc}</p>
                                    </div>
                                    {achievement.unlocked && achievement.percent === 100 && !achievement.nextTier && (
                                      <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
                                    )}
                                  </div>

                                  {/* Progression Bar */}
                                  <div className="mt-3 space-y-1">
                                    <div className="flex justify-between text-[9px]">
                                      <span className="text-white/60 uppercase font-bold tracking-tighter">
                                        {achievement.nextTier ? `Next: ${achievement.nextTier.level}` : 'Champion'}
                                      </span>
                                      <span className="text-white/80 font-mono">
                                        {Math.round(achievement.progress)} / {achievement.nextTier?.target || achievement.currentTier?.target}
                                      </span>
                                    </div>
                                    <div className="h-1 bg-black rounded-full overflow-hidden border border-white/10/30">
                                      <motion.div 
                                        initial={{ width: 0 }}
                                        animate={{ width: `${achievement.percent}%` }}
                                        className={`h-full bg-gradient-to-r ${achievement.unlocked ? 'from-purple-500 to-indigo-400' : 'from-white/30 to-white/20'}`}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>

                    {/* Achievement Stats */}
                    <Card className="bg-white/10 border-white/15">
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <span className="text-white/80">Achievements Unlocked</span>
                          <span className="text-white font-bold text-lg">
                            {achievements.filter(a => a.unlocked).length} / {achievements.length}
                          </span>
                        </div>
                        <Progress
                          value={(achievements.filter(a => a.unlocked).length / achievements.length) * 100}
                          className="h-2 bg-white/5 mt-3"
                        />
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
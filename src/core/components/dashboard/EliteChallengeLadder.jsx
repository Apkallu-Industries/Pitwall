import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Progress } from "@core/components/ui/progress";
import { Trophy, Target, Zap, ChevronRight, Award, Star } from 'lucide-react';
import { motion } from 'framer-motion';
import { PMR_CHALLENGES, normalizeKey } from '@/data/pmrChallenges';

export default function EliteChallengeLadder({ sessions, activeGame }) {
  const isPmr = activeGame === 'pmr';

  const challengeStats = useMemo(() => {
    if (!sessions) return [];

    // Group PBs by Car|Track
    const pbs = {};
    sessions.forEach(s => {
      if (s.game !== 'pmr' || !s.lap_time) return;
      
      const car = normalizeKey(s.car_name);
      const track = normalizeKey(s.track_name);
      const key = `${car}|${track}`;
      
      const time = typeof s.lap_time === 'string' && s.lap_time.includes(':') 
        ? parseFloat(s.lap_time.split(':')[0]) * 60 + parseFloat(s.lap_time.split(':')[1])
        : parseFloat(s.lap_time);

      if (!pbs[key] || time < pbs[key]) {
        pbs[key] = time;
      }
    });

    // Map challenges with PB info
    return Object.entries(PMR_CHALLENGES)
      .filter(([key]) => key.includes('|')) // Only factory driver challenges for the ladder
      .map(([key, challenge]) => {
        const pb = pbs[key];
        const percentToChallenge = pb ? Math.min(100, (challenge.challengeTarget / pb) * 100) : 0;
        const percentToElite = pb ? Math.min(100, (challenge.eliteTarget / pb) * 100) : 0;
        
        let status = 'locked';
        if (pb <= challenge.eliteTarget) status = 'elite';
        else if (pb <= challenge.challengeTarget) status = 'completed';
        else if (pb) status = 'attempted';

        return {
          ...challenge,
          key,
          pb,
          status,
          percent: status === 'elite' ? 100 : (status === 'completed' ? 75 + (percentToElite * 0.25) : percentToChallenge * 0.75)
        };
      })
      .sort((a, b) => {
        // Sort by status priority: elite > completed > attempted > locked
        const priority = { elite: 0, completed: 1, attempted: 2, locked: 3 };
        return priority[a.status] - priority[b.status];
      });
  }, [sessions]);

  if (!isPmr) {
    return (
      <Card className="bg-white/5/50 border-white/10 opacity-50 grayscale">
         <CardContent className="py-12 text-center space-y-3">
            <Target className="w-12 h-12 text-white/30 mx-auto" />
            <h3 className="text-white/60 font-bold uppercase tracking-widest text-sm">Elite Ladder Locked</h3>
            <p className="text-white/40 text-xs max-w-[200px] mx-auto">
               Engage Project Motor Racing telemetry to unlock factory driver challenges.
            </p>
         </CardContent>
      </Card>
    );
  }

  const formatTime = (seconds) => {
    if (!seconds) return '--:--.---';
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(3);
    return `${mins}:${secs.padStart(6, '0')}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-2">
         <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h3 className="text-lg font-bold text-white tracking-tight">PMR Factory Ladder</h3>
         </div>
         <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20 text-[10px]">
            {challengeStats.filter(c => c.status === 'elite').length} / {challengeStats.length} ELITE
         </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {challengeStats.slice(0, 6).map((challenge, idx) => (
          <motion.div
            key={challenge.key}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.05 }}
          >
            <Card className={`overflow-hidden border-white/10 transition-all duration-300 ${
              challenge.status === 'elite' ? 'bg-amber-500/5 border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.1)]' :
              challenge.status === 'completed' ? 'bg-white/10/80' : 'bg-white/5/40 opacity-70'
            }`}>
              <CardContent className="p-0">
                <div className="flex items-center">
                   {/* Status Indicator Bar */}
                   <div className={`w-1.5 self-stretch ${
                      challenge.status === 'elite' ? 'bg-amber-500' :
                      challenge.status === 'completed' ? 'bg-green-500' :
                      challenge.status === 'attempted' ? 'bg-blue-500' : 'bg-white/10'
                   }`} />

                   <div className="flex-1 p-4">
                      <div className="flex items-start justify-between">
                         <div>
                            <h4 className="text-sm font-bold text-white flex items-center gap-2">
                               {challenge.name}
                               {challenge.status === 'elite' && <Award className="w-3.5 h-3.5 text-amber-400" />}
                            </h4>
                            <p className="text-[10px] text-white/60 mt-0.5 uppercase tracking-wider">
                               {challenge.key.replace('|', ' • ').replace(/_/g, ' ')}
                            </p>
                         </div>
                         <div className="text-right">
                            <div className={`text-xs font-mono font-bold ${
                               challenge.status === 'elite' ? 'text-amber-400' : 
                               challenge.status === 'completed' ? 'text-green-400' : 'text-white/80'
                            }`}>
                               {formatTime(challenge.pb)}
                            </div>
                            <div className="text-[9px] text-white/40 font-medium">
                               Record: {formatTime(challenge.eliteTarget)}
                            </div>
                         </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-3 space-y-1.5">
                         <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-tighter text-white/60">
                            <span>Challenge: {formatTime(challenge.challengeTarget)}</span>
                            <span>Elite: {formatTime(challenge.eliteTarget)}</span>
                         </div>
                         <div className="relative h-1.5 bg-black rounded-full overflow-hidden">
                            <motion.div 
                               initial={{ width: 0 }}
                               animate={{ width: `${challenge.percent}%` }}
                               className={`h-full bg-gradient-to-r ${
                                  challenge.status === 'elite' ? 'from-amber-600 to-amber-400' :
                                  challenge.status === 'completed' ? 'from-green-600 to-green-400' :
                                  'from-blue-600 to-blue-400'
                               }`}
                            />
                            {/* Target Notches */}
                            <div className="absolute top-0 left-3/4 w-0.5 h-full bg-white/30/50" />
                         </div>
                      </div>
                   </div>
                   
                   <div className="px-3 border-l border-white/10/50">
                      <ChevronRight className="w-4 h-4 text-white/30" />
                   </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <button className="w-full py-2 text-[10px] font-bold text-white/60 uppercase tracking-widest hover:text-white transition-colors">
         View All 17 Challenges
      </button>
    </div>
  );
}

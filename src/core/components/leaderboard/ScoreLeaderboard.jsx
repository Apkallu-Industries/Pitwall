import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Trophy, Medal, Award, TrendingUp, Target, Zap, User } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/api/apiClient';

const GAME_COLORS = {
  acevo: '#ef4444',
  acc: '#3b82f6',
  pmr: '#8b5cf6',
  lmu: '#f59e0b',
  iracing: '#06b6d4',
  rennsport: '#10b981'
};

const GAME_NAMES = {
  acevo: 'AC EVO',
  acc: 'ACC',
  pmr: 'PMR',
  lmu: 'LMU',
  iracing: 'iRacing',
  rennsport: 'Rennsport'
};

export default function ScoreLeaderboard() {
  const [selectedGame, setSelectedGame] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedTrack, setSelectedTrack] = useState('all');

  const { data: user } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => apiClient.auth.me(),
  });

  const { data: allSessions = [], isLoading } = useQuery({
    queryKey: ['allSessionsForScores'],
    queryFn: () => apiClient.entities.SetupSession.list('-created_date', 1000),
  });

  // Calculate driver scores from sessions
  const driverScores = useMemo(() => {
    if (!allSessions.length) return [];

    const userScores = {};

    allSessions.forEach(session => {
      const key = `${session.created_by}_${session.game}`;
      
      if (!userScores[key]) {
        userScores[key] = {
          email: session.created_by,
          game: session.game,
          sessions: [],
          car_classes: new Set(),
          tracks: new Set()
        };
      }

      userScores[key].sessions.push(session);
      if (session.car_name) {
        const carClass = session.car_name.includes('GT3') ? 'GT3' : 
                        session.car_name.includes('GT4') ? 'GT4' :
                        session.car_name.includes('LMP') ? 'LMP2' :
                        session.car_name.includes('Formula') ? 'Formula' : 'Other';
        userScores[key].car_classes.add(carClass);
      }
      if (session.track_name) {
        userScores[key].tracks.add(session.track_name);
      }
    });

    return Object.values(userScores).map(userData => {
      const sessions = userData.sessions;
      
      // Calculate scores
      const lapTimes = sessions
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

      const avgTime = lapTimes.length > 0 ? lapTimes.reduce((a, b) => a + b, 0) / lapTimes.length : 0;
      const variance = lapTimes.length > 1 
        ? lapTimes.reduce((sum, t) => sum + Math.pow(t - avgTime, 2), 0) / lapTimes.length 
        : 0;
      const stdDev = Math.sqrt(variance);
      const consistencyScore = Math.max(0, 100 - (stdDev * 10));

      const recentSessions = sessions.slice(0, 5);
      const olderSessions = sessions.slice(5, 10);
      const recentAvg = recentSessions.length > 0 
        ? recentSessions.filter(s => s.lap_time).length / recentSessions.length 
        : 0;
      const olderAvg = olderSessions.length > 0 
        ? olderSessions.filter(s => s.lap_time).length / olderSessions.length 
        : 0;
      const improvementScore = recentAvg > olderAvg ? 100 : recentAvg === olderAvg ? 50 : 0;

      const totalIssues = sessions.reduce((sum, s) => sum + (s.handling_issues?.length || 0), 0);
      const racecraftScore = Math.max(0, 100 - (totalIssues / sessions.length) * 5);

      const setupsCreated = sessions.reduce((sum, s) => sum + (s.setup_configurations?.length || 0), 0);
      const setupKnowledgeScore = Math.min(100, setupsCreated * 10);

      const telemetryUploads = sessions.filter(s => s.telemetry_session_id).length;
      const telemetryScore = Math.min(100, (telemetryUploads / sessions.length) * 100);

      const paceScore = Math.min(100, sessions.length * 5);

      const overallScore = (
        consistencyScore * 0.25 +
        improvementScore * 0.2 +
        racecraftScore * 0.2 +
        paceScore * 0.15 +
        setupKnowledgeScore * 0.1 +
        telemetryScore * 0.1
      );

      return {
        email: userData.email,
        game: userData.game,
        overall_score: Math.round(overallScore),
        consistency_score: Math.round(consistencyScore),
        pace_score: Math.round(paceScore),
        racecraft_score: Math.round(racecraftScore),
        improvement_score: Math.round(improvementScore),
        total_sessions: sessions.length,
        car_classes: Array.from(userData.car_classes),
        tracks: Array.from(userData.tracks),
        best_lap_time: lapTimes.length > 0 ? Math.min(...lapTimes) : null
      };
    });
  }, [allSessions]);

  // Filter scores
  const filteredScores = useMemo(() => {
    let scores = [...driverScores];

    if (selectedGame !== 'all') {
      scores = scores.filter(s => s.game === selectedGame);
    }

    if (selectedClass !== 'all') {
      scores = scores.filter(s => s.car_classes.includes(selectedClass));
    }

    if (selectedTrack !== 'all') {
      scores = scores.filter(s => s.tracks.includes(selectedTrack));
    }

    return scores.sort((a, b) => b.overall_score - a.overall_score).slice(0, 100);
  }, [driverScores, selectedGame, selectedClass, selectedTrack]);

  // Get unique options
  const uniqueClasses = useMemo(() => {
    const classes = new Set();
    driverScores.forEach(s => s.car_classes.forEach(c => classes.add(c)));
    return Array.from(classes);
  }, [driverScores]);

  const uniqueTracks = useMemo(() => {
    const tracks = new Set();
    driverScores.forEach(s => s.tracks.forEach(t => tracks.add(t)));
    return Array.from(tracks);
  }, [driverScores]);

  const userRank = useMemo(() => {
    const index = filteredScores.findIndex(s => s.email === user?.email);
    return index >= 0 ? index + 1 : null;
  }, [filteredScores, user]);

  const userScore = useMemo(() => {
    return filteredScores.find(s => s.email === user?.email);
  }, [filteredScores, user]);

  const getRankIcon = (rank) => {
    if (rank === 1) return <Trophy className="w-5 h-5 text-yellow-400" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-white/80" />;
    if (rank === 3) return <Award className="w-5 h-5 text-amber-600" />;
    return null;
  };

  const formatTime = (seconds) => {
    if (!seconds) return 'N/A';
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(3);
    return `${mins}:${secs.padStart(6, '0')}`;
  };

  if (isLoading) {
    return (
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="py-12 text-center">
          <p className="text-white/60">Loading leaderboard...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Header */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-purple-900/20 to-purple-900/10 border-purple-500/30">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <Trophy className="w-8 h-8 text-purple-400" />
              <div>
                <p className="text-white/60 text-xs">Total Drivers</p>
                <p className="text-white text-2xl font-bold">{driverScores.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {userRank && (
          <Card className="bg-gradient-to-br from-cyan-900/20 to-cyan-900/10 border-cyan-500/30">
            <CardContent className="py-4">
              <div className="flex items-center gap-3">
                <Target className="w-8 h-8 text-cyan-400" />
                <div>
                  <p className="text-white/60 text-xs">Your Rank</p>
                  <p className="text-white text-2xl font-bold">#{userRank}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {userScore && (
          <>
            <Card className="bg-gradient-to-br from-green-900/20 to-green-900/10 border-green-500/30">
              <CardContent className="py-4">
                <div className="flex items-center gap-3">
                  <Zap className="w-8 h-8 text-green-400" />
                  <div>
                    <p className="text-white/60 text-xs">Your Score</p>
                    <p className="text-white text-2xl font-bold">{userScore.overall_score}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-amber-900/20 to-amber-900/10 border-amber-500/30">
              <CardContent className="py-4">
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-8 h-8 text-amber-400" />
                  <div>
                    <p className="text-white/60 text-xs">Sessions</p>
                    <p className="text-white text-2xl font-bold">{userScore.total_sessions}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Filters */}
      <Card className="bg-white/5/50 border-white/10">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-purple-500" />
            Driver Score Leaderboard
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-white/80 text-sm">Game</label>
              <Select value={selectedGame} onValueChange={setSelectedGame}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15">
                  <SelectItem value="all">All Games</SelectItem>
                  <SelectItem value="acevo">AC EVO</SelectItem>
                  <SelectItem value="acc">ACC</SelectItem>
                  <SelectItem value="pmr">PMR</SelectItem>
                  <SelectItem value="lmu">LMU</SelectItem>
                  <SelectItem value="iracing">iRacing</SelectItem>
                  <SelectItem value="rennsport">Rennsport</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-white/80 text-sm">Car Class</label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
                  <SelectItem value="all">All Classes</SelectItem>
                  {uniqueClasses.map(c => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-white/80 text-sm">Track</label>
              <Select value={selectedTrack} onValueChange={setSelectedTrack}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
                  <SelectItem value="all">All Tracks</SelectItem>
                  {uniqueTracks.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Leaderboard Table */}
      <Card className="bg-white/5/50 border-white/10">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-white/10 bg-white/5/50">
                <tr>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Rank</th>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Driver</th>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Game</th>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Score</th>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Consistency</th>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Pace</th>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Racecraft</th>
                  <th className="text-left py-3 px-4 text-white/80 text-sm font-medium">Sessions</th>
                </tr>
              </thead>
              <tbody>
                {filteredScores.map((score, index) => {
                  const rank = index + 1;
                  const isCurrentUser = score.email === user?.email;

                  return (
                    <tr 
                      key={`${score.email}-${score.game}`}
                      className={`border-b border-white/10/50 hover:bg-white/10/30 transition-colors ${isCurrentUser ? 'bg-purple-500/10' : ''}`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {getRankIcon(rank)}
                          <span className={`font-mono ${rank <= 3 ? 'text-white font-bold' : 'text-white/80'}`}>
                            #{rank}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {isCurrentUser && <User className="w-4 h-4 text-purple-400" />}
                          <span className="text-white text-sm">{score.email.split('@')[0]}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge 
                          className="text-xs"
                          style={{ 
                            backgroundColor: `${GAME_COLORS[score.game]}20`,
                            color: GAME_COLORS[score.game],
                            borderColor: `${GAME_COLORS[score.game]}30`
                          }}
                        >
                          {GAME_NAMES[score.game]}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-white font-bold text-lg">{score.overall_score}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-white/80 text-sm">{score.consistency_score}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-white/80 text-sm">{score.pace_score}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-white/80 text-sm">{score.racecraft_score}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-white/80 text-sm">{score.total_sessions}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredScores.length === 0 && (
            <div className="py-12 text-center">
              <Trophy className="w-12 h-12 text-white/30 mx-auto mb-3" />
              <p className="text-white/60">No drivers found with these filters</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
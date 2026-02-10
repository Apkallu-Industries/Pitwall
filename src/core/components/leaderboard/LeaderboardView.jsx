import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@core/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Trophy, Medal, Crown, Target, Users, Globe, Clock, Car, MapPin, Filter, Award } from 'lucide-react';
import { apiClient } from '@/api/apiClient';
import { useQuery } from '@tanstack/react-query';
import ScoreLeaderboard from './ScoreLeaderboard';

const GAME_COLORS = {
  acc: 'purple',
  acevo: 'rose',
  lmu: 'cyan',
  pmr: 'amber',
  iracing: 'emerald',
  rennsport: 'green'
};

export default function LeaderboardView() {
  const [selectedGame, setSelectedGame] = useState('acevo');
  const [selectedTrack, setSelectedTrack] = useState('all');
  const [selectedCar, setSelectedCar] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedDriver, setSelectedDriver] = useState('all');
  const [selectedSession, setSelectedSession] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('lap_time'); // lap_time, created_date
  const [viewMode, setViewMode] = useState('global'); // global or friends
  const [user, setUser] = useState(null);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const currentUser = await apiClient.auth.me();
      setUser(currentUser);
    } catch (error) {
      // Not logged in
    }
  };

  // Build query filters
  const buildQuery = () => {
    const query = { game: selectedGame };
    if (selectedTrack !== 'all') query.track_name = selectedTrack;
    if (selectedCar !== 'all') query.car_name = selectedCar;
    if (selectedClass !== 'all') query.car_class = selectedClass;
    if (selectedDriver !== 'all') query.created_by = selectedDriver;
    if (selectedSession !== 'all') query.session_type = selectedSession;
    return query;
  };

  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['leaderboard', selectedGame, selectedTrack, selectedCar, selectedClass, selectedDriver, selectedSession, dateFrom, dateTo, sortBy, viewMode],
    queryFn: async () => {
      const sortField = sortBy === 'created_date' ? '-created_date' : 'lap_time_ms';
      const records = await apiClient.entities.Leaderboard.filter(buildQuery(), sortField, 500);
      
      // Apply date filters
      let filtered = records;
      if (dateFrom) {
        const fromDate = new Date(dateFrom).getTime();
        filtered = filtered.filter(r => new Date(r.created_date).getTime() >= fromDate);
      }
      if (dateTo) {
        const toDate = new Date(dateTo).getTime() + 86400000; // End of day
        filtered = filtered.filter(r => new Date(r.created_date).getTime() <= toDate);
      }
      
      // Group by user and track/car combo to get best times
      const bestTimes = new Map();
      filtered.forEach(record => {
        const key = `${record.created_by}_${record.track_name}_${record.car_name}`;
        if (!bestTimes.has(key) || record.lap_time_ms < bestTimes.get(key).lap_time_ms) {
          bestTimes.set(key, record);
        }
      });
      
      const result = Array.from(bestTimes.values());
      
      // Sort based on selected option
      if (sortBy === 'lap_time') {
        result.sort((a, b) => a.lap_time_ms - b.lap_time_ms);
      } else if (sortBy === 'created_date') {
        result.sort((a, b) => new Date(b.created_date).getTime() - new Date(a.created_date).getTime());
      }
      
      return result;
    }
  });

  // Get unique tracks and cars for filters
  const { data: allEntries = [] } = useQuery({
    queryKey: ['leaderboard_all', selectedGame],
    queryFn: () => apiClient.entities.Leaderboard.filter({ game: selectedGame }, '-created_date', 500),
  });

  const availableTracks = [...new Set(allEntries.map(e => e.track_name))].sort();
  const availableCars = [...new Set(allEntries.map(e => e.car_name))].sort();
  const availableClasses = [...new Set(allEntries.map(e => e.car_class).filter(Boolean))].sort();
  const availableDrivers = [...new Set(allEntries.map(e => e.created_by))].sort();
  const availableSessions = [...new Set(allEntries.map(e => e.session_type).filter(Boolean))].sort();

  // Get personal bests
  const { data: personalBests = [] } = useQuery({
    queryKey: ['personal_bests', selectedGame, user?.email],
    queryFn: async () => {
      if (!user) return [];
      const records = await apiClient.entities.Leaderboard.filter(
        { game: selectedGame, created_by: user.email },
        'lap_time_ms',
        50
      );
      
      const bests = new Map();
      records.forEach(record => {
        const key = `${record.track_name}_${record.car_name}`;
        if (!bests.has(key) || record.lap_time_ms < bests.get(key).lap_time_ms) {
          bests.set(key, record);
        }
      });
      
      return Array.from(bests.values());
    },
    enabled: !!user
  });

  const getRankIcon = (rank) => {
    if (rank === 1) return <Crown className="w-5 h-5 text-yellow-400" />;
    if (rank === 2) return <Medal className="w-5 h-5 text-gray-400" />;
    if (rank === 3) return <Medal className="w-5 h-5 text-amber-600" />;
    return <span className="text-white/60 font-mono text-sm">#{rank}</span>;
  };

  const getPersonalRank = (trackName, carName) => {
    const filtered = entries.filter(e => e.track_name === trackName && e.car_name === carName);
    const userEntry = filtered.find(e => e.created_by === user?.email);
    if (!userEntry) return null;
    return filtered.findIndex(e => e.created_by === user?.email) + 1;
  };

  const color = GAME_COLORS[selectedGame] || 'rose';

  return (
    <Tabs defaultValue="laptimes" className="space-y-6">
      <TabsList className="bg-white/5/50 border border-white/10">
        <TabsTrigger value="laptimes" className="data-[state=active]:bg-rose-500/20 data-[state=active]:text-rose-400 flex items-center gap-2">
          <Clock className="w-4 h-4" />
          Lap Times
        </TabsTrigger>
        <TabsTrigger value="scores" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-400 flex items-center gap-2">
          <Award className="w-4 h-4" />
          Driver Scores
        </TabsTrigger>
      </TabsList>

      <TabsContent value="laptimes" className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-white/5/50 border-white/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Trophy className="w-8 h-8 text-yellow-400" />
              <div>
                <p className="text-white/60 text-xs">Total Entries</p>
                <p className="text-2xl font-bold text-white">{entries.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-white/5/50 border-white/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Target className="w-8 h-8 text-cyan-400" />
              <div>
                <p className="text-white/60 text-xs">Your Best Times</p>
                <p className="text-2xl font-bold text-white">{personalBests.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/5/50 border-white/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <MapPin className={`w-8 h-8 text-${color}-400`} />
              <div>
                <p className="text-white/60 text-xs">Tracks</p>
                <p className="text-2xl font-bold text-white">{availableTracks.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/5/50 border-white/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Car className={`w-8 h-8 text-${color}-400`} />
              <div>
                <p className="text-white/60 text-xs">Cars</p>
                <p className="text-2xl font-bold text-white">{availableCars.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Filter className={`w-5 h-5 text-${color}-500`} />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Game</Label>
              <Select value={selectedGame} onValueChange={setSelectedGame}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15">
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
              <Label className="text-white/80 text-sm">Track</Label>
              <Select value={selectedTrack} onValueChange={setSelectedTrack}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
                  <SelectItem value="all">All Tracks</SelectItem>
                  {availableTracks.map(track => (
                    <SelectItem key={track} value={track}>{track}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Car</Label>
              <Select value={selectedCar} onValueChange={setSelectedCar}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
                  <SelectItem value="all">All Cars</SelectItem>
                  {availableCars.map(car => (
                    <SelectItem key={car} value={car}>{car}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Class</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15">
                  <SelectItem value="all">All Classes</SelectItem>
                  {availableClasses.map(cls => (
                    <SelectItem key={cls} value={cls}>{cls}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Driver</Label>
              <Select value={selectedDriver} onValueChange={setSelectedDriver}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
                  <SelectItem value="all">All Drivers</SelectItem>
                  {availableDrivers.map(driver => (
                    <SelectItem key={driver} value={driver}>
                      {driver.split('@')[0]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Session Type</Label>
              <Select value={selectedSession} onValueChange={setSelectedSession}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15">
                  <SelectItem value="all">All Sessions</SelectItem>
                  {availableSessions.map(session => (
                    <SelectItem key={session} value={session}>
                      {session.charAt(0).toUpperCase() + session.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Date From</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-white/10 border-white/15 text-white"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-white/80 text-sm">Date To</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-white/10 border-white/15 text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="space-y-2 flex-1">
              <Label className="text-white/80 text-sm">Sort By</Label>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="bg-white/10 border-white/15 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white/10 border-white/15">
                  <SelectItem value="lap_time">Fastest Lap Time</SelectItem>
                  <SelectItem value="created_date">Most Recent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => {
                setSelectedTrack('all');
                setSelectedCar('all');
                setSelectedClass('all');
                setSelectedDriver('all');
                setSelectedSession('all');
                setDateFrom('');
                setDateTo('');
                setSortBy('lap_time');
              }}
              variant="outline"
              className="mt-6"
            >
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Leaderboard Table */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <Trophy className={`w-5 h-5 text-${color}-500`} />
              Leaderboard
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={viewMode === 'global' ? 'default' : 'outline'}
                onClick={() => setViewMode('global')}
                className={viewMode === 'global' ? `bg-${color}-600` : ''}
              >
                <Globe className="w-4 h-4 mr-2" />
                Global
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'friends' ? 'default' : 'outline'}
                onClick={() => setViewMode('friends')}
                className={viewMode === 'friends' ? `bg-${color}-600` : ''}
                disabled
              >
                <Users className="w-4 h-4 mr-2" />
                Friends
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12">
              <p className="text-white/60">Loading leaderboard...</p>
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-12">
              <Trophy className="w-16 h-16 text-white/30 mx-auto mb-4" />
              <p className="text-white/80 font-medium mb-2">No entries yet</p>
              <p className="text-white/40 text-sm">Be the first to set a lap time!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {entries.map((entry, index) => {
                const rank = index + 1;
                const isPersonalBest = entry.created_by === user?.email;
                
                return (
                  <div
                    key={entry.id}
                    className={`p-4 rounded-lg border transition-all ${
                      isPersonalBest
                        ? `bg-${color}-500/10 border-${color}-500/30`
                        : 'bg-white/10/30 border-white/10 hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0 w-12 flex items-center justify-center">
                        {getRankIcon(rank)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-white font-medium truncate">
                            {entry.created_by.split('@')[0]}
                          </p>
                          {isPersonalBest && (
                            <Badge className={`bg-${color}-500/20 text-${color}-400 border-${color}-500/30 text-xs`}>
                              You
                            </Badge>
                          )}
                          {entry.verified && (
                            <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">
                              Verified
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-sm text-white/60">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {entry.track_name}
                          </span>
                          <span className="flex items-center gap-1">
                            <Car className="w-3 h-3" />
                            {entry.car_name}
                          </span>
                          {entry.car_class && (
                            <Badge variant="outline" className="text-xs">
                              {entry.car_class}
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <div className={`text-2xl font-mono font-bold text-${color}-400`}>
                          {entry.lap_time_display}
                        </div>
                        <div className="text-xs text-white/60 flex items-center gap-1 justify-end">
                          <Clock className="w-3 h-3" />
                          {new Date(entry.created_date).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Personal Bests */}
      {personalBests.length > 0 && (
        <Card className={`bg-${color}-500/5 border-${color}-500/20 backdrop-blur`}>
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
              <Target className={`w-5 h-5 text-${color}-500`} />
              Your Personal Bests
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {personalBests.slice(0, 6).map(best => {
                const rank = getPersonalRank(best.track_name, best.car_name);
                
                return (
                  <div
                    key={best.id}
                    className="p-3 rounded-lg bg-white/10 border border-white/15"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-white text-sm font-medium truncate">
                        {best.track_name}
                      </p>
                      {rank && (
                        <Badge className={`bg-${color}-500/20 text-${color}-400 border-${color}-500/30 text-xs`}>
                          #{rank}
                        </Badge>
                      )}
                    </div>
                    <p className="text-white/60 text-xs mb-2">{best.car_name}</p>
                    <p className={`text-xl font-mono font-bold text-${color}-400`}>
                      {best.lap_time_display}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
      </TabsContent>

      <TabsContent value="scores">
        <ScoreLeaderboard />
      </TabsContent>
    </Tabs>
  );
}
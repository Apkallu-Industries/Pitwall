import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { Badge } from "@core/components/ui/badge";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Users, Search, Car, MapPin, Clock, Eye, Filter } from 'lucide-react';
import { format } from 'date-fns';

const GAME_LABELS = {
  acevo: { label: 'AC EVO', color: 'bg-rose-500/20 text-rose-400 border-rose-500/30' },
  acc: { label: 'ACC', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  pmr: { label: 'PMR', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  lmu: { label: 'LMU', color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' },
  iracing: { label: 'iRacing', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

export default function CommunitySetups({ sessions, onView }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGame, setSelectedGame] = useState('all');
  const [selectedCar, setSelectedCar] = useState('all');
  const [selectedTrack, setSelectedTrack] = useState('all');

  const formatIssue = (issue) => {
    if (typeof issue === 'string') return issue.replace(/_/g, ' ');
    const phases = issue?.phases?.length ? ` (${issue.phases.join('/')})` : '';
    return `${issue.id.replace(/_/g, ' ')}${phases}`;
  };

  const filteredSessions = sessions.filter(session => {
    const matchesSearch = !searchTerm || 
      session.car_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      session.track_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesGame = selectedGame === 'all' || session.game === selectedGame;
    const matchesCar = selectedCar === 'all' || session.car_name === selectedCar;
    const matchesTrack = selectedTrack === 'all' || session.track_name === selectedTrack;
    
    return matchesSearch && matchesGame && matchesCar && matchesTrack;
  });

  const uniqueCars = [...new Set(sessions.map(s => s.car_name).filter(Boolean))].sort();
  const uniqueTracks = [...new Set(sessions.map(s => s.track_name).filter(Boolean))].sort();

  if (!sessions || sessions.length === 0) {
    return (
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardContent className="py-12 text-center">
          <Users className="w-12 h-12 text-white/40 mx-auto mb-3" />
          <p className="text-white/60">No community setups yet</p>
          <p className="text-white/40 text-sm mt-1">Share your setups to help the community</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Filter className="w-5 h-5 text-cyan-500" />
            Filter Community Setups
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60" />
            <Input
              placeholder="Search by car or track..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-white/10 border-white/15 text-white"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Select value={selectedGame} onValueChange={setSelectedGame}>
              <SelectTrigger className="bg-white/10 border-white/15 text-white">
                <SelectValue placeholder="All Games" />
              </SelectTrigger>
              <SelectContent className="bg-white/10 border-white/15">
                <SelectItem value="all">All Games</SelectItem>
                <SelectItem value="acevo">AC EVO</SelectItem>
                <SelectItem value="acc">ACC</SelectItem>
                <SelectItem value="pmr">PMR</SelectItem>
                <SelectItem value="lmu">LMU</SelectItem>
                <SelectItem value="iracing">iRacing</SelectItem>
              </SelectContent>
            </Select>
            <Select value={selectedCar} onValueChange={setSelectedCar}>
              <SelectTrigger className="bg-white/10 border-white/15 text-white">
                <SelectValue placeholder="All Cars" />
              </SelectTrigger>
              <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
                <SelectItem value="all">All Cars</SelectItem>
                {uniqueCars.map(car => (
                  <SelectItem key={car} value={car}>{car}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedTrack} onValueChange={setSelectedTrack}>
              <SelectTrigger className="bg-white/10 border-white/15 text-white">
                <SelectValue placeholder="All Tracks" />
              </SelectTrigger>
              <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
                <SelectItem value="all">All Tracks</SelectItem>
                {uniqueTracks.map(track => (
                  <SelectItem key={track} value={track}>{track}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-rose-500" />
            Community Setups ({filteredSessions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="h-[600px]">
            <div className="space-y-2 p-4 pt-0">
              {filteredSessions.map((session, i) => {
                // Ensure key is always a string to avoid React warnings
                let key;
                if (session.id && typeof session.id === 'string') {
                  key = session.id;
                } else if (session._id && typeof session._id === 'string') {
                  key = session._id;
                } else {
                  const userId = String(session.user_id || session.userId || 'anon');
                  const timestamp = session.created_date ? new Date(session.created_date).getTime() : Date.now();
                  key = `session-${userId}-${timestamp}-${i}`;
                }
                
                return (
                  <div
                    key={key}
                    className="group p-4 rounded-lg border bg-white/10/30 border-white/15/50 hover:border-white/40 transition-all"
                  >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {session.game && (
                          <Badge className={GAME_LABELS[session.game]?.color || 'bg-white/30/50 text-white'}>
                            {GAME_LABELS[session.game]?.label || session.game.toUpperCase()}
                          </Badge>
                        )}
                        <Badge className="bg-white/30/50 text-white border-white/20 text-xs">
                          {session.session_type}
                        </Badge>
                        {session.lap_time && (
                          <Badge variant="outline" className="text-amber-400 border-amber-500/30 text-xs">
                            {session.lap_time}
                          </Badge>
                        )}
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-white/60 flex-shrink-0" />
                        <span className="text-white font-medium text-sm truncate">{session.track_name}</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Car className="w-4 h-4 text-white/60 flex-shrink-0" />
                        <span className="text-white/80 text-sm truncate">{session.car_name}</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-white/60">
                        <Clock className="w-3 h-3" />
                        {session.created_date && !isNaN(new Date(session.created_date).getTime())
                          ? format(new Date(session.created_date), 'MMM d, yyyy')
                          : 'Unknown date'}
                        <span>•</span>
                        <span>by {session.created_by?.split('@')[0] || 'Anonymous'}</span>
                      </div>

                      {session.handling_issues?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {session.handling_issues.slice(0, 3).map((issue, idx) => (
                            <span key={idx} className="text-xs text-white/60 bg-white/10 px-2 py-0.5 rounded">
                              {formatIssue(issue)}
                            </span>
                          ))}
                          {session.handling_issues.length > 3 && (
                            <span className="text-xs text-white/40">+{session.handling_issues.length - 3}</span>
                          )}
                        </div>
                      )}
                    </div>

                    <Button
                      onClick={() => onView(session)}
                      className="bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-2"
                    >
                      <Eye className="w-4 h-4" />
                      View Setup
                    </Button>
                  </div>
                </div>
                );
              })}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
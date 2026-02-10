import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { Separator } from "@core/components/ui/separator";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@core/components/ui/select";
import { 
  ArrowLeftRight, 
  Car, 
  MapPin, 
  Clock, 
  Gauge,
  TrendingUp,
  TrendingDown,
  Minus,
  X,
  Thermometer
} from 'lucide-react';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';

const GAME_LABELS = {
  acevo: { label: 'AC EVO', color: 'bg-rose-500/20 text-rose-400 border-rose-500/30' },
  acc: { label: 'ACC', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  pmr: { label: 'PMR', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  lmu: { label: 'LMU', color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' },
  iracing: { label: 'iRacing', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
};

const parseTime = (timeStr) => {
  if (!timeStr) return 0;
  const parts = timeStr.split(':');
  if (parts.length === 2) {
    const [mins, secs] = parts;
    return parseInt(mins) * 60 + parseFloat(secs);
  }
  return parseFloat(timeStr);
};

const formatIssue = (issue) => {
  if (typeof issue === 'string') return issue.replace(/_/g, ' ');
  const phases = issue?.phases?.length ? ` (${issue.phases.join('/')})` : '';
  return `${issue.id.replace(/_/g, ' ')}${phases}`;
};

export default function CompareSetups({ sessions }) {
  const [selectedSessions, setSelectedSessions] = useState([]);

  const handleAddSession = (sessionId) => {
    const session = (sessions || []).find(s => s.id === sessionId);
    if (session && selectedSessions.length < 3) {
      setSelectedSessions([...selectedSessions, session]);
    }
  };

  const handleRemoveSession = (sessionId) => {
    setSelectedSessions(selectedSessions.filter(s => s.id !== sessionId));
  };

  const getTimeDifference = (time1, time2) => {
    if (!time1 || !time2) return null;
    const diff = parseTime(time1) - parseTime(time2);
    const absDiff = Math.abs(diff);
    return {
      value: absDiff.toFixed(3),
      faster: diff < 0,
      same: Math.abs(diff) < 0.001
    };
  };

  const fastestTime = selectedSessions.reduce((fastest, session) => {
    const time = parseTime(session.lap_time);
    return time > 0 && (fastest === 0 || time < fastest) ? time : fastest;
  }, 0);

  if (!sessions || sessions.length === 0) {
    return (
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardContent className="py-12 text-center">
          <ArrowLeftRight className="w-12 h-12 text-white/40 mx-auto mb-3" />
          <p className="text-white/60">No setups to compare</p>
          <p className="text-white/40 text-sm mt-1">Create some sessions first</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Session Selector */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-cyan-500" />
            Select Setups to Compare ({selectedSessions.length}/3)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Select onValueChange={handleAddSession}>
            <SelectTrigger className="bg-white/10 border-white/15 text-white">
              <SelectValue placeholder="Add a setup to compare..." />
            </SelectTrigger>
            <SelectContent className="bg-white/10 border-white/15 max-h-[300px]">
              {(sessions || [])
                .filter(s => !selectedSessions.find(sel => sel.id === s.id))
                .map((session, i) => {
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
                    <SelectItem key={key} value={session.id} className="text-white">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{session.car_name}</span>
                        <span className="text-white/60">•</span>
                        <span className="text-white/80">{session.track_name}</span>
                        {session.lap_time && (
                          <>
                            <span className="text-white/60">•</span>
                            <span className="text-amber-400">{session.lap_time}</span>
                          </>
                        )}
                      </div>
                    </SelectItem>
                  );
                })}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Comparison View */}
      {selectedSessions.length > 0 && (
        <div className="grid grid-cols-1 gap-4" style={{ gridTemplateColumns: `repeat(${Math.min(selectedSessions.length, 3)}, 1fr)` }}>
          {selectedSessions.map((session, idx) => {
            const timeDiff = session.lap_time && fastestTime > 0 ? getTimeDifference(session.lap_time, fastestTime.toFixed(3)) : null;
            
            // Ensure key is always a string to avoid React warnings
            let key;
            if (session.id && typeof session.id === 'string') {
              key = session.id;
            } else if (session._id && typeof session._id === 'string') {
              key = session._id;
            } else {
              const userId = String(session.user_id || session.userId || 'anon');
              const timestamp = session.created_date ? new Date(session.created_date).getTime() : Date.now();
              key = `session-${userId}-${timestamp}-${idx}`;
            }
            
            return (
              <Card key={key} className="bg-white/5/50 border-white/10 backdrop-blur">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        {session.game && (
                          <Badge className={GAME_LABELS[session.game]?.color || 'bg-white/30/50 text-white'}>
                            {GAME_LABELS[session.game]?.label || session.game.toUpperCase()}
                          </Badge>
                        )}
                        <Badge className="bg-white/30/50 text-white border-white/20 text-xs">
                          #{idx + 1}
                        </Badge>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveSession(session.id)}
                      className="h-7 w-7 hover:bg-rose-500/20 hover:text-rose-400"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Basic Info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Car className="w-4 h-4 text-white/60 flex-shrink-0" />
                      <span className="text-white text-sm font-medium truncate">{session.car_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-white/60 flex-shrink-0" />
                      <span className="text-white/80 text-sm truncate">{session.track_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-white/60">
                      <Clock className="w-3 h-3" />
                      {session.created_date && !isNaN(new Date(session.created_date).getTime())
                        ? format(new Date(session.created_date), 'MMM d, yyyy')
                        : 'Unknown date'}
                    </div>
                  </div>

                  <Separator className="bg-white/10" />

                  {/* Lap Time Comparison */}
                  {session.lap_time && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-white/80 text-sm">Lap Time</span>
                        <div className="flex items-center gap-2">
                          <span className="text-amber-400 font-mono text-lg">{session.lap_time}</span>
                          {timeDiff && !timeDiff.same && (
                            <Badge className={timeDiff.faster ? "bg-green-500/20 text-green-400 border-green-500/30" : "bg-red-500/20 text-red-400 border-red-500/30"}>
                              {timeDiff.faster ? (
                                <>
                                  <TrendingUp className="w-3 h-3 mr-1" />
                                  Fastest
                                </>
                              ) : (
                                <>
                                  <TrendingDown className="w-3 h-3 mr-1" />
                                  +{timeDiff.value}s
                                </>
                              )}
                            </Badge>
                          )}
                          {timeDiff?.same && (
                            <Badge className="bg-white/30/50 text-white/80">
                              <Minus className="w-3 h-3" />
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <Separator className="bg-white/10" />

                  {/* Session Details */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-white/60">Session Type</span>
                      <span className="text-white capitalize">{session.session_type}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-white/60">Weather</span>
                      <span className="text-white capitalize">{session.weather_condition}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-white/60">Track Temp</span>
                      <div className="flex items-center gap-1">
                        <Thermometer className="w-3 h-3 text-cyan-400" />
                        <span className="text-white">{session.track_temp}°C</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-white/60">Air Temp</span>
                      <div className="flex items-center gap-1">
                        <Thermometer className="w-3 h-3 text-cyan-400" />
                        <span className="text-white">{session.air_temp}°C</span>
                      </div>
                    </div>
                  </div>

                  {/* Tire Wear */}
                  {(session.tire_wear_fl || session.tire_wear_fr || session.tire_wear_rl || session.tire_wear_rr) ? (
                    <>
                      <Separator className="bg-white/10" />
                      <div className="space-y-2">
                        <span className="text-white/80 text-sm font-medium">Tire Wear</span>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="flex justify-between">
                            <span className="text-white/60">FL</span>
                            <span className="text-white">{session.tire_wear_fl}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-white/60">FR</span>
                            <span className="text-white">{session.tire_wear_fr}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-white/60">RL</span>
                            <span className="text-white">{session.tire_wear_rl}%</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-white/60">RR</span>
                            <span className="text-white">{session.tire_wear_rr}%</span>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : null}

                  {/* Handling Issues */}
                  {session.handling_issues?.length > 0 && (
                    <>
                      <Separator className="bg-white/10" />
                      <div className="space-y-2">
                        <span className="text-white/80 text-sm font-medium">Handling Issues</span>
                        <div className="flex flex-wrap gap-1">
                          {session.handling_issues.map((issue, i) => (
                            <Badge key={i} variant="outline" className="text-xs text-white/80 border-white/15">
                              {formatIssue(issue)}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {/* AI Advice Preview */}
                  {session.ai_advice && (
                    <>
                      <Separator className="bg-white/10" />
                      <div className="space-y-2">
                        <span className="text-white/80 text-sm font-medium">AI Recommendations</span>
                        <ScrollArea className="h-48 rounded-lg bg-white/10/30 p-3">
                          <ReactMarkdown 
                            className="prose prose-sm prose-invert max-w-none text-xs"
                            components={{
                              h1: ({ children }) => <h1 className="text-sm font-bold text-white mt-2 mb-1">{children}</h1>,
                              h2: ({ children }) => <h2 className="text-sm font-semibold text-white mt-2 mb-1">{children}</h2>,
                              h3: ({ children }) => <h3 className="text-xs font-medium text-rose-400 mt-2 mb-1">{children}</h3>,
                              p: ({ children }) => <p className="text-white leading-relaxed mb-2">{children}</p>,
                              ul: ({ children }) => <ul className="space-y-1 my-2 ml-4">{children}</ul>,
                              li: ({ children }) => <li className="text-white text-xs">{children}</li>,
                              strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
                            }}
                          >
                            {session.ai_advice.slice(0, 500)}...
                          </ReactMarkdown>
                        </ScrollArea>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {selectedSessions.length === 0 && (
        <Card className="bg-white/5/50 border-white/10 backdrop-blur">
          <CardContent className="py-12 text-center">
            <Gauge className="w-12 h-12 text-white/40 mx-auto mb-3" />
            <p className="text-white/60">Select setups above to start comparing</p>
            <p className="text-white/40 text-sm mt-1">Compare up to 3 setups side-by-side</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
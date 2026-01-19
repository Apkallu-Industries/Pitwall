import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Button } from "@core/components/ui/button";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { History, MapPin, Car, Clock, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

export default function SetupHistory({ sessions, onSelect, onDelete, selectedId }) {
  const formatIssue = (issue) => {
    if (typeof issue === 'string') return issue.replace(/_/g, ' ');
    const phases = issue?.phases?.length ? ` (${issue.phases.join('/')})` : '';
    return `${issue.id.replace(/_/g, ' ')}${phases}`;
  };

  if (!sessions || sessions.length === 0) {
    return (
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardContent className="py-12 text-center">
          <History className="w-12 h-12 text-white/40 mx-auto mb-3" />
          <p className="text-white/60">No setup history yet</p>
          <p className="text-white/40 text-sm mt-1">Your analyzed sessions will appear here</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-white/5/50 border-white/10 backdrop-blur">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <History className="w-5 h-5 text-cyan-500" />
          Setup History
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[calc(100vh-280px)] min-h-[500px]">
          <div className="space-y-1 p-4 pt-0">
            {sessions.map((session, i) => {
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
                  className={`group p-3 rounded-lg border transition-all cursor-pointer ${
                    selectedId === (session.sessionId || session.id || session._id)
                      ? 'bg-rose-500/10 border-rose-500/30'
                      : 'bg-white/10/30 border-white/15/50 hover:border-white/40'
                  }`}
                  onClick={() => onSelect(session)}
                >
                <div className="flex items-start justify-between">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-white/60" />
                      <span className="text-white font-medium text-sm truncate">{session.track_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Car className="w-3.5 h-3.5 text-white/60" />
                      <span className="text-white/80 text-sm truncate">{session.car_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-white/60">
                      <Clock className="w-3 h-3" />
                      {session.created_date && !isNaN(new Date(session.created_date).getTime()) 
                        ? format(new Date(session.created_date), 'MMM d, yyyy HH:mm')
                        : 'Unknown date'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-white/30/50 text-white border-white/20 text-xs">
                      {session.session_type}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-white/80 hover:bg-rose-500/20 hover:text-rose-400"
                      onClick={(e) => {
                        e.stopPropagation();
                        // Try different ID fields - backend expects sessionId
                        const sessionId = session.sessionId || session.id || session._id;
                        onDelete(sessionId);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                {session.handling_issues?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {session.handling_issues.slice(0, 3).map((issue, idx) => (
                      <span key={idx} className="text-xs text-white/60 bg-white/10 px-2 py-0.5 rounded">
                        {formatIssue(issue)}
                      </span>
                    ))}
                    {session.handling_issues.length > 3 && (
                      <span className="text-xs text-white/40">+{session.handling_issues.length - 3} more</span>
                    )}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
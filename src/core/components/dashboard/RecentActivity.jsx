import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Badge } from "@core/components/ui/badge";
import { Clock, Car, TrendingUp } from 'lucide-react';
import { motion } from 'framer-motion';

export default function RecentActivity({ sessions, className = '' }) {
  const recent = sessions.slice(0, 5);

  return (
    <Card className={`bg-white/5/50 border-white/10 backdrop-blur flex flex-col ${className}`}>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg font-medium text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-rose-500" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto min-h-0">
        {recent.length === 0 ? (
          <div className="text-center py-8">
            <Clock className="w-12 h-12 text-white/30 mx-auto mb-3" />
            <p className="text-white/60 text-sm">No activity yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recent.map((session, i) => {
              // Build a robust unique key from id, user, timestamp, and index
              const timestamp = session.created_date ? new Date(session.created_date).getTime() : Date.now();
              const userId = String(session.user_id || session.userId || 'anon');
              // Ensure we always get a string, never [object Object]
              let key;
              if (session.id && typeof session.id === 'string') {
                key = session.id;
              } else if (session._id && typeof session._id === 'string') {
                key = session._id;
              } else {
                key = `session-${userId}-${timestamp}-${i}`;
              }
              return (
              <motion.div
                key={key}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="p-3 rounded-lg bg-white/10/30 border border-white/10 hover:border-white/15 transition-colors"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate mb-1">
                      {session.track_name}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-white/60">
                      <span className="flex items-center gap-1">
                        <Car className="w-3 h-3" />
                        {session.car_name}
                      </span>
                    </div>
                  </div>
                  <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/30 text-xs">
                    {session.game?.toUpperCase()}
                  </Badge>
                </div>
                {session.lap_time && (
                  <div className="flex items-center gap-2 text-xs">
                    <TrendingUp className="w-3 h-3 text-green-400" />
                    <span className="text-green-400 font-mono">{session.lap_time}</span>
                    <span className="text-white/40">•</span>
                    <span className="text-white/60">
                      {new Date(session.created_date).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </motion.div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
import React from 'react';
import { TrendingUp, Target, Clock, Award } from 'lucide-react';

export default function StatsOverview({ sessions, personalBests, totalLaps, onStatClick, onOpenLogbook, className = '' }) {
  const stats = [
    {
      label: 'Sessions',
      value: sessions.length,
      icon: Clock,
      color: 'rose',
      trend: '+12%',
      target: 'history'
    },
    {
      label: 'Personal Bests',
      value: personalBests.length,
      icon: Target,
      color: 'cyan',
      trend: '+5',
      target: 'leaderboard'
    },
    {
      label: 'Avg Improvement',
      value: '2.3%',
      icon: TrendingUp,
      color: 'green',
      trend: 'per session',
      target: 'logbook'
    },
    {
      label: 'Achievements',
      value: Math.floor(sessions.length / 5),
      icon: Award,
      color: 'amber',
      trend: 'unlocked',
      target: 'logbook'
    }
  ];

  return (
    <div className={`grid grid-cols-2 gap-2 w-full ${className}`}>
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <button
            key={stat.label}
            onClick={() => {
              if (stat.target === 'logbook' && onOpenLogbook) {
                onOpenLogbook();
              } else if (stat.target && onStatClick) {
                onStatClick(stat.target);
              }
            }}
            className={`flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5/50 border border-white/10 hover:border-${stat.color}-500/30 hover:bg-${stat.color}-500/5 transition-all`}
          >
            <div className={`p-1.5 rounded-md bg-${stat.color}-500/20`}>
              <Icon className={`w-3.5 h-3.5 text-${stat.color}-400`} />
            </div>
            <div className="text-left">
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-bold text-white">{stat.value}</span>
                <span className="text-[10px] text-green-400">{stat.trend}</span>
              </div>
              <span className="text-[10px] text-white/60">{stat.label}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
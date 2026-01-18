import React from 'react';
import { Zap, Upload, Trophy, BookOpen, History } from 'lucide-react';

export default function QuickActions({ onAction, className = '' }) {
  const actions = [
    {
      id: 'new_analysis',
      label: 'New Analysis',
      icon: Zap,
      color: 'rose',
      target: 'analyze'
    },
    {
      id: 'upload_telemetry',
      label: 'Upload Telemetry',
      icon: Upload,
      color: 'amber',
      target: 'analyze'
    },
    {
      id: 'view_leaderboard',
      label: 'Leaderboards',
      icon: Trophy,
      color: 'cyan',
      target: 'leaderboard'
    },
    {
      id: 'quick_reference',
      label: 'Setup Guide',
      icon: BookOpen,
      color: 'purple',
      target: 'reference'
    },
    {
      id: 'session_history',
      label: 'Session History',
      icon: History,
      color: 'emerald',
      target: 'session_history'
    }
  ];

  return (
    <div className={`grid grid-cols-2 gap-2 w-full ${className}`}>
      {actions.map(action => {
        const Icon = action.icon;
        return (
          <button
            key={action.id}
            onClick={() => onAction(action.target)}
            className={`group flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-white/10 bg-white/5/50 hover:bg-${action.color}-500/10 hover:border-${action.color}-500/30 transition-all`}
          >
            <div className={`p-1.5 rounded-md bg-${action.color}-500/20 group-hover:scale-110 transition-transform`}>
              <Icon className={`w-4 h-4 text-${action.color}-400`} />
            </div>
            <span className="text-sm text-white font-medium">{action.label}</span>
          </button>
        );
      })}
    </div>
  );
}
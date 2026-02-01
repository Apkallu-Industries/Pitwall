import React, { useState, useEffect, useRef } from 'react';
import {
    Zap,
    Trophy,
    Brain,
    Activity,
    MessageSquare,
    AlertTriangle
} from 'lucide-react';

/**
 * SacredStream - A premium narrative ticker for the Cathedral.
 * 🛰️ Unified insight feed for ACHIEVEMENTS, ANALYTICS, EMOTION, and COACHING.
 */
const SacredStream = ({ gameId }) => {
    const [insights, setInsights] = useState([]);
    const channel = gameId ? `${gameId.toLowerCase()}:sacredStream` : 'sacred-stream:update';

    useEffect(() => {
        if (!window.electronAPI) return;

        const handleInsight = (data) => {
            setInsights(prev => [data, ...prev].slice(0, 5)); // Keep only latest 5
        };

        const unsubscribe = window.electronAPI.on(channel, handleInsight);
        return () => unsubscribe();
    }, [channel]);

    return (
        <div className="flex flex-col gap-2 w-full max-w-md pointer-events-none">
            {insights.map((insight, idx) => (
                <InsightCard
                    key={insight.id}
                    insight={insight}
                    index={idx}
                />
            ))}
        </div>
    );
};

const InsightCard = ({ insight, index }) => {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setVisible(true), 10);
        return () => clearTimeout(timer);
    }, []);

    const config = {
        ACHIEVEMENT: { icon: Trophy, color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
        ANALYTICS: { icon: Activity, color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/20' },
        EMOTION: { icon: Brain, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
        COACHING: { icon: MessageSquare, color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
        CRITICAL: { icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20' },
    };

    const severityOverlay = insight.severity === 'legendary' ? 'shadow-[0_0_20px_rgba(168,85,247,0.3)] animate-pulse' : '';
    const current = config[insight.type] || config.ANALYTICS;
    const Icon = current.icon;

    return (
        <div
            className={`
        flex items-center gap-3 p-3 rounded-xl border backdrop-blur-md transition-all duration-700
        ${current.bg} ${current.border} ${severityOverlay}
        ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-8'}
      `}
            style={{ transitionDelay: `${index * 50}ms` }}
        >
            <div className={`p-2 rounded-lg bg-black/40 border border-white/5 ${current.color}`}>
                <Icon size={18} />
            </div>

            <div className="flex flex-col">
                <div className="flex items-center gap-2">
                    <span className={`text-[9px] font-black uppercase tracking-[0.2em] ${current.color}`}>
                        {insight.type}
                    </span>
                    {insight.severity === 'legendary' && (
                        <Zap size={10} className="text-amber-400 fill-amber-400" />
                    )}
                </div>
                <p className="text-sm font-medium text-white/90 leading-tight">
                    {insight.message}
                </p>
            </div>
        </div>
    );
};

export default SacredStream;

import React, { useMemo } from 'react';
import { Brain, Zap, Target, TrendingUp, ShieldCheck, AlertTriangle } from 'lucide-react';

/**
 * AiInsightFeed - "ORACLE INSIGHT"
 * The distinct mind of the Legend Engine.
 */
export function AiInsightFeed({ session = {}, frame = {} }) {
    // 🧠 Oracle Logic: Generate insights based on live session state
    const insights = useMemo(() => {
        const list = [];

        // 1. Pace Analysis
        if (session.bestLap) {
            const gap = (session.lastCompletedLap?.lapTime - session.bestLap.lapTime) / 1000;
            if (gap < 0.5 && gap > 0) {
                list.push({
                    type: 'forecast',
                    text: 'Pace is converging on the optimal line. Maintain rhthym in Sector 2.',
                    confidence: 92
                });
            } else if (gap > 2.0) {
                list.push({
                    type: 'warning',
                    text: 'Rhythm disturbance detected. Reset focus. The tire window is still open.',
                    severity: 'medium'
                });
            }
        } else {
            list.push({
                type: 'advice',
                text: 'Awaiting reference lap. Build temperature and establish the baseline.',
                impact: 'Calibration'
            });
        }

        // 2. Tire/System Health (Simulated for now)
        if (frame?.physics && frame.physics.tyreTemp && Math.max(...frame.physics.tyreTemp) > 105) {
            list.push({
                type: 'critical',
                text: 'Thermal critical in FL. Extend braking zone to manage heat.',
                severity: 'high'
            });
        }

        // Default "Filler" to keep the UI alive if empty
        if (list.length === 0) {
            list.push({
                type: 'forecast',
                text: 'Cathedral is observing. Sector 1 entry looks optimal.',
                confidence: 88
            });
        }

        return list;
    }, [session.lastCompletedLap, session.bestLap, frame]);

    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* Header Stat Area */}
            <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-2xl p-4 flex flex-col items-center justify-center relative overflow-hidden">
                    <div className="absolute inset-0 bg-emerald-500/5 animate-pulse"></div>
                    <TrendingUp className="w-5 h-5 text-emerald-400 mb-2 relative z-10" />
                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400/60 relative z-10">Improvement Forecast</span>
                    <span className="text-xl font-mono font-black text-white relative z-10">
                        {session.live?.delta ? (session.live.delta > 0 ? `+${session.live.delta.toFixed(3)}` : session.live.delta.toFixed(3)) : '--.---'}s
                    </span>
                </div>
                <div className="bg-purple-500/5 border border-purple-500/20 rounded-2xl p-4 flex flex-col items-center justify-center relative overflow-hidden">
                    <ShieldCheck className="w-5 h-5 text-purple-400 mb-2" />
                    <span className="text-[9px] font-black uppercase tracking-widest text-purple-400/60">Cathedral Confidence</span>
                    <span className="text-xl font-mono font-black text-white">94%</span>
                </div>
            </div>

            {/* Main Insight Feed */}
            <div className="space-y-4 flex-1 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-white/10">
                <div className="flex items-center gap-2 mb-2 sticky top-0 bg-black/80 backdrop-blur-sm py-2 z-20">
                    <Brain className="w-4 h-4 text-game-color animate-pulse" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Oracle Stream</span>
                </div>

                {insights.map((insight, i) => (
                    <div
                        key={i}
                        className="group relative bg-white/5 border border-white/10 rounded-2xl p-4 overflow-hidden hover:bg-white/[0.08] transition-all animate-in fade-in slide-in-from-right-4 duration-500"
                        style={{ animationDelay: `${i * 100}ms` }}
                    >
                        {/* Animated left border for activity impact */}
                        <div className={`absolute top-0 left-0 bottom-0 w-1 ${insight.type === 'critical' ? 'bg-rose-600 shadow-[0_0_10px_rgba(225,29,72,0.6)]' :
                            insight.type === 'warning' ? 'bg-amber-500' :
                                insight.type === 'forecast' ? 'bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.4)]' :
                                    'bg-emerald-500'
                            }`}></div>

                        <div className="flex gap-4 items-start">
                            <div className="p-2 bg-black/40 rounded-xl border border-white/5 shadow-inner shrink-0">
                                {insight.type === 'critical' ? <AlertTriangle className="w-4 h-4 text-rose-400" /> :
                                    insight.type === 'warning' ? <Target className="w-4 h-4 text-amber-400" /> :
                                        insight.type === 'forecast' ? <Zap className="w-4 h-4 text-purple-400" /> :
                                            <Brain className="w-4 h-4 text-emerald-400" />}
                            </div>

                            <div className="flex-1 space-y-1">
                                <p className="text-xs font-medium text-white/90 leading-relaxed font-sans">
                                    {insight.text}
                                </p>
                                <div className="flex items-center gap-3 mt-2">
                                    {insight.impact && (
                                        <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-1.5 py-0.5 rounded">
                                            {insight.impact}
                                        </span>
                                    )}
                                    {insight.confidence && (
                                        <div className="flex items-center gap-2 flex-1 max-w-[120px]">
                                            <div className="h-1 flex-1 bg-white/10 rounded-full overflow-hidden">
                                                <div className="h-full bg-purple-500 transition-all duration-1000" style={{ width: `${insight.confidence}%` }}></div>
                                            </div>
                                            <span className="text-[9px] font-bold text-white/40">{insight.confidence}%</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Prediction Footer */}
            <div className="bg-game-color/5 border border-game-color/20 rounded-3xl p-6 text-center relative overflow-hidden group">
                <div className="absolute inset-0 bg-game-color/5 animate-pulse opacity-20"></div>
                <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-game-color/50 to-transparent"></div>

                <span className="text-[9px] font-black uppercase tracking-[0.4em] text-game-color mb-2 block relative">
                    Predicted Lap
                </span>
                <span className="text-4xl font-mono font-black text-white relative tracking-tighter drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
                    {session.bestLap ? '1:24.110' : '--:--.---'}
                    {/* TODO: Connect to actual prediction engine in SessionEngine */}
                </span>
                <div className="mt-2 text-[9px] font-bold uppercase tracking-widest text-emerald-400">
                    Potential: -0.250s
                </div>
            </div>
        </div>
    );
}

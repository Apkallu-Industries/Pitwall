import React from 'react';
import { Brain, Zap, Target, TrendingUp, ShieldCheck } from 'lucide-react';

/**
 * AiInsightFeed - The "Tactical Insight Engine"
 */
export function AiInsightFeed({ session = {}, frame = {} }) {
    const insights = session.aiInsights || [
        { type: 'advice', text: 'Brake 5m earlier at Turn 1 to stabilize exit drive.', impact: '+0.120s' },
        { type: 'forecast', text: 'On pace for session best if S3 remains clean.', confidence: 85 },
        { type: 'warning', text: 'Tire temperatures climbing in RF—manage entry speed.', severity: 'medium' }
    ];

    return (
        <div className="space-y-6">
            {/* Header Stat Area */}
            <div className="grid grid-cols-2 gap-4">
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex flex-col items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-emerald-400 mb-2" />
                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400/60">Improvement Forecast</span>
                    <span className="text-xl font-mono font-black text-white">-0.450s</span>
                </div>
                <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-4 flex flex-col items-center justify-center">
                    <ShieldCheck className="w-5 h-5 text-purple-400 mb-2" />
                    <span className="text-[9px] font-black uppercase tracking-widest text-purple-400/60">Cathedral Confidence</span>
                    <span className="text-xl font-mono font-black text-white">92%</span>
                </div>
            </div>

            {/* Main Insight Feed */}
            <div className="space-y-4">
                <div className="flex items-center gap-2 mb-2">
                    <Brain className="w-4 h-4 text-game-color" />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Neural Analysis Stream</span>
                </div>

                {insights.map((insight, i) => (
                    <div
                        key={i}
                        className="group relative bg-white/5 border border-white/10 rounded-2xl p-4 overflow-hidden hover:bg-white/[0.08] transition-all"
                    >
                        {/* Animated left border for activity impact */}
                        <div className={`absolute top-0 left-0 bottom-0 w-1 ${insight.type === 'warning' ? 'bg-rose-500' :
                                insight.type === 'forecast' ? 'bg-purple-500' : 'bg-emerald-500'
                            }`}></div>

                        <div className="flex gap-4 items-start">
                            <div className="p-2 bg-black/40 rounded-xl border border-white/5 shadow-inner">
                                {insight.type === 'warning' ? <Target className="w-4 h-4 text-rose-400" /> :
                                    insight.type === 'forecast' ? <Zap className="w-4 h-4 text-purple-400" /> :
                                        <Brain className="w-4 h-4 text-emerald-400" />}
                            </div>

                            <div className="flex-1 space-y-1">
                                <p className="text-xs font-medium text-white/90 leading-relaxed">
                                    {insight.text}
                                </p>
                                <div className="flex items-center gap-3 mt-2">
                                    {insight.impact && (
                                        <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">
                                            Est. Gain: {insight.impact}
                                        </span>
                                    )}
                                    {insight.confidence && (
                                        <div className="flex items-center gap-2 flex-1 max-w-[100px]">
                                            <div className="h-1 flex-1 bg-white/10 rounded-full overflow-hidden">
                                                <div className="h-full bg-purple-500" style={{ width: `${insight.confidence}%` }}></div>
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
                <span className="text-[9px] font-black uppercase tracking-[0.4em] text-game-color mb-2 block relative">Predicted Lap</span>
                <span className="text-3xl font-mono font-black text-white relative">
                    1:24.550
                </span>
            </div>
        </div>
    );
}

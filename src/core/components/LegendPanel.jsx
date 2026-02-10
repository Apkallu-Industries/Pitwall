import React, { useState, useEffect } from 'react';
import { Brain, Zap, Activity, Flame } from 'lucide-react';

/**
 * LegendPanel - Visualizes the driver's internal emotional state.
 * 🧠 Stress, Focus, and Flow State gauges.
 */
const LegendPanel = ({ gameId }) => {
    const [emotion, setEmotion] = useState({ stress: 0, focus: 80, flow: 0 });
    const channel = `${gameId?.toLowerCase() || 'iracing'}:sessionContext`;

    useEffect(() => {
        if (!window.electronAPI) return;

        const handleContext = (data) => {
            if (data?.driver?.emotion) {
                setEmotion(data.driver.emotion);
            }
        };

        const unsubscribe = window.electronAPI.on(channel, handleContext);
        return () => unsubscribe();
    }, [channel]);

    return (
        <div className="bg-black/40 backdrop-blur-md rounded-2xl border border-white/5 p-6 flex flex-col gap-6 w-full max-w-[280px]">
            <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">Legend State</h3>
                <div className={`
          px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-tighter
          ${emotion.flow > 80 ? 'bg-purple-500/20 border-purple-500/40 text-purple-400' : 'bg-white/5 border-white/10 text-white/40'}
        `}>
                    {emotion.flow > 80 ? 'ZONE ACTIVE' : 'OBSERVING'}
                </div>
            </div>

            <div className="flex flex-col gap-5">
                <EmotionalGauge
                    label="STRESS"
                    value={emotion.stress}
                    color="rgba(239, 68, 68, 0.6)"
                    icon={Activity}
                    invert
                />
                <EmotionalGauge
                    label="FOCUS"
                    value={emotion.focus}
                    color="rgba(34, 211, 238, 0.6)"
                    icon={Brain}
                />
                <EmotionalGauge
                    label="FLOW"
                    value={emotion.flow}
                    color="rgba(168, 85, 247, 0.6)"
                    icon={Flame}
                    animate={emotion.flow > 70}
                />
            </div>

            {emotion.flow > 90 && (
                <div className="mt-2 text-center animate-pulse">
                    <span className="text-[10px] font-black text-purple-400 uppercase tracking-widest">SOVEREIGN FLOW UNLOCKED</span>
                </div>
            )}
        </div>
    );
};

const EmotionalGauge = ({ label, value, color, icon: Icon, invert = false, animate = false }) => {
    // Normalize value for display
    const displayValue = Math.round(value);
    const percentage = Math.min(100, Math.max(0, value));

    // Status check (Stress is bad, others good)
    const isOptimal = invert ? percentage < 30 : percentage > 70;
    const isWarning = invert ? percentage > 70 : percentage < 30;

    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center px-1">
                <div className="flex items-center gap-2">
                    <Icon size={12} className={isWarning ? 'text-red-400' : (isOptimal ? 'text-cyan-400' : 'text-white/40')} />
                    <span className="text-[10px] font-bold text-white/60 uppercase tracking-wider">{label}</span>
                </div>
                <span className="text-xs font-mono font-medium text-white/80">{displayValue}%</span>
            </div>

            <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden relative border border-white/5">
                <div
                    className={`h-full transition-all duration-1000 ease-out ${animate ? 'animate-shimmer' : ''}`}
                    style={{
                        width: `${percentage}%`,
                        backgroundColor: isWarning ? 'rgba(239, 68, 68, 0.8)' : color,
                        boxShadow: isOptimal ? `0 0 10px ${color}` : 'none'
                    }}
                />
            </div>
        </div>
    );
};

export default LegendPanel;

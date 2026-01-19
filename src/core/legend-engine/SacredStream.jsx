import React from 'react';
import { Activity, Database, Lock, ShieldCheck } from 'lucide-react';

/**
 * SacredStream - Normalized data feed for AI observation.
 */
export function SacredStream({ frame = {}, state = {} }) {
    const safeFrame = frame || {};
    const telemetrySections = [
        {
            title: 'Dynamics',
            data: [
                { label: 'KPH', val: safeFrame.speed?.toFixed(1) || '0.0' },
                { label: 'RPM', val: safeFrame.rpm?.toFixed(0) || '0' },
                { label: 'GEAR', val: safeFrame.gear || '0' },
                { label: 'ANG', val: safeFrame.steering?.toFixed(2) || '0.00' }
            ]
        },
        {
            title: 'Inputs',
            data: [
                { label: 'THR', val: ((safeFrame.throttle || 0) * 100).toFixed(0) + '%' },
                { label: 'BRK', val: ((safeFrame.brake || 0) * 100).toFixed(0) + '%' },
                { label: 'CLU', val: ((safeFrame.clutch || 0) * 100).toFixed(0) + '%' }
            ]
        },
        {
            title: 'Session Profile',
            data: [
                { label: 'LAP', val: safeFrame.currentLap || '1' },
                { label: 'DIST', val: ((safeFrame.lapDistPct || 0) * 100).toFixed(2) + '%' },
                { label: 'TRK', val: state.onTrack ? 'YES' : 'NO' }
            ]
        }
    ];

    return (
        <div className="space-y-6 animate-in fade-in duration-700">
            {/* 🔒 Security Header */}
            <div className="flex items-center justify-between p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl">
                <div className="flex items-center gap-3">
                    <Lock className="w-4 h-4 text-emerald-400" />
                    <span className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-400">Sacred Data Stream</span>
                </div>
                <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400/50" />
                    <span className="text-[9px] font-bold text-white/30 lowercase italic tracking-tight">Verifying schema v1.0.2...</span>
                </div>
            </div>

            {/* Grid of raw metrics */}
            <div className="grid grid-cols-12 gap-6">
                {telemetrySections.map((section, i) => (
                    <div key={i} className="col-span-12 md:col-span-4 space-y-3">
                        <div className="flex items-center gap-2 px-1">
                            <Database className="w-3 h-3 text-white/20" />
                            <h4 className="text-[9px] font-black uppercase tracking-widest text-white/40">{section.title}</h4>
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden divide-y divide-white/5">
                            {section.data.map((item, dIndex) => (
                                <div key={dIndex} className="flex justify-between items-center p-4 hover:bg-white/[0.02] transition-colors">
                                    <span className="text-[10px] font-black text-white/60 tracking-wider font-mono">{item.label}</span>
                                    <span className="text-sm font-bold text-white font-mono tracking-tighter">{item.val}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}

                {/* 📈 Live Pulse Graph Placeholder (Visual only) */}
                <div className="col-span-12 bg-black/40 border border-white/5 rounded-3xl p-6 h-48 flex items-center justify-center relative overflow-hidden group">
                    <Activity className="w-full h-full text-game-color/10 stroke-[1px] scale-x-150 animate-pulse" />
                    <p className="absolute bottom-4 left-6 text-[9px] font-black text-white/20 uppercase tracking-[0.5em]">Real-time Waveform analysis</p>

                    {/* Scanning Line */}
                    <div className="absolute top-0 bottom-0 w-[1px] bg-game-color/40 shadow-[0_0_10px_rgba(var(--game-color-rgb),0.5)] left-0 animate-ping" style={{ animationDuration: '3s' }}></div>
                </div>
            </div>
        </div>
    );
}

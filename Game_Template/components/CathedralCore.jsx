import React from 'react';
import { Fingerprint, Server, Shield, Terminal, Zap } from 'lucide-react';

/**
 * CathedralCore - The "Ritual Center" for System Health
 */
export function CathedralCore({ state = {}, session = {} }) {
    const islands = [
        { id: 'acc', label: 'ACC', status: state.gameId === 'acc' ? 'active' : 'idle' },
        { id: 'ace', label: 'ACEVO', status: state.gameId === 'ace' ? 'active' : 'idle' },
        { id: 'iracing', label: 'IRACING', status: state.gameId === 'iracing' ? 'active' : 'idle' },
        { id: 'lmu', label: 'LMU', status: state.gameId === 'lmu' ? 'active' : 'idle' },
        { id: 'pmr', label: 'PMR', status: state.gameId === 'pmr' ? 'active' : 'idle' },
        { id: 'rennsport', label: 'RENNSPORT', status: state.gameId === 'rennsport' ? 'active' : 'idle' },
    ];

    const logs = [
        { time: '16:34:01', tag: 'SOVEREIGN', msg: 'Diplomatic ritual initiated with ' + (state.gameId || 'Unknown') },
        { time: '16:34:05', tag: 'ENGINEER', msg: 'Creative feed synced: v1.2.0 stability patch applied.' },
        { time: '16:34:10', tag: 'CATHEDRAL', msg: 'Neural observation link at 98% integrity.' },
        { time: '16:34:12', tag: 'VOICE', msg: 'LM Studio coaching model online: companion_v4' }
    ];

    return (
        <div className="grid grid-cols-12 gap-6 h-full">
            {/* 🏛️ Island Connectivity Map */}
            <div className="col-span-12 lg:col-span-5 bg-white/5 border border-white/10 rounded-3xl p-8 flex flex-col items-center justify-between relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-right from-transparent via-game-color/40 to-transparent"></div>

                <div className="text-center space-y-2 mb-8 relative">
                    <Fingerprint className="w-12 h-12 text-game-color mx-auto animate-pulse" />
                    <h2 className="text-sm font-black uppercase tracking-[0.4em] text-white">Sovereign Hierarchy</h2>
                    <p className="text-[9px] font-bold text-white/30 uppercase tracking-widest">Ritualizing the 6 Kingdoms</p>
                </div>

                <div className="grid grid-cols-3 gap-6 w-full relative">
                    {islands.map(island => (
                        <div
                            key={island.id}
                            className={`flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all duration-700
                ${island.status === 'active'
                                    ? 'bg-game-color/10 border-game-color shadow-[0_0_30px_rgba(var(--game-color-rgb),0.2)]'
                                    : 'bg-black/40 border-white/10 opacity-40 hover:opacity-100 hover:border-white/30'
                                }
              `}
                        >
                            <div className={`w-2 h-2 rounded-full ${island.status === 'active' ? 'bg-game-color animate-ping' : 'bg-white/20'}`}></div>
                            <span className="text-[10px] font-black tracking-widest">{island.label}</span>
                        </div>
                    ))}

                    {/* Connectors (Simplified visual concept) */}
                    <div className="absolute inset-0 pointer-events-none opacity-10 flex items-center justify-center">
                        <div className="w-[150%] h-[1px] bg-white rotate-45"></div>
                        <div className="w-[150%] h-[1px] bg-white -rotate-45"></div>
                    </div>
                </div>

                <div className="mt-8 p-4 bg-black/60 border border-white/5 rounded-2xl w-full flex items-center gap-4">
                    <Zap className="w-5 h-5 text-game-color" />
                    <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-[9px] font-black uppercase tracking-widest text-white/60">Bridging Status</span>
                            <span className="text-[9px] font-black text-game-color">ACTIVE</span>
                        </div>
                        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
                            <div className="h-full bg-game-color animate-shimmer" style={{ width: '85%' }}></div>
                        </div>
                    </div>
                </div>
            </div>

            {/* 📡 Creative Engineer Feed & Logs */}
            <div className="col-span-12 lg:col-span-7 space-y-6 flex flex-col">
                {/* Module Health */}
                <div className="grid grid-cols-3 gap-4">
                    {[
                        { label: 'Dashboard', icon: Shield },
                        { label: 'Telemetry', icon: Activity },
                        { label: 'AI Oracle', icon: Brain }
                    ].map((mod, i) => (
                        <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4 flex items-center gap-3">
                            <mod.icon className="w-4 h-4 text-emerald-400" />
                            <span className="text-[10px] font-black uppercase tracking-widest text-white/80">{mod.label}</span>
                        </div>
                    ))}
                </div>

                {/* Tactical Logs */}
                <div className="flex-1 bg-black/80 border border-white/10 rounded-3xl p-6 font-mono relative overflow-hidden">
                    <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-3">
                        <Terminal className="w-4 h-4 text-white/40" />
                        <span className="text-[10px] font-black uppercase tracking-widest text-white/40">Cathedral Audit Log</span>
                    </div>

                    <div className="space-y-3 overflow-y-auto max-h-[350px] pr-2 scrollbar-none">
                        {logs.map((log, i) => (
                            <div key={i} className="flex gap-4 text-[11px] group animate-in slide-in-from-left-2 duration-300">
                                <span className="text-white/20 shrink-0">{log.time}</span>
                                <span className={`font-black shrink-0 ${log.tag === 'ENGINEER' ? 'text-blue-400' :
                                        log.tag === 'SOVEREIGN' ? 'text-game-color' :
                                            log.tag === 'CATHEDRAL' ? 'text-purple-400' : 'text-cyan-400'
                                    }`}>[{log.tag}]</span>
                                <span className="text-white/60 group-hover:text-white transition-colors">{log.msg}</span>
                            </div>
                        ))}
                    </div>

                    <div className="absolute bottom-4 right-6 text-[9px] font-black text-white/10 uppercase tracking-[0.5em]">
                        Auth v4.2.0-SOVEREIGN
                    </div>
                </div>
            </div>
        </div>
    );
}

// Simple Helper for Lucide imports if not available globally in parent
const Activity = ({ className }) => <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>;
const Brain = ({ className }) => <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-2.54Z" /><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-2.54Z" /></svg>;

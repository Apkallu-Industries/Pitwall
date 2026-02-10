import React, { useState, useEffect, useMemo } from 'react';
import {
    Activity,
    Shield,
    Zap,
    Cpu,
    AlertTriangle,
    CheckCircle2,
    XCircle,
    Radio,
    Info,
    Clock
} from 'lucide-react';

/**
 * ControlRoom - The Cathedral's Operational Dashboard (Mission Control)
 * 🏛️ Visualizes the health, latency, and capabilities of all sim islands.
 */
const ControlRoom = () => {
    const [healthRegistry, setHealthRegistry] = useState({});
    const [pulseData, setPulseData] = useState({}); // Tracking pulse frequency per game

    useEffect(() => {
        // 📡 Listen for Health Matrix updates from Main
        const handleHealthUpdate = (event, update) => {
            setHealthRegistry(prev => ({
                ...prev,
                [update.gameId]: {
                    ...prev[update.gameId],
                    status: update.status,
                    telemetryHz: update.telemetryHz,
                    lastUpdated: Date.now()
                }
            }));
        };

        // 🤝 Listen for Handshake (full object)
        const handleHandshake = (event, { game, handshake }) => {
            setHealthRegistry(prev => ({
                ...prev,
                [game]: {
                    ...prev[game],
                    handshake,
                    lastUpdated: Date.now(),
                    status: 'awake'
                }
            }));
        };

        if (window.electronAPI) {
            window.electronAPI.on('handshake:health-update', handleHealthUpdate);
            window.electronAPI.on('handshake:received', handleHandshake);
        }

        return () => {
            if (window.electronAPI) {
                // Multi-event cleanup if needed
            }
        };
    }, []);

    const simsList = [
        { id: 'acc', name: 'Assetto Corsa Competizione', color: '#ff4b2b' },
        { id: 'ace', name: 'Assetto Corsa Evolution', color: '#00d2ff' },
        { id: 'iracing', name: 'iRacing', color: '#2b5876' },
        { id: 'lmu', name: 'Le Mans Ultimate', color: '#f7971e' },
        { id: 'pmr', name: 'Project Motor Racing', color: '#8e2de2' },
        { id: 'rennsport', name: 'Rennsport', color: '#3a1c71' }
    ];

    // 🧪 UAF Test Integration
    const [testCmdStatus, setTestCmdStatus] = useState(null);
    const issueTestCommand = async (sim, command, payload) => {
        setTestCmdStatus({ state: 'sending', msg: `Dispatching ${command}...` });
        try {
            if (window.electronAPI && window.electronAPI.invoke) {
                // Bridge to backend via Electron IPC
                // Flatten payload: params go directly into the object for AHK compatibility
                const result = await window.electronAPI.invoke('automation:dispatch', { 
                    command, 
                    params: { sim, ...payload }  // sim must be inside params for backend routing
                });
                if (result?.ok) {
                    setTestCmdStatus({ state: 'success', msg: `ACK: ${command} -> ${sim}` });
                } else {
                    setTestCmdStatus({ state: 'error', msg: `Backend: ${result?.error || 'Unknown'}` });
                }
                setTimeout(() => setTestCmdStatus(null), 3000);
            } else {
                 setTestCmdStatus({ state: 'error', msg: 'Electron API not linked' });
            }
        } catch (err) {
            setTestCmdStatus({ state: 'error', msg: `Failed: ${err.message}` });
        }
    };

    return (
        <div className="flex flex-col h-full bg-[#0a0a0c] text-slate-100 p-8 font-sans overflow-hidden">
            {/* 🧪 UAF TEST BENCH (Conditional Render - Dev Mode) */}
            <div className="mb-6 p-4 bg-purple-900/10 border border-purple-500/20 rounded-xl flex items-center gap-4">
                <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-purple-400" />
                    <span className="text-xs font-bold text-purple-300 uppercase tracking-widest">Pitwall UAF Testbed</span>
                </div>
                <div className="flex gap-2">
                    <button 
                        onClick={() => issueTestCommand('iracing', 'SET_PIT_FUEL', { amount: 40 })}
                        className="px-3 py-1 bg-purple-500/20 hover:bg-purple-500/40 text-xs border border-purple-500/50 rounded transition-colors"
                    >
                        ⛽ Add 40L
                    </button>
                    <button 
                         onClick={() => issueTestCommand('iracing', 'SET_PIT_TIRES', { location: 'left' })}
                         className="px-3 py-1 bg-purple-500/20 hover:bg-purple-500/40 text-xs border border-purple-500/50 rounded transition-colors"
                    >
                        🛞 Change Lefts
                    </button>
                     <button 
                         onClick={() => issueTestCommand('iracing', 'SET_PIT_EXTRAS', { windshield: true, fastRepair: true })}
                         className="px-3 py-1 bg-purple-500/20 hover:bg-purple-500/40 text-xs border border-purple-500/50 rounded transition-colors"
                    >
                        🧼 Extras
                    </button>
                    <button 
                        onClick={() => issueTestCommand('iracing', 'CLEAR_PIT_COMMANDS', {})}
                        className="px-3 py-1 bg-red-500/20 hover:bg-red-500/40 text-xs text-red-300 border border-red-500/50 rounded transition-colors ml-4"
                    >
                        ❌ clear
                    </button>
                </div>
                {testCmdStatus && (
                    <span className={`text-xs font-mono ml-auto ${
                        testCmdStatus.state === 'error' ? 'text-red-400' : 
                        testCmdStatus.state === 'success' ? 'text-green-400' : 'text-blue-400'
                    }`}>
                        {testCmdStatus.msg}
                    </span>
                )}
            </div>

            {/* 🏛️ HEADER: Mission Control Context */}
            <header className="flex justify-between items-center mb-10 border-b border-white/10 pb-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-500/10 rounded-xl border border-blue-500/20">
                        <Shield className="w-8 h-8 text-blue-400" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-light tracking-tight text-white/90">Mission Control</h1>
                        <p className="text-sm text-slate-500 uppercase tracking-widest mt-1">Sovereign Nervous System Diagnostics</p>
                    </div>
                </div>

                <div className="flex gap-4">
                    <button
                        onClick={() => window.location.hash = '#/'}
                        className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-xl border border-white/10 hover:border-blue-500/50 flex items-center gap-2.5 transition-all active:scale-95 shadow-[0_0_20px_rgba(0,0,0,0.3)] hover:shadow-[0_0_25px_rgba(59,130,246,0.15)] group"
                    >
                        <Radio className="w-4 h-4 text-blue-400 group-hover:rotate-180 transition-transform duration-500" />
                        <span className="text-[11px] font-black uppercase tracking-[0.2em]">Return to Launcher</span>
                    </button>
                    <div className="px-4 py-2 bg-white/5 rounded-lg border border-white/10 flex items-center gap-2">
                        <Clock className="w-4 h-4 text-slate-400" />
                        <span className="text-xs font-mono text-slate-300">UPTIME: 36:12:44</span>
                    </div>
                    <div className="px-4 py-2 bg-green-500/10 rounded-lg border border-green-500/20 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-green-400" />
                        <span className="text-xs font-mono text-green-300">ALL SYSTEMS NOMINAL</span>
                    </div>
                </div>
            </header>

            {/* 🕹️ ADAPTER HEALTH MATRIX GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-6 overflow-y-auto pr-2 custom-scrollbar">
                {simsList.map(sim => {
                    const health = healthRegistry[sim.id];
                    const isAlive = health?.status === 'awake';
                    const isStale = health?.status === 'stale';
                    const isOffline = !health || health.status === 'offline';

                    return (
                        <div key={sim.id} className="relative group">
                            {/* Background Glow */}
                            <div
                                className="absolute -inset-0.5 rounded-2xl opacity-0 group-hover:opacity-10 transition duration-500"
                                style={{ backgroundColor: sim.color }}
                            ></div>

                            <div className="relative bg-[#111114] border border-white/5 rounded-2xl p-6 h-full flex flex-col gap-4">
                                {/* 🏷️ SIM HEADER */}
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="w-10 h-10 rounded-full flex items-center justify-center text-xl font-bold border border-white/10 shadow-lg"
                                            style={{ backgroundColor: `${sim.color}22`, color: sim.color }}
                                        >
                                            {sim.id.charAt(0).toUpperCase()}
                                        </div>
                                        <div>
                                            <h3 className="font-semibold text-white/90">{sim.name}</h3>
                                            <p className="text-[10px] text-slate-500 uppercase tracking-tighter">
                                                Island v{health?.handshake?.version || '?.?.?'}
                                            </p>
                                        </div>
                                    </div>

                                    <StatusBadge status={health?.status || 'offline'} />
                                </div>

                                {/* 💓 PULSE & LATENCY */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-black/40 rounded-xl p-3 border border-white/5 flex flex-col gap-1">
                                        <span className="text-[10px] text-slate-500 uppercase">Pulse Frequency</span>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-xl font-mono font-medium">
                                                {isAlive ? (health?.telemetryHz?.toFixed(1) || '0.0') : '0.0'}
                                            </span>
                                            <span className="text-[10px] text-slate-600">Hz</span>
                                        </div>
                                        {isAlive && <PulseWave color={sim.color} />}
                                    </div>
                                    <div className="bg-black/40 rounded-xl p-3 border border-white/5 flex flex-col gap-1">
                                        <span className="text-[10px] text-slate-500 uppercase">IPC Latency</span>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-xl font-mono font-medium">{isAlive ? '1.2' : '--'}</span>
                                            <span className="text-[10px] text-slate-600">ms</span>
                                        </div>
                                    </div>
                                </div>

                                {/* 🛠️ CAPABILITY MATRIX */}
                                <div className="mt-2">
                                    <p className="text-[10px] text-slate-500 uppercase mb-3 tracking-widest font-bold">Capability Matrix</p>
                                    <div className="flex flex-wrap gap-2">
                                        <CapabilityTab
                                            label="Telemetry"
                                            active={health?.handshake?.capabilities?.telemetry}
                                            offline={isOffline}
                                        />
                                        <CapabilityTab
                                            label="AI Coaching"
                                            active={health?.handshake?.capabilities?.aiCoaching}
                                            offline={isOffline}
                                        />
                                        <CapabilityTab
                                            label="Voice"
                                            active={health?.handshake?.capabilities?.voice}
                                            offline={isOffline}
                                        />
                                    </div>
                                </div>

                                {/* 📜 LOG SNIPPET */}
                                <div className="mt-auto pt-4 border-t border-white/5">
                                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-600 italic">
                                        <Activity className="w-3 h-3" />
                                        {isAlive ? 'Synchronizing Cathedral Loop...' : isStale ? 'Waiting for heartbeat pulse...' : 'Awaiting handshake sequence...'}
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const StatusBadge = ({ status }) => {
    const configs = {
        awake: { label: 'Awake', color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/20', icon: CheckCircle2 },
        stale: { label: 'Stale', color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', icon: AlertTriangle },
        offline: { label: 'Offline', color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/20', icon: XCircle },
        hibernating: { label: 'Hibernating', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', icon: Radio },
    };

    const config = configs[status] || configs.offline;
    const Icon = config.icon;

    return (
        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${config.bg} ${config.border}`}>
            <div className={`w-1.5 h-1.5 rounded-full ${config.color.replace('text', 'bg')} animate-pulse`} />
            <span className={`text-[10px] font-bold uppercase tracking-wider ${config.color}`}>{config.label}</span>
        </div>
    );
};

const CapabilityTab = ({ label, active, offline }) => {
    const isAvailable = active && !offline;
    return (
        <div className={`px-3 py-1.5 rounded-lg border flex items-center gap-2 transition-all duration-300 ${isAvailable
            ? 'bg-blue-500/5 border-blue-500/20 text-blue-300 shadow-[0_0_10px_rgba(59,130,246,0.1)]'
            : 'bg-white/2 border-white/5 text-slate-600 grayscale'
            }`}>
            <div className={`w-1.5 h-1.5 rounded-full ${isAvailable ? 'bg-blue-400' : 'bg-slate-700'}`} />
            <span className="text-[10px] font-medium whitespace-nowrap">{label}</span>
        </div>
    );
};

const PulseWave = ({ color }) => {
    return (
        <div className="flex gap-0.5 items-end h-4 mt-1 opacity-40 overflow-hidden">
            {[4, 8, 12, 6, 10, 4, 14, 8, 5, 11].map((h, i) => (
                <div
                    key={i}
                    className="w-1 rounded-t-sm animate-pulse"
                    style={{
                        height: `${h}px`,
                        backgroundColor: color,
                        animationDelay: `${i * 100}ms`,
                        animationDuration: '1s'
                    }}
                />
            ))}
        </div>
    );
};

export default ControlRoom;

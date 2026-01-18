/**
 * SystemView - DDRE application status and diagnostics
 * 
 * Shows adapter connections, hardware status, and app info.
 */

import React from 'react';
import { useTelemetrySession } from '@shared/hooks/useTelemetrySession';
import { Settings, Wifi, WifiOff, Cpu, HardDrive, Radio, CheckCircle, XCircle } from 'lucide-react';

export function SystemView({ gameId = 'acc' }) {
    const { state, session } = useTelemetrySession(gameId);

    const StatusIndicator = ({ active, label }) => (
        <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg">
            {active ? (
                <CheckCircle className="w-5 h-5 text-green-400" />
            ) : (
                <XCircle className="w-5 h-5 text-white/30" />
            )}
            <span className={active ? 'text-white' : 'text-white/40'}>{label}</span>
        </div>
    );

    return (
        <div className="flex flex-col gap-6 p-4 max-w-4xl mx-auto">

            {/* App Info */}
            <div className="bg-gradient-to-r from-game-color/10 to-transparent border border-white/10 rounded-2xl p-6">
                <div className="flex items-start gap-4">
                    <div className="p-3 bg-game-color/20 rounded-xl">
                        <Settings className="w-8 h-8 text-game-color" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-white mb-1">DDRE System</h2>
                        <p className="text-white/60 text-sm">
                            Digital Desktop Race Engineer - Cathedral Sovereign Protocol
                        </p>
                        <p className="text-xs text-white/30 mt-2 font-mono">v4.2.0-alpha</p>
                    </div>
                </div>
            </div>

            {/* Connection Status */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                    <Wifi className="w-4 h-4" /> Connection Status
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <StatusIndicator active={state.isConnected} label="Telemetry Stream" />
                    <StatusIndicator active={!!session?.trackName} label="Session Metadata" />
                    <StatusIndicator active={state.isLive} label="Live Session" />
                    <StatusIndicator active={!state.isReplay} label="Real-time Mode" />
                </div>
            </div>

            {/* Game Adapter */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                    <Cpu className="w-4 h-4" /> Active Adapter
                </h3>
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-purple-500/20 rounded-xl">
                        <Radio className="w-6 h-6 text-purple-400" />
                    </div>
                    <div>
                        <p className="text-white font-medium uppercase">{gameId.toUpperCase()} Adapter</p>
                        <p className="text-xs text-white/40">Shared Memory Reader (Native)</p>
                    </div>
                </div>
            </div>

            {/* Session Details */}
            {state.isConnected && (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-6">
                    <h3 className="text-white/50 font-bold uppercase tracking-widest text-xs mb-4 flex items-center gap-2">
                        <HardDrive className="w-4 h-4" /> Session Details
                    </h3>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <span className="text-white/40">Track</span>
                            <p className="text-white font-medium">{session?.trackName || 'Unknown'}</p>
                        </div>
                        <div>
                            <span className="text-white/40">Car</span>
                            <p className="text-white font-medium">{session?.carName || 'Unknown'}</p>
                        </div>
                        <div>
                            <span className="text-white/40">Session Type</span>
                            <p className="text-white font-medium">{session?.sessionType || 'Practice'}</p>
                        </div>
                        <div>
                            <span className="text-white/40">Latency</span>
                            <p className="text-white font-medium">{state.latency}ms</p>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}

export default SystemView;

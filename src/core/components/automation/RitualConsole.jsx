// src/components/automation/RitualConsole.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Badge } from "@core/components/ui/badge";
import { ScrollArea } from "@core/components/ui/scroll-area";
import { Terminal, Zap, ShieldCheck, Activity, Brain, Box, Book } from 'lucide-react';
import { toast } from 'sonner';
import CodexPanel from './CodexPanel';

const RitualConsole = () => {
    const [status, setStatus] = useState({ activeSim: null, sidecarConnected: false, supportedCommands: [] });
    const [logs, setLogs] = useState([]);
    const [viewMode, setViewMode] = useState('events'); // 'events' or 'codex'
    const scrollRef = useRef(null);

    useEffect(() => {
        if (!window.electronAPI) return;

        const refreshStatus = () => {
            window.electronAPI.invoke('automation:get-status').then(res => {
                if (res) setStatus(res);
            });
        };

        // Fetch initial status
        refreshStatus();

        // Listen for Sim Status changes
        const cleanupStatus = window.electronAPI.on('adapter:statusChange', () => {
            refreshStatus();
        });

        // Listen for RLC Stages
        const cleanupRLC = window.electronAPI.on('automation:rlc:stage', (data) => {
            addLog(`[${data.sim?.toUpperCase()}] [RLC] ${data.stage} - ${data.ritual}`, 'info');
            if (data.stage === 'ACK' && data.status === 'SUCCESS') {
                toast.success(`Ritual Successful: ${data.ritual}`);
            }
        });

        // Listen for SAP Events
        const cleanupSAP = window.electronAPI.on('automation:sap:event', (data) => {
            const type = data.status === 'SUCCESS' ? 'success' : 'warning';
            addLog(`[${data.sim?.toUpperCase()}] [SAP] ${data.status}: ${data.msg}`, type);
        });

        return () => {
            if (cleanupRLC) cleanupRLC();
            if (cleanupSAP) cleanupSAP();
            if (cleanupStatus) cleanupStatus();
        };
    }, []);

    const addLog = (msg, type = 'info') => {
        setLogs(prev => [...prev, { id: Date.now(), msg, type, timestamp: new Date().toLocaleTimeString() }]);
    };

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [logs]);

    const dispatchRitual = async (command, params = {}) => {
        addLog(`Initiating ritual: ${command}...`, 'cmd');
        const res = await window.electronAPI.invoke('automation:dispatch', { command, params });
        if (!res.ok) {
            toast.error(`Ritual Failed: ${res.error}`);
            addLog(`Error: ${res.error}`, 'error');
        }
    };

    const getIcon = (type) => {
        switch (type) {
            case 'success': return <ShieldCheck className="w-3 h-3 text-green-400" />;
            case 'warning': return <Activity className="w-3 h-3 text-amber-400" />;
            case 'error': return <Zap className="w-3 h-3 text-rose-400" />;
            case 'cmd': return <Terminal className="w-3 h-3 text-purple-400" />;
            default: return <Brain className="w-3 h-3 text-blue-400" />;
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-full">
            {/* Control Deck */}
            <Card className="lg:col-span-1 bg-black/40 border-white/10 backdrop-blur-md">
                <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-bold uppercase tracking-wider flex items-center gap-2">
                        <Zap className="w-4 h-4 text-game-color" />
                        Ritual Deck
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                        {status.supportedCommands.length > 0 ? status.supportedCommands.map(cmd => (
                            <Button
                                key={cmd}
                                variant="outline"
                                size="sm"
                                className="border-white/10 hover:border-game-color hover:bg-white/5 text-xs"
                                onClick={() => dispatchRitual(cmd)}
                            >
                                {cmd}
                            </Button>
                        )) : (
                            <p className="text-xs text-white/40 italic">No rituals available for {status.activeSim || 'current sim'}</p>
                        )}
                    </div>

                    <div className="pt-4 border-t border-white/5 space-y-2">
                        <div className="flex justify-between items-center text-[10px] uppercase text-white/40">
                            <span>Sovereign Link</span>
                            <Badge variant="outline" className={`text-[9px] ${status.sidecarConnected ? 'text-green-400 border-green-500/20' : 'text-rose-400 border-rose-500/20'}`}>
                                {status.sidecarConnected ? 'CONNECTED' : 'DISCONNECTED'}
                            </Badge>
                        </div>
                        <div className="flex justify-between items-center text-[10px] uppercase text-white/40">
                            <span>Active Domain</span>
                            <span className="text-white/80 font-mono tracking-tighter">{status.activeSim?.toUpperCase() || 'NONE'}</span>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Event Stream / Codex */}
            <Card className="lg:col-span-2 bg-black/60 border-white/10 backdrop-blur-xl flex flex-col overflow-hidden h-[450px]">
                <CardHeader className="pb-2 flex flex-row items-center justify-between shrink-0">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setViewMode('events')}
                            className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 transition-colors ${viewMode === 'events' ? 'text-purple-400' : 'text-white/20 hover:text-white/40'}`}
                        >
                            <Terminal className="w-4 h-4" />
                            SAP Event Stream
                        </button>
                        <button
                            onClick={() => setViewMode('codex')}
                            className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 transition-colors ${viewMode === 'codex' ? 'text-game-color' : 'text-white/20 hover:text-white/40'}`}
                        >
                            <Book className="w-4 h-4" />
                            Cathedral Codex
                        </button>
                    </div>
                    {viewMode === 'events' && (
                        <button onClick={() => setLogs([])} className="text-[10px] uppercase text-white/20 hover:text-white/60 transition-colors">Clear</button>
                    )}
                </CardHeader>
                <CardContent className="flex-1 min-h-0 p-0 overflow-y-auto">
                    {viewMode === 'events' ? (
                        <ScrollArea className="h-full w-full px-4">
                            <div className="py-2 space-y-1">
                                {logs.map(log => (
                                    <div key={log.id} className="group flex items-start gap-2 text-[11px] font-mono leading-relaxed py-0.5 border-b border-white/5 last:border-0">
                                        <span className="text-white/20 shrink-0">{log.timestamp}</span>
                                        <span className="shrink-0 mt-0.5">{getIcon(log.type)}</span>
                                        <span className={`break-all ${log.type === 'success' ? 'text-green-400/80' :
                                            log.type === 'warning' ? 'text-amber-400/80' :
                                                log.type === 'error' ? 'text-rose-400/80' :
                                                    log.type === 'cmd' ? 'text-purple-400' :
                                                        'text-white/60'}`}>
                                            {log.msg}
                                        </span>
                                    </div>
                                ))}
                                <div ref={scrollRef} />
                            </div>
                        </ScrollArea>
                    ) : (
                        <div className="h-full w-full">
                            <CodexPanel />
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
};

export default RitualConsole;

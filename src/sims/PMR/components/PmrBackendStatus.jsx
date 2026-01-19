import React, { useState, useEffect } from 'react';
import { Badge } from "./ui/badge";
import { Activity } from 'lucide-react';

/**
 * PmrBackendStatus - Sovereign status component for PMR
 * Queries health via Electron API for PMR-specific service health.
 */
export default function PmrBackendStatus({ compact = false }) {
    const [status, setStatus] = useState('offline');

    useEffect(() => {
        const checkStatus = () => {
            if (window.electronAPI?.liveTelemetry?.getHealth) {
                window.electronAPI.liveTelemetry.getHealth('pmr')
                    .then(health => setStatus(health.status || 'offline'))
                    .catch(() => setStatus('offline'));
            }
        };

        checkStatus();
        const interval = setInterval(checkStatus, 5000);
        return () => clearInterval(interval);
    }, []);

    if (compact) {
        return (
            <div className="flex items-center gap-2">
                <div className={`w-1.5 h-1.5 rounded-full ${status === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></div>
                <span className="text-[10px] font-bold text-white/40 uppercase tracking-tighter">PMR BACKEND</span>
            </div>
        );
    }

    return (
        <Badge variant="outline" className={`${status === 'online' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'} font-mono text-[10px] px-2`}>
            <Activity className="w-3 h-3 mr-1.5" />
            PMR: {status.toUpperCase()}
        </Badge>
    );
}

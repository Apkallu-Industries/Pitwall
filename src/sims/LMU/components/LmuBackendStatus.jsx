import React, { useEffect, useState } from 'react';
import { Badge } from "./ui/badge";
import { Activity, CheckCircle2, XCircle, Link2 } from 'lucide-react';
import { useLmuTelemetry } from '../hooks/useLmuTelemetry';

export default function LmuBackendStatus({ compact = false }) {
    const [dbStatus, setDbStatus] = useState({ connected: false, loading: true });
    const { state } = useLmuTelemetry();

    useEffect(() => {
        if (window.electronAPI) {
            checkDatabaseStatus();
            const dbInterval = setInterval(checkDatabaseStatus, 10000);

            const unsubscribeDb = window.electronAPI.on?.('db:statusChange', (status) => {
                setDbStatus({ ...status, loading: false });
            });

            return () => {
                clearInterval(dbInterval);
                if (unsubscribeDb) unsubscribeDb();
            };
        }
    }, []);

    const checkDatabaseStatus = async () => {
        try {
            const status = await window.electronAPI.db.getStatus();
            setDbStatus({ ...status, loading: false });
        } catch (error) {
            setDbStatus({ connected: false, loading: false, error: error.message });
        }
    };

    return (
        <div className="flex items-center gap-2">
            {/* LMU Telemetry Bridge Status */}
            {state.isConnected ? (
                <Badge className="bg-game-color/20 text-game-color border-game-color/30 h-6">
                    <Link2 className="w-3 h-3 mr-1 animate-pulse" />
                    <span className="hidden sm:inline">Bridge Active</span>
                    {!compact && <span className="ml-1 text-[8px] opacity-60">({state.source.toUpperCase()})</span>}
                </Badge>
            ) : (
                <Badge variant="outline" className="bg-white/5 text-white/30 border-white/10 h-6">
                    <Activity className="w-3 h-3 mr-1" />
                    <span className="hidden sm:inline">Bridge Standby</span>
                </Badge>
            )}

            {/* DB Status */}
            {dbStatus.loading ? (
                <Badge variant="outline" className="bg-white/5 text-white/80 border-white/20 h-6">
                    <Activity className="w-3 h-3 mr-1 animate-pulse" />
                    <span className="hidden sm:inline">Vault Check</span>
                </Badge>
            ) : dbStatus.connected ? (
                <Badge className="bg-green-500/10 text-green-400 border-green-500/20 h-6">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    <span className="hidden sm:inline">Vault Live</span>
                </Badge>
            ) : (
                <Badge variant="destructive" className="bg-red-500/10 text-red-400 border-red-500/20 h-6">
                    <XCircle className="w-3 h-3 mr-1" />
                    <span className="hidden sm:inline">Vault Offline</span>
                </Badge>
            )}
        </div>
    );
}

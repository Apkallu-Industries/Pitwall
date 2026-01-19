import { useEffect, useState } from 'react';
import { Badge } from "@core/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { 
  Database, 
  Wifi, 
  Server,
  Activity,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Smartphone
} from 'lucide-react';

export default function BackendStatus({ compact = false }) {
  const [isElectron, setIsElectron] = useState(false);
  const [dbStatus, setDbStatus] = useState({ connected: false, loading: true });
  const [telemetryStatus, setTelemetryStatus] = useState({ connected: false, activeGame: null });

  useEffect(() => {
    const checkElectron = typeof window !== 'undefined' && window.electronAPI;
    setIsElectron(checkElectron);

    if (checkElectron) {
      // Check database status
      checkDatabaseStatus();
      const dbInterval = setInterval(checkDatabaseStatus, 10000);

      // Listen for database status changes
      const unsubscribeDb = window.electronAPI.on?.('db:statusChange', (status) => {
        setDbStatus({ ...status, loading: false });
      });

      // Listen for telemetry adapter status changes
      const unsubscribeAdapter = window.electronAPI.on?.('adapter:statusChange', (data) => {
        setTelemetryStatus({
          connected: data.state === 'running',
          activeGame: data.game || data.active
        });
      });

      return () => {
        clearInterval(dbInterval);
        if (unsubscribeDb) unsubscribeDb();
        if (unsubscribeAdapter) unsubscribeAdapter();
      };
    } else {
      setDbStatus({ connected: false, loading: false, error: 'Not running in Electron' });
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

  if (!isElectron) {
    return (
      <Card className="bg-yellow-500/10 border-yellow-500/30">
        <CardContent className="py-3">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-400 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-white text-sm font-medium">Browser Mode</p>
              <p className="text-white/80 text-xs mt-0.5">
                Launch desktop app for full features
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (compact) {
    return (
      <div className="flex items-center gap-2">
       {/* DB Status */}
        {dbStatus.loading ? (
          <Badge variant="outline" className="bg-white/30/50 text-white/80 border-white/20 h-6">
            <Activity className="w-3 h-3 mr-1 animate-pulse" />
            <span className="hidden sm:inline">DB Check</span>
          </Badge>
        ) : dbStatus.connected ? (
          <Badge className="bg-green-500/10 text-green-400 border-green-500/20 h-6">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            <span className="hidden sm:inline">DB</span>
          </Badge>
        ) : (
          <Badge variant="destructive" className="bg-red-500/10 text-red-400 border-red-500/20 h-6">
            <XCircle className="w-3 h-3 mr-1" />
            <span className="hidden sm:inline">DB</span>
          </Badge>
        )}

        {/* Telemetry Status */}
        <Badge 
          variant="outline" 
          className={`${telemetryStatus.connected ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20'} h-6 transition-colors duration-500`}
        >
          <Activity className={`w-3 h-3 mr-1 ${telemetryStatus.connected ? 'animate-pulse' : ''}`} />
          <span className="hidden sm:inline">
            {telemetryStatus.connected ? 'Capturing Live' : 'Capture Ready'}
          </span>
        </Badge>
      </div>
    );
  }

  return (
    <Card className="bg-white/5/50 border-white/10">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium text-white/80 flex items-center gap-2">
          <Server className="w-4 h-4" />
          Backend Services
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* Database Status */}
        <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-white/10">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-white/80" />
            <span className="text-sm text-white">MongoDB</span>
          </div>
          {dbStatus.loading ? (
            <Badge variant="outline" className="bg-white/30/50 text-white/80 border-white/20">
              <Activity className="w-3 h-3 mr-1 animate-pulse" />
              Checking...
            </Badge>
          ) : dbStatus.connected ? (
            <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Connected
            </Badge>
          ) : (
            <Badge variant="destructive" className="bg-red-500/20 text-red-400 border-red-500/30">
              <XCircle className="w-3 h-3 mr-1" />
              {dbStatus.error || 'Disconnected'}
            </Badge>
          )}
        </div>

        <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-white/10">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-white/80" />
            <span className="text-sm text-white">Telemetry Capture</span>
          </div>
          <Badge 
            variant="outline" 
            className={`${telemetryStatus.connected ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-blue-500/20 text-blue-400 border-blue-500/30'} transition-all`}
          >
            <Activity className={`w-3 h-3 mr-1 ${telemetryStatus.connected ? 'animate-pulse' : ''}`} />
            {telemetryStatus.connected ? 'Active Connection' : 'Ready'}
          </Badge>
        </div>

        {/* Remote Dash URL */}
        <div className="mt-4 pt-4 border-t border-white/10">
           <p className="text-[10px] uppercase tracking-wider text-white/60 font-bold mb-2">Tablet Pairing</p>
           <div className="p-2 rounded bg-black/40 border border-white/10/50">
              <p className="text-[11px] text-white/80 mb-1">Open this on your tablet:</p>
              <code className="text-xs text-amber-400 break-all select-all cursor-pointer">
                {window.location.protocol}{'//'}{window.location.hostname}:4000
              </code>
              <p className="text-[9px] text-white/60 mt-2 italic">
                Connect to the same WiFi and navigate to the &quot;RemoteDash&quot; page.
              </p>
           </div>
        </div>
      </CardContent>
    </Card>
  );
}

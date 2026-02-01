import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@core/components/ui/card";
import { Button } from "@core/components/ui/button";
import { Input } from "@core/components/ui/input";
import { Label } from "@core/components/ui/label";
import { Badge } from "@core/components/ui/badge";
import {
  Radio,
  Gauge,
  Wifi,
  WifiOff,
  Activity,
  PlayCircle,
  StopCircle,
  Loader2
} from 'lucide-react';
import { toast } from 'sonner';

/**
 * LiveTelemetry - Sovereign Profile Shell
 * Dynamically loads bespoke dashboards based on the active game profile.
 */
export default function LiveTelemetry({ game, onTelemetryUpdate, onConnectionChange, onAnalyze }) {
  const [isConnected, setIsConnected] = useState(false);
  const [telemetryData, setTelemetryData] = useState(null);
  const [activeProfile, setActiveProfile] = useState(null);
  const [DashboardComponent, setDashboardComponent] = useState(null);
  const [loadingComponent, setLoadingComponent] = useState(false);

  // Map profile dashboard strings to actual dynamic imports
  // This registry allows the backend-provided profile to drive the UI
  const DASHBOARD_REGISTRY = {
    '@pmr/ui/PmrLiveDashboard.jsx': () => import('@pmr/ui/PmrLiveDashboard.jsx')
    // Future sims can be added here
  };

  /**
   * Effect: Subscribe to Electron Telemetry Stream
   */
  useEffect(() => {
    console.log('[LiveTelemetry] ⚡ Component mounted, setting up IPC subscription');
    console.log('[LiveTelemetry] electronAPI available?', !!window.electronAPI);
    console.log('[LiveTelemetry] electronAPI.on available?', !!window.electronAPI?.on);

    if (!window.electronAPI?.on) {
      console.error('[LiveTelemetry] ❌ electronAPI.on is NOT available!');
      return;
    }

    console.log('[LiveTelemetry] ✅ Calling window.electronAPI.on("telemetry:update", ...)');
    const cleanup = window.electronAPI.on('telemetry:update', (data) => {
      if (!data) return;

      // Data can come as raw object or wrapped in .sample property
      const sampleData = data.sample || data;

      // Keep one throttled log for verification
      if (!window._telLogCount) window._telLogCount = 0;
      if (window._telLogCount++ % 1200 === 0) {
        console.log('[LiveTelemetry] 📡 Activity detected:', {
          profile: sampleData?.profile?.id,
          rpm: Math.round(sampleData?.rpm)
        });
      }

      setTelemetryData(data);
      setIsConnected(true);

      // 🔍 Handle Profile Switching
      if (sampleData?.profile && (!activeProfile || activeProfile.id !== sampleData.profile.id)) {
        console.log('[LiveTelemetry] 🎯 Profile switch detected:', sampleData.profile);
        handleProfileSwitch(sampleData.profile);
      }

      if (onTelemetryUpdate) onTelemetryUpdate(sampleData);
    });

    console.log('[LiveTelemetry] 📝 Subscription registered, cleanup function:', typeof cleanup);

    return () => {
      console.log('[LiveTelemetry] 🧹 Component unmounting, cleaning up subscription');
      if (cleanup) cleanup();
    };
  }, [activeProfile, onTelemetryUpdate]);

  /**
   * Handle dynamic loading of the bespoke dashboard
   */
  const handleProfileSwitch = async (profile) => {
    setActiveProfile(profile);
    const dashboardPath = profile.ui?.dashboard;

    if (dashboardPath && DASHBOARD_REGISTRY[dashboardPath]) {
      setLoadingComponent(true);
      try {
        const module = await DASHBOARD_REGISTRY[dashboardPath]();
        setDashboardComponent(() => module.default);
        toast.success(`Loaded bespoke profile for ${profile.id.toUpperCase()}`);
      } catch (err) {
        console.error(`Failed to load dashboard: ${dashboardPath}`, err);
        toast.error(`Could not load bespoke dashboard for ${profile.id}`);
        setDashboardComponent(null);
      } finally {
        setLoadingComponent(false);
      }
    } else {
      setDashboardComponent(null);
    }
  };

  /**
   * Simple connection testing for UDP games (legacy fallback)
   */
  const [isTesting, setIsTesting] = useState(false);
  const testConnection = async () => {
    setIsTesting(true);
    // ... existing test logic if needed ...
    setIsTesting(false);
  };

  return (
    <div className="space-y-4">
      {/* 📡 Connection Status Bar */}
      <Card className="bg-white/5/50 border-white/10 backdrop-blur">
        <CardContent className="py-3 px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-1.5 rounded-full ${isConnected ? 'bg-green-500/20 text-green-500' : 'bg-white/10 text-white/60 animate-pulse'}`}>
              <Wifi className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs text-white/40 uppercase font-black tracking-widest">Intake Status</div>
              <div className="text-sm font-bold text-white">
                {isConnected ? `ACTIVE STREAM: ${activeProfile?.id?.toUpperCase() || game?.toUpperCase()}` : 'WAITING FOR DATA...'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {loadingComponent && <Loader2 className="w-4 h-4 text-cyan-500 animate-spin" />}
            <Badge className={isConnected ? "bg-green-500/20 text-green-400 border-green-500/30 font-mono" : "bg-white/10 text-white/20 border-white/15"}>
              {isConnected ? 'STABLE' : 'OFFLINE'}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* 🏎️ Dynamic Dashboard Shell */}
      <div className="min-h-[400px]">
        {loadingComponent ? (
          <div className="h-[400px] flex flex-col items-center justify-center space-y-4 bg-white/5/20 border border-dashed border-white/10 rounded-xl">
            <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
            <p className="text-white/40 font-mono text-xs uppercase tracking-widest animate-pulse">Initializing Bespoke Profile...</p>
          </div>
        ) : DashboardComponent ? (
          <Suspense fallback={<Loader2 className="w-8 h-8 animate-spin mx-auto mt-20" />}>
            <DashboardComponent
              data={telemetryData}
              onAnalyze={onAnalyze}
            />
          </Suspense>
        ) : isConnected ? (
          <div className="h-[400px] flex flex-col items-center justify-center bg-white/5/20 border border-dashed border-white/10 rounded-xl">
            <Activity className="w-12 h-12 text-white/20 mb-4" />
            <p className="text-white/60 font-medium">No Bespoke Dashboard Available</p>
            <p className="text-white/20 text-xs mt-1">Falling back to standard telemetry monitor...</p>
          </div>
        ) : (
          <div className="h-[400px] flex flex-col items-center justify-center text-center p-8 border border-dashed border-white/5 rounded-2xl">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
              <WifiOff className="w-8 h-8 text-white/30" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Awaiting Simulation Data</h3>
            <p className="text-white/40 max-w-sm text-sm">
              Launch your racing simulator and the sovereign intake will automatically detect the car and track.
            </p>
            <div className="mt-8 flex gap-3">
              <Badge className="bg-white/5 border-white/10 text-white/60">PMR</Badge>
              <Badge className="bg-white/5 border-white/10 text-white/60">ACC</Badge>
              <Badge className="bg-white/5 border-white/10 text-white/60">iRacing</Badge>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
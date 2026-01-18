import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { electronAPI } from '@shared/utils/electron-api-wrapper';
import { TELEMETRY_PROFILES } from '../config/telemetryProfiles';
import useWebSocketTelemetry from '@shared/hooks/useWebSocketTelemetry';
import { useAdapterController } from '../context/AdapterControllerContext.jsx';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';

const STATUS_COLORS = {
  running: 'bg-green-500/10 text-green-500 border-green-500/40',
  stopped: 'bg-amber-500/10 text-amber-500 border-amber-500/40',
  planned: 'bg-blue-500/10 text-blue-500 border-blue-500/40',
  error: 'bg-red-500/10 text-red-500 border-red-500/40',
};

const LAYER_COLORS = {
  supported: 'bg-green-500/10 text-green-500 border-green-500/40',
  planned: 'bg-blue-500/10 text-blue-500 border-blue-500/40',
  missing: 'bg-muted text-muted-foreground border-border',
};

function layerBadge(label, state) {
  const tone = state === true ? 'supported' : state === 'planned' ? 'planned' : 'missing';
  return (
    <span className={`text-[11px] px-2 py-1 rounded-full border ${LAYER_COLORS[tone]}`}>
      {label}
    </span>
  );
}

function capabilityPill(label) {
  return (
    <span className="text-[11px] px-2 py-1 rounded-full border border-border bg-muted/40 text-muted-foreground">
      {label}
    </span>
  );
}

function TelemetryAutoConfig() {
  const [adapters, setAdapters] = useState([]);
  const [statusByGame, setStatusByGame] = useState({});
  const [legacyAdapters, setLegacyAdapters] = useState([]);
  const [legacyStatus, setLegacyStatus] = useState({});
  const [error, setError] = useState(null);
  const [activeWsUrl, setActiveWsUrl] = useState(null);

  const {
    activeAdapter,
    busyId,
    confirmation,
    requestStart,
    requestStop,
    confirmSwitch,
    cancelSwitch,
    syncActiveFromStatus,
  } = useAdapterController();

  const isElectron = useMemo(() => electronAPI.isElectron, []);
  const { connected: wsConnected, stats: wsStats } = useWebSocketTelemetry(activeWsUrl, {
    enabled: Boolean(activeWsUrl),
  });

  useEffect(() => {
    if (!isElectron) return;
    refreshAdapters();

    // Listen for sim transitions and refresh status
    const unsubscribe = electronAPI.on?.('adapter:statusChange', () => {
      console.log('[UI] Sim transition detected, refreshing adapters...');
      refreshAdapters();
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isElectron, refreshAdapters]);

  const refreshAdapters = useCallback(async () => {
    try {
      setError(null);
      let latestStatus = {};
      const [listResult, legacyList] = await Promise.all([
        electronAPI.listAdapters(),
        electronAPI.listLegacyAdapters(),
      ]);

      if (listResult?.success) {
        setAdapters(listResult.data || []);
        const statuses = await Promise.all(
          (listResult.data || []).map(async (game) => {
            const res = await electronAPI.getAdapterStatus(game);
            return [game, res];
          })
        );
        const statusObj = Object.fromEntries(statuses);
        setStatusByGame(statusObj);
        latestStatus = statusObj;
      }

      const legacyArray = Array.isArray(legacyList) ? legacyList : [];
      setLegacyAdapters(legacyArray);
      const legacyStatuses = await Promise.all(
        legacyArray.map(async ({ id }) => [id, await electronAPI.statusLegacyAdapter(id)])
      );
      const legacyStatusObj = Object.fromEntries(legacyStatuses);
      setLegacyStatus(legacyStatusObj);
      syncActiveFromStatus(latestStatus, legacyStatusObj, legacyArray);
    } catch (err) {
      console.error('Failed to load adapter statuses', err);
      setError(err?.message || 'Unexpected error loading adapters');
    }
  }, [syncActiveFromStatus]);

  const handleStart = async (profile, isLegacy) => {
    const result = await requestStart({
      id: profile.id,
      name: profile.name,
      isLegacy,
      wsUrl: profile.wsUrl,
    });

    if (result.status === 'error' && result.error) {
      setError(result.error);
    }

    if (result.status === 'started') {
      setActiveWsUrl(profile.wsUrl || null);
      await refreshAdapters();
    }
  };

  const handleStop = async () => {
    const result = await requestStop();
    if (result.status === 'error' && result.error) {
      setError(result.error);
    }
    setActiveWsUrl(null);
    await refreshAdapters();
  };

  const handleConfirmSwitch = async (targetProfile) => {
    const desiredWs = targetProfile?.wsUrl;
    const res = await confirmSwitch();
    if (res.status === 'error' && res.error) {
      setError(res.error);
    }
    if (res.status === 'started') {
      setActiveWsUrl(desiredWs || null);
    }
    await refreshAdapters();
  };

  const statusLabel = (profile) => {
    const adapterStatus = legacyStatus[profile.id] || statusByGame[profile.id];
    if (profile.layers.autoStart === 'planned' || profile.layers.autoDescribe === 'planned') return 'Planned';
    const running = adapterStatus?.data?.isRunning ?? adapterStatus?.running;
    const sdkMissing = profile.requiresSdk && (adapterStatus?.errorReason === 'sdk_missing' || adapterStatus?.exitCode === 42);
    if (sdkMissing) return 'SDK missing';
    if (!adapterStatus?.success && running === undefined) return 'Not running';
    return running ? 'Running' : 'Ready';
  };

  const statusTone = (profile) => {
    const adapterStatus = legacyStatus[profile.id] || statusByGame[profile.id];
    if (profile.layers.autoStart === 'planned' || profile.layers.autoDescribe === 'planned') return STATUS_COLORS.planned;
    const running = adapterStatus?.data?.isRunning ?? adapterStatus?.running;
    const sdkMissing = profile.requiresSdk && (adapterStatus?.errorReason === 'sdk_missing' || adapterStatus?.exitCode === 42);
    if (sdkMissing) return STATUS_COLORS.error;
    if (!adapterStatus?.success && running === undefined) return STATUS_COLORS.stopped;
    return running ? STATUS_COLORS.running : STATUS_COLORS.stopped;
  };

  const healthStats = (gameId) => {
    const status = legacyStatus[gameId] || statusByGame[gameId];
    if (status?.health) {
      return {
        rate: status.health?.stats?.packetRate ?? status.health?.stats?.packetsPerSec ?? 0,
        dropRate: status.health?.stats?.dropRate ?? 0,
        uptime: status.health?.uptime ?? status.health?.stats?.uptime,
        packets: status.health?.stats?.packetsReceived ?? status.health?.stats?.packets ?? 0,
        lastPacketAgo: status.health?.freshnessMs ? status.health.freshnessMs / 1000 : null,
      };
    }
    if (!status?.success || !status.data) return null;
    const perf = status.data.performance || {};
    return {
      rate: perf.rates?.packetsPerSec ?? 0,
      dropRate: perf.rates?.dropRate ?? 0,
      uptime: perf.uptime ?? status.data.performance?.uptime,
      packets: perf.metrics?.packetsReceived ?? 0,
      lastPacketAgo: perf.timeSinceLastReport,
    };
  };

  const anyAdapters = adapters.length > 0 || legacyAdapters.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-semibold">Telemetry Auto-Config</h3>
          <p className="text-sm text-muted-foreground">
            Layered control (Describe, Start, Detect, Fix) for every sim.
          </p>
        </div>
        {isElectron && (
          <button
            onClick={refreshAdapters}
            className="text-sm px-3 py-2 rounded-md border border-border hover:bg-accent"
          >
            Refresh status
          </button>
        )}
      </div>

      {!isElectron && (
        <div className="bg-amber-500/10 text-amber-500 border border-amber-500/40 px-4 py-3 rounded-md text-sm">
          Running in browser mode. Launch DDRE Desktop to auto-start telemetry adapters.
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 text-red-500 border border-red-500/40 px-4 py-3 rounded-md text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {TELEMETRY_PROFILES.map((profile) => {
          const adapterRegistered =
            adapters.includes(profile.id) || legacyAdapters.find((a) => a.id?.toUpperCase?.() === profile.id || a.id === profile.id.toLowerCase());
          const adapterStatus = legacyStatus[profile.id] || statusByGame[profile.id];
          const sdkMissing = profile.requiresSdk && (adapterStatus?.errorReason === 'sdk_missing' || adapterStatus?.exitCode === 42);
          const statusText = statusLabel(profile);
          const statusStyle = statusTone(profile);
          const health = healthStats(profile.id);
          const canStart = profile.layers.autoStart === true;
          const detectSupported = profile.layers.autoDetect === true;
          const fixState = profile.layers.autoFix;
          const wsActive = activeWsUrl && profile.wsUrl && activeWsUrl === profile.wsUrl;
          const isLegacy = Boolean(legacyAdapters.find((a) => a.id?.toUpperCase?.() === profile.id || a.id === profile.id.toLowerCase()));
          const isActive = activeAdapter?.id?.toUpperCase?.() === profile.id;

          return (
            <div key={profile.id} className="bg-card border border-border rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-lg font-semibold">{profile.name}</div>
                  <div className="text-sm text-muted-foreground">{profile.id}</div>
                </div>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusStyle}`}>
                  {statusText}
                </span>
              </div>

              {isActive && (
                <div className="text-xs text-green-500 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" /> Active adapter
                </div>
              )}

              <div className="flex flex-wrap gap-2 text-[11px]">
                {layerBadge('Describe', profile.layers.autoDescribe)}
                {layerBadge('Start', profile.layers.autoStart)}
                {layerBadge('Detect', profile.layers.autoDetect)}
                {layerBadge('Fix', profile.layers.autoFix)}
              </div>

              <div className="text-sm text-muted-foreground space-y-1">
                <div className="font-semibold text-foreground">Telemetry</div>
                <div className="flex flex-wrap gap-2 text-xs">
                  {profile.telemetryType.map((t) => (
                    <React.Fragment key={t}>{capabilityPill(t)}</React.Fragment>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs pt-2">
                  <div className="bg-muted/40 rounded-md px-2 py-1">
                    <div className="text-muted-foreground">UDP</div>
                    <div className="font-semibold text-foreground">{profile.expectedPorts.udp ?? '—'}</div>
                  </div>
                  <div className="bg-muted/40 rounded-md px-2 py-1">
                    <div className="text-muted-foreground">WS</div>
                    <div className="font-semibold text-foreground">{profile.expectedPorts.ws ?? '—'}</div>
                  </div>
                  <div className="bg-muted/40 rounded-md px-2 py-1">
                    <div className="text-muted-foreground">HTTP</div>
                    <div className="font-semibold text-foreground">{profile.expectedPorts.http ?? '—'}</div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {profile.capabilities.map((cap) => (
                  <React.Fragment key={cap}>{capabilityPill(cap)}</React.Fragment>
                ))}
              </div>

              <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                {profile.instructions.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>

              {(profile.wsUrl || profile.httpUrl) && (
                <div className="text-xs text-muted-foreground space-y-1">
                  {profile.wsUrl && (
                    <div className="flex items-center justify-between gap-2">
                      <span>WS: {profile.wsUrl}</span>
                      <button
                        onClick={() => setActiveWsUrl(profile.wsUrl)}
                        className="px-2 py-1 rounded-md border border-border text-[11px]"
                      >
                        {wsActive ? 'Connected' : 'Connect'}
                      </button>
                    </div>
                  )}
                  {profile.httpUrl && <div>HTTP: {profile.httpUrl}</div>}
                </div>
              )}

              {health && (
                <div className="grid grid-cols-2 gap-2 text-xs bg-muted/30 rounded-md p-2">
                  <div>
                    <div className="text-muted-foreground">Packets/s</div>
                    <div className="font-semibold">{health.rate.toFixed(1)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Drop %</div>
                    <div className="font-semibold">{health.dropRate.toFixed(2)}%</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Packets</div>
                    <div className="font-semibold">{health.packets}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Last report</div>
                    <div className="font-semibold">{health.lastPacketAgo ? `${health.lastPacketAgo.toFixed(1)}s` : '—'}</div>
                  </div>
                </div>
              )}

              {wsActive && wsStats && (
                <div className="grid grid-cols-2 gap-2 text-[11px] bg-green-500/5 border border-green-500/30 rounded-md p-2">
                  <div>
                    <div className="text-muted-foreground">WS rate</div>
                    <div className="font-semibold">{wsStats.packetRate.toFixed(1)} pkt/s</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">WS last pkt</div>
                    <div className="font-semibold">{wsStats.lastPacketAgeSec ? `${wsStats.lastPacketAgeSec.toFixed(1)}s` : '—'}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">WS packets</div>
                    <div className="font-semibold">{wsStats.packets}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">WS connected</div>
                    <div className="font-semibold">{wsConnected ? 'Yes' : 'No'}</div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => handleStart(profile, isLegacy)}
                  disabled={!isElectron || !canStart || !adapterRegistered || busyId === profile.id || sdkMissing || isActive}
                  className="px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
                >
                  {busyId === profile.id ? 'Starting…' : sdkMissing ? 'SDK required' : isActive ? 'Active' : 'Start now'}
                </button>
                <button
                  onClick={handleStop}
                  disabled={!isElectron || !canStart || !adapterRegistered || busyId === profile.id || !isActive}
                  className="px-3 py-2 rounded-md border border-border text-sm disabled:opacity-50"
                >
                  Stop
                </button>
                <button
                  disabled={!detectSupported || sdkMissing}
                  className="px-3 py-2 rounded-md border border-dashed border-border text-sm disabled:opacity-50"
                >
                  {sdkMissing ? 'SDK missing' : 'Auto-detect'}
                </button>
                <button
                  disabled={fixState !== true}
                  className="px-3 py-2 rounded-md border border-dashed border-border text-sm disabled:opacity-50"
                >
                  Auto-fix{fixState === 'planned' ? ' (soon)' : ''}
                </button>
              </div>

              {!adapterRegistered && profile.layers.autoStart === true && (
                <div className="text-xs text-amber-500">
                  Adapter not registered yet; check Electron logs or restart the desktop app.
                </div>
              )}
              {sdkMissing && (
                <div className="text-xs text-red-500">
                  iRacing SDK not detected. Install iRSDK64.dll (iRacing SDK) to enable telemetry.
                </div>
              )}
              {profile.layers.autoStart === 'planned' && (
                <div className="text-xs text-muted-foreground">Adapter planned — coming soon.</div>
              )}
            </div>
          );
        })}
      </div>

      {isElectron && anyAdapters && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Registered adapters: {adapters.join(', ') || legacyAdapters.map((a) => a.id).join(', ') || 'none'}</span>
          <span>•</span>
          <button
            onClick={() => electronAPI.startAllAdapters()}
            className="underline hover:text-foreground"
          >
            Start all
          </button>
          <span>•</span>
          <button
            onClick={() => electronAPI.stopAllAdapters()}
            className="underline hover:text-foreground"
          >
            Stop all
          </button>
        </div>
      )}

      {confirmation && (
        <AlertDialog open onOpenChange={(open) => { if (!open) cancelSwitch(); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Switch telemetry adapter?</AlertDialogTitle>
              <AlertDialogDescription>
                Switching to {confirmation.target.name} will stop {confirmation.current.name}. Continue?
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={cancelSwitch}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => handleConfirmSwitch(confirmation.target)}>Switch</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}

export default TelemetryAutoConfig;

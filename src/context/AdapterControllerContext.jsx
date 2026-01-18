/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { electronAPI } from '@shared/utils/electron-api-wrapper';
import { TELEMETRY_PROFILES } from '../config/telemetryProfiles';

const AdapterControllerContext = createContext(null);

function resolveName(id) {
  const profile = TELEMETRY_PROFILES.find((p) => p.id === id);
  return profile?.name || id;
}

function normalizeInfo(adapter) {
  if (!adapter) return null;
  const id = adapter.id || adapter.game || adapter.name;
  if (!id) return null;
  return {
    id,
    name: adapter.name || resolveName(id),
    isLegacy: Boolean(adapter.isLegacy),
    wsUrl: adapter.wsUrl,
  };
}

export function AdapterControllerProvider({ children }) {
  const [activeAdapter, setActiveAdapter] = useState(null); // { id, name, isLegacy }
  const [busyId, setBusyId] = useState(null);
  const [confirmation, setConfirmation] = useState(null); // { current, target }
  const [error, setError] = useState(null);

  const startAdapter = useCallback(async (info) => {
    const adapter = normalizeInfo(info);
    if (!adapter) return { status: 'error', error: 'Invalid adapter' };
    try {
      setBusyId(adapter.id);
      setError(null);
      const res = adapter.isLegacy
        ? await electronAPI.startLegacyAdapter(adapter.id)
        : await electronAPI.startAdapter(adapter.id);

      if (res && res.success === false && res.error) {
        throw new Error(res.error);
      }

      setActiveAdapter(adapter);
      return { status: 'started', adapter };
    } catch (err) {
      setError(err?.message || 'Failed to start adapter');
      return { status: 'error', error: err?.message };
    } finally {
      setBusyId(null);
    }
  }, []);

  const stopAdapter = useCallback(async (info) => {
    const adapter = normalizeInfo(info || activeAdapter);
    if (!adapter) return { status: 'noop' };
    try {
      setBusyId(adapter.id);
      setError(null);
      const res = adapter.isLegacy
        ? await electronAPI.stopLegacyAdapter(adapter.id)
        : await electronAPI.stopAdapter(adapter.id);

      if (res && res.success === false && res.error) {
        throw new Error(res.error);
      }

      setActiveAdapter(null);
      return { status: 'stopped' };
    } catch (err) {
      setError(err?.message || 'Failed to stop adapter');
      return { status: 'error', error: err?.message };
    } finally {
      setBusyId(null);
    }
  }, [activeAdapter]);

  const requestStart = useCallback(
    async (adapter, options = {}) => {
      const target = normalizeInfo(adapter);
      if (!target) return { status: 'error', error: 'Invalid adapter' };
      if (busyId) return { status: 'busy' };
      if (activeAdapter && activeAdapter.id === target.id) {
        return { status: 'noop' };
      }

      // If another adapter is running and we are not forcing, prompt confirmation
      if (activeAdapter && activeAdapter.id !== target.id && !options.force) {
        setConfirmation({ current: activeAdapter, target });
        return { status: 'confirming' };
      }

      // Either nothing active or force switch
      return startAdapter(target);
    },
    [activeAdapter, busyId, startAdapter]
  );

  const requestStop = useCallback(async () => {
    if (!activeAdapter) return { status: 'noop' };
    return stopAdapter(activeAdapter);
  }, [activeAdapter, stopAdapter]);

  const confirmSwitch = useCallback(async () => {
    if (!confirmation) return { status: 'noop' };
    const { current, target } = confirmation;
    setConfirmation(null);

    await stopAdapter(current);
    return startAdapter(target);
  }, [confirmation, startAdapter, stopAdapter]);

  const cancelSwitch = useCallback(() => {
    setConfirmation(null);
  }, []);

  const syncActiveFromStatus = useCallback(
    (statusByGame = {}, legacyStatus = {}, legacyAdapters = []) => {
      const legacyIds = new Set((legacyAdapters || []).map((a) => a.id?.toLowerCase?.() || a.id));

      const runningModern = Object.entries(statusByGame).find(([, st]) => {
        const running = st?.data?.isRunning ?? st?.running;
        return running;
      });

      const runningLegacy = Object.entries(legacyStatus).find(([, st]) => st?.running);

      let found = null;
      if (runningModern) {
        const [id, st] = runningModern;
        found = { 
          id, 
          isLegacy: legacyIds.has(id.toLowerCase()), 
          name: resolveName(id),
          currentSession: st?.data?.session || null,
          detectedGame: st?.data?.detectedGame || null
        };
      } else if (runningLegacy) {
        const [id] = runningLegacy;
        found = { id, isLegacy: true, name: resolveName(id) };
      }

      // Update if found something different, or if we had something that is now gone
      if (JSON.stringify(found) !== JSON.stringify(activeAdapter)) {
        setActiveAdapter(found);
      }
    },
    [activeAdapter]
  );

  const value = useMemo(
    () => ({
      activeAdapter,
      busyId,
      confirmation,
      error,
      requestStart,
      requestStop,
      confirmSwitch,
      cancelSwitch,
      syncActiveFromStatus,
    }),
    [activeAdapter, busyId, confirmation, error, requestStart, requestStop, confirmSwitch, cancelSwitch, syncActiveFromStatus]
  );

  return (
    <AdapterControllerContext.Provider value={value}>
      {children}
    </AdapterControllerContext.Provider>
  );
}

export function useAdapterController() {
  const ctx = useContext(AdapterControllerContext);
  if (!ctx) {
    throw new Error('useAdapterController must be used within AdapterControllerProvider');
  }
  return ctx;
}

export default AdapterControllerContext;

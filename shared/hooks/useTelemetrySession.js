/**
 * useTelemetrySession - Generic hook for simulator telemetry
 * 
 * Generalizes the iRacing telemetry flow to support any simulator via gameId.
 * Follows the "Cathedral Telemetry Golden Path" doctrine.
 */

import { useEffect, useState, useCallback, useRef } from 'react';

export function useTelemetrySession(gameId = 'iracing') {
  const [ctx, setCtx] = useState(null);
  const [telemetryFrame, setTelemetryFrame] = useState(null);
  const [lastLapComplete, setLastLapComplete] = useState(null);
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [aiCoaching, setAiCoaching] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const unsubscribers = [];

    // 🛡️ Guard: Short-circuit if gameId is null/undefined to prevent IPC errors
    if (!gameId) {
      console.warn('[useTelemetrySession] gameId is null/undefined, skipping subscription');
      return () => { mountedRef.current = false; };
    }

    // Check if API is available
    if (!window.electronAPI?.liveTelemetry) {
      console.warn('[useTelemetrySession] electronAPI.liveTelemetry not available');
      return () => { mountedRef.current = false; };
    }

    // Initial context fetch
    window.electronAPI.liveTelemetry.getContext(gameId).then((result) => {
      if (mountedRef.current && result?.success) {
        setCtx(result.context);
      }
    }).catch((err) => {
      console.warn(`[useTelemetrySession] Failed to get initial context for ${gameId}:`, err);
    });


    // Subscribe to session context updates (5Hz)
    const unsubContext = window.electronAPI.liveTelemetry.onContext(gameId, (context) => {
      if (mountedRef.current) {
        setCtx(context);
      }
    });
    unsubscribers.push(unsubContext);

    // Subscribe to telemetry frames (30Hz)
    const unsubFrame = window.electronAPI.liveTelemetry.onFrame(gameId, (frame) => {
      // 🛡️ Anti-Flicker: Ignore empty or invalid frames
      if (!frame || (!frame.carState && !frame.raw)) return;

      if (mountedRef.current) {
        setTelemetryFrame(frame);
      }
    });
    unsubscribers.push(unsubFrame);

    // Subscribe to lap completion events
    const unsubLap = window.electronAPI.liveTelemetry.onLapComplete(gameId, (lapSummary) => {
      if (mountedRef.current) {
        setLastLapComplete(lapSummary);
      }
    });
    unsubscribers.push(unsubLap);

    // Subscribe to analysis updates
    const unsubAnalysis = window.electronAPI.liveTelemetry.onAnalysisUpdated(gameId, (update) => {
      if (mountedRef.current) {
        setLastAnalysis(update);
      }
    });
    unsubscribers.push(unsubAnalysis);

    // 🧠 Subscribe to real-time AI Coaching
    const unsubCoaching = window.electronAPI.liveTelemetry.onAiCoaching?.(gameId, (update) => {
      if (mountedRef.current) {
        setAiCoaching(update);
      }
    });
    unsubscribers.push(unsubCoaching);

    return () => {
      mountedRef.current = false;
      unsubscribers.forEach((unsub) => {
        if (typeof unsub === 'function') unsub();
      });
    };
  }, [gameId]);

  // Coaching mode setter
  const setCoachingMode = useCallback((mode) => {
    if (window.electronAPI?.liveTelemetry?.setCoachingMode) {
      return window.electronAPI.liveTelemetry.setCoachingMode(gameId, mode);
    }
    return Promise.reject(new Error('API not available'));
  }, [gameId]);

  // Force refresh context
  const refreshContext = useCallback(() => {
    if (window.electronAPI?.liveTelemetry?.getContext) {
      return window.electronAPI.liveTelemetry.getContext(gameId).then((result) => {
        if (result?.success) {
          setCtx(result.context);
        }
        return result;
      });
    }
    return Promise.reject(new Error('API not available'));
  }, [gameId]);

  // Return loading state if no context yet
  if (!ctx) {
    return {
      frame: {
        carState: {},
        signals: { throttle: {}, brake: {}, clutch: {} },
        position: {},
        tyres: { LF: {}, RF: {}, LR: {}, RR: {} },
        flags: {},
        raw: {}
      },
      session: {
        trackName: 'Unknown',
        carName: 'Unknown',
        sessionType: 'Practice',
        bestLapTime: 0,
        lastLapTime: 0,
        lapCount: 0
      },
      state: {
        isLoading: true,
        isConnected: false,
        isLive: false,
        isReplay: false,
        sessionId: null,
        latency: 0
      },
      setCoachingMode: () => Promise.resolve(),
      refreshContext: () => Promise.resolve()
    };
  }

  // Destructure telemetry frame for normalization
  const tf = telemetryFrame || {};
  const cs = tf.carState || {};
  const pos = tf.position || {};
  const raw = tf.raw || {};
  const flags = tf.flags || {};

  // Normalize Unified Telemetry Sample (The Golden Path Contract)
  const frame = {
    carState: {
      speedKph: cs.speedKph ?? tf.speed ?? raw.speed ?? ctx.live?.speed ?? 0,
      gear: cs.gear ?? tf.gear ?? raw.gear ?? ctx.live?.gear ?? 0,
      rpm: cs.rpm ?? tf.rpm ?? raw.rpm ?? ctx.live?.rpm ?? 0,
      steeringAngle: cs.steeringAngle ?? tf.steering ?? raw.steering ?? ctx.live?.steering ?? 0,
    },
    signals: {
      throttle: { pedal: Math.round((cs.throttle ?? tf.throttle ?? raw.throttle ?? ctx.live?.throttle ?? 0) * ((cs.throttle || 0) <= 1 ? 100 : 1)) },
      brake: { pedal: Math.round((cs.brake ?? tf.brake ?? raw.brake ?? ctx.live?.brake ?? 0) * ((cs.brake || 0) <= 1 ? 100 : 1)) },
      clutch: { pedal: Math.round((cs.clutch ?? tf.clutch ?? raw.clutch ?? ctx.live?.clutch ?? 0) * ((cs.clutch || 0) <= 1 ? 100 : 1)) },
    },
    position: {
      lapDistPct: pos.lapDistPct ?? tf.lapDistPct ?? ctx.live?.lapDistPct ?? 0,
      lap: pos.lap ?? tf.currentLap ?? ctx.lap?.currentLap ?? 0,
      lapTime: tf.currentLapTime ?? ctx.lap?.currentLapTime ?? 0,
    },
    tyres: {
      LF: {
        temp: tf.tireTemps?.LF?.mid || raw.tempLF || 0,
        inner: tf.tireTemps?.LF?.inner || 0,
        mid: tf.tireTemps?.LF?.mid || 0,
        outer: tf.tireTemps?.LF?.outer || 0,
        pressure: raw.pressLF || 0,
        wear: raw.wearLF || 0
      },
      RF: {
        temp: tf.tireTemps?.RF?.mid || raw.tempRF || 0,
        inner: tf.tireTemps?.RF?.inner || 0,
        mid: tf.tireTemps?.RF?.mid || 0,
        outer: tf.tireTemps?.RF?.outer || 0,
        pressure: raw.pressRF || 0,
        wear: raw.wearRF || 0
      },
      LR: {
        temp: tf.tireTemps?.LR?.mid || raw.tempLR || 0,
        inner: tf.tireTemps?.LR?.inner || 0,
        mid: tf.tireTemps?.LR?.mid || 0,
        outer: tf.tireTemps?.LR?.outer || 0,
        pressure: raw.pressLR || 0,
        wear: raw.wearLR || 0
      },
      RR: {
        temp: tf.tireTemps?.RR?.mid || raw.tempRR || 0,
        inner: tf.tireTemps?.RR?.inner || 0,
        mid: tf.tireTemps?.RR?.mid || 0,
        outer: tf.tireTemps?.RR?.outer || 0,
        pressure: raw.pressRR || 0,
        wear: raw.wearRR || 0
      },
    },
    flags: {
      onTrack: flags.onTrack ?? tf.onTrack ?? ctx.live?.onTrack ?? false,
      inPits: flags.isInPit ?? tf.inPits ?? ctx.live?.inPits ?? false,
    },
    raw: tf.raw || {}
  };

  const session = {
    trackName: ctx.session?.trackName || ctx.track?.name || 'Unknown Track',
    carName: ctx.session?.carName || ctx.car?.name || 'Unknown Car',
    sessionType: ctx.session?.sessionType || 'Practice',
    bestLapTime: ctx.lap?.bestLapTime || 0,
    lastLapTime: ctx.lap?.lastLapTime || 0,
    lapCount: ctx.lap?.lapCount || 0,
    lastLapComplete,
    lastAnalysis,
    aiCoaching,
  };

  const state = {
    isLoading: !ctx,
    isConnected: !!ctx && (ctx?.live?.onTrack || ctx?.live?.inPits || ctx?.lap?.currentLap > 0 || !!ctx?.session?.trackName),
    isLive: !tf.isReplay,
    isReplay: !!tf.isReplay,
    sessionId: ctx?.session?.sessionId || null,
    latency: ctx?.meta?.lastUpdated ? Date.now() - ctx.meta.lastUpdated : 0
  };

  return {
    frame,
    session,
    state,
    setCoachingMode,
    refreshContext,
    // Keep raw context for legacy needs, but discourage its use
    _rawContext: ctx
  };
}

export default useTelemetrySession;

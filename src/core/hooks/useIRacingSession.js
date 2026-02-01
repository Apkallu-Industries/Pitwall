/**
 * useIRacingSession - Global hook for iRacing session context
 * 
 * Provides the full IRacingSessionContext to any React component.
 * Subscribes to:
 * - session:context (5Hz) - Full context snapshot
 * - telemetry:frame (30Hz) - Live telemetry for gauges
 * - lap:complete - Lap completion events
 * - analysis:updated - Analysis results
 * - telemetry:corners - Per-lap corner metrics (entry/apex/exit)
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { cornersPayloadToPerformances } from '@/sims/iRacing/utils/cornerPerformanceAdapter';

export function useIRacingSession() {
  const [ctx, setCtx] = useState(null);
  const [telemetryFrame, setTelemetryFrame] = useState(null);
  const [lastLapComplete, setLastLapComplete] = useState(null);
  const [lastAnalysis, setLastAnalysis] = useState(null);
  const [lastCorners, setLastCorners] = useState(null);
  const [cornerPerformances, setCornerPerformances] = useState([]);
  const mountedRef = useRef(true);
  const sessionKeyRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    const unsubscribers = [];

    // Check if API is available
    if (!window.electronAPI?.iracing) {
      console.warn('[useIRacingSession] electronAPI.iracing not available');
      return () => { mountedRef.current = false; };
    }

    // Initial context fetch
    window.electronAPI.iracing.getContext().then((result) => {
      if (mountedRef.current && result.success) {
        setCtx(result.context);
      }
    }).catch((err) => {
      console.warn('[useIRacingSession] Failed to get initial context:', err);
    });

    // Subscribe to session context updates (5Hz)
    if (window.electronAPI.iracing.onSessionContext) {
      const unsub = window.electronAPI.iracing.onSessionContext((context) => {
        if (mountedRef.current) {
          setCtx(context);
        }
      });
      unsubscribers.push(unsub);
    }

    // Subscribe to telemetry frames (30Hz)
    if (window.electronAPI.iracing.onTelemetryFrame) {
      const unsub = window.electronAPI.iracing.onTelemetryFrame((frame) => {
        if (mountedRef.current) {
          setTelemetryFrame(frame);
        }
      });
      unsubscribers.push(unsub);
    }

    // Subscribe to lap completion events
    if (window.electronAPI.iracing.onLapComplete) {
      const unsub = window.electronAPI.iracing.onLapComplete((lapSummary) => {
        if (mountedRef.current) {
          setLastLapComplete(lapSummary);
        }
      });
      unsubscribers.push(unsub);
    }

    // Subscribe to analysis updates
    if (window.electronAPI.iracing.onAnalysisUpdated) {
      const unsub = window.electronAPI.iracing.onAnalysisUpdated((update) => {
        if (mountedRef.current) {
          setLastAnalysis(update);
        }
      });
      unsubscribers.push(unsub);
    }

    // Subscribe to per-corner metrics (per lap)
    if (window.electronAPI.iracing.onCorners) {
      const unsub = window.electronAPI.iracing.onCorners((cornerPayload) => {
        if (mountedRef.current) {
          setLastCorners(cornerPayload);
          
          // Convert and accumulate corner performances for useSessionSummary
          const currentKey = `${cornerPayload.sessionId}:${ctx?.driver?.driverId || 'unknown'}`;
          
          // Reset accumulator if session changed
          if (sessionKeyRef.current !== currentKey) {
            sessionKeyRef.current = currentKey;
            setCornerPerformances([]);
          }
          
          // Convert backend format to CornerPerformance[] and append
          try {
            const newPerformances = cornersPayloadToPerformances(cornerPayload);
            setCornerPerformances(prev => [...prev, ...newPerformances]);
          } catch (error) {
            console.warn('[useIRacingSession] Failed to convert corner payload:', error);
          }
        }
      });
      unsubscribers.push(unsub);
    }

    return () => {
      mountedRef.current = false;
      unsubscribers.forEach((unsub) => {
        if (typeof unsub === 'function') unsub();
      });
    };
  }, [ctx?.driver?.driverId]); // Re-subscribe if driver changes (session transition)

  // Coaching mode setter
  const setCoachingMode = useCallback((mode) => {
    if (window.electronAPI?.iracing?.setCoachingMode) {
      return window.electronAPI.iracing.setCoachingMode(mode);
    }
    return Promise.reject(new Error('API not available'));
  }, []);

  // Reset session (useful for testing/dev)
  const resetSession = useCallback(() => {
    setCornerPerformances([]);
    sessionKeyRef.current = null;
  }, []);

  // Force refresh context
  const refreshContext = useCallback(() => {
    if (window.electronAPI?.iracing?.getContext) {
      return window.electronAPI.iracing.getContext().then((result) => {
        if (result.success) {
          setCtx(result.context);
        }
        return result;
      });
    }
    return Promise.reject(new Error('API not available'));
  }, []);

  // Return null if no context yet
  if (!ctx) {
    return null;
  }

  // Return object matching new schema
  // Use live frame data for real-time gauges, context for everything else
  // Handle both flat format and nested Cathedral format (carState, position, flags)
  const tf = telemetryFrame || {};
  const cs = tf.carState || {};
  const pos = tf.position || {};
  const flags = tf.flags || {};
  const raw = tf.raw || {};

  return {
    // Full context reference
    context: ctx,

    // Live frame (minimal payload for gauges, 30Hz)
    liveFrame: {
      speed: cs.speedKph ?? tf.speed ?? raw.speed ?? ctx.live?.speed ?? 0,
      throttle: Math.round((cs.throttle ?? tf.throttle ?? raw.throttle ?? ctx.live?.throttle ?? 0) * (cs.throttle <= 1 ? 100 : 1)),
      brake: Math.round((cs.brake ?? tf.brake ?? raw.brake ?? ctx.live?.brake ?? 0) * (cs.brake <= 1 ? 100 : 1)),
      clutch: Math.round((cs.clutch ?? tf.clutch ?? raw.clutch ?? ctx.live?.clutch ?? 0) * (cs.clutch <= 1 ? 100 : 1)),
      steering: cs.steeringAngle ?? tf.steering ?? raw.steering ?? ctx.live?.steering ?? 0,
      lapDistPct: pos.lapDistPct ?? tf.lapDistPct ?? ctx.live?.lapDistPct ?? 0,
      delta: tf.delta ?? ctx.live?.delta ?? 0,
      onTrack: flags.onTrack ?? tf.onTrack ?? ctx.live?.onTrack ?? false,
      inPits: flags.isInPit ?? tf.inPits ?? ctx.live?.inPits ?? false,
      currentLap: pos.lap ?? tf.currentLap ?? ctx.lap?.currentLap ?? null,
      currentLapTime: tf.currentLapTime ?? ctx.lap?.currentLapTime ?? 0,
    },

    // Connection status
    isConnected: ctx.live?.onTrack || ctx.live?.inPits || ctx.lap?.currentLap !== null,

    // Lap info
    lastLapComplete: lastLapComplete || ctx.lap?.lastCompletedLap || null,
    lastLapTime: ctx.lap?.lastLapTime || ctx.lap?.lastCompletedLap?.lapTime || null,
    bestLapTime: ctx.lap?.bestLapTime || ctx.lap?.bestLap?.lapTime || null,

    // Last analysis event
    lastAnalysis,

    // Latest per-corner metrics payload from SessionEngine (per completed lap)
    lastCorners,

    // Accumulated corner performances for session summary (bridges backend -> useSessionSummary)
    cornerPerformances,

    // Helper methods
    setCoachingMode,
    refreshContext,
    resetSession,
  };
}

export default useIRacingSession;

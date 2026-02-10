/**
 * useIracingTelemetry - Native hook for iRacing simulator telemetry
 * 
 * Each sim is sovereign. No unified models.
 */

import { useEffect, useState, useRef } from 'react';
import { cornersPayloadToPerformances } from '@/sims/iRacing/utils/cornerPerformanceAdapter';

export function useIracingTelemetry() {
    const [ctx, setCtx] = useState(null);
    const [frame, setFrame] = useState(null);
    const [heartbeat, setHeartbeat] = useState({ count: 0, ts: 0 });
    const [lastLapCompleteEvent, setLastLapCompleteEvent] = useState(null);
    const [lastCorners, setLastCorners] = useState(null);
    const [lastCompleteCorners, setLastCompleteCorners] = useState(null);
    const [cornerHistory, setCornerHistory] = useState([]);
    const [selectedCornerLap, setSelectedCornerLap] = useState(null);
    const [liveCornerDraft, setLiveCornerDraft] = useState(null);
    const [cornerPerformances, setCornerPerformances] = useState([]);
    const [cornerTimelines, setCornerTimelines] = useState(null);
    const [coachingHooks, setCoachingHooks] = useState(null);
    const mountedRef = useRef(true);
    const sessionRef = useRef(null); // Stable session reference
    const lastUiCommitRef = useRef(performance.now());
    const cornerSessionKeyRef = useRef(null);
    const cornerHistoryRef = useRef([]);
    const lastCompleteRef = useRef(null);
    const liveCornerDraftRef = useRef(null);
    const selectedCornerLapRef = useRef(null);
    const cornerViewSessionRef = useRef(null);

    useEffect(() => {
        mountedRef.current = true;
        const gameId = 'iracing';
        const unsub_list = [];
        let contextRetryTimer = null;
        let cornerResetTimer = null;
        let lapRefreshTimer = null;

        if (!window.electronAPI?.liveTelemetry) {
            console.warn('[useIracingTelemetry] electronAPI.liveTelemetry not available');
            return () => { mountedRef.current = false; };
        }

        // 1. Context Subscription (includes initial)
        const unsubContext = window.electronAPI.liveTelemetry.onContext(gameId, (context) => {
            if (mountedRef.current) {
                setCtx(context);
                // Update stable session ref for downstream consumers
                if (context) {
                    sessionRef.current = {
                        ...context.session,
                        bestLap: context.lap?.bestLap,
                        bestLapTime: context.lap?.bestLap?.lapTime || 0,
                        lastLapTime: context.lap?.lastCompletedLap?.lapTime || 0,
                        lastLapComplete: context.lap?.lastCompletedLap,
                        laps: Array.isArray(context.lap?.lastNLaps) ? context.lap.lastNLaps : [],
                        totalLaps: context.lap?.totalLapsComplete || 0,
                        history: context.driver?.history,
                        archetype: context.driver?.style?.archetype
                    };
                }
            }
        });
        unsub_list.push(unsubContext);

        // 3. Telemetry Frame Subscription (UI throttled to 5Hz, ingestion at max)
        let lastFrameTime = 0;
        let latestFrame = null;
        let uiUpdateMs = 100; // Adaptive UI update rate
        let lastHeartbeatAt = 0;

        // Receive all frames at max rate for processing/storage
        const unsubFrame = window.electronAPI.liveTelemetry.onFrame(gameId, (frameData) => {
            latestFrame = frameData; // Always store latest for max accuracy

            const onTrack = frameData?.flags?.onTrack || frameData?.state_on_track || false;
            const speed = frameData?.carState?.speedKph || frameData?.core_speed || 0;

            // Detect renderer stall: if time since last UI commit is large, slow down further to unblock main thread
            const stallMs = Date.now() - lastUiCommitRef.current;
            const degraded = stallMs > 1200;

            // Adaptive UI throttle: faster on track, slower in pits/idle, even slower if renderer appears stalled
            uiUpdateMs = degraded ? 400 : ((onTrack && speed > 10) ? 100 : 250);

            const now = Date.now();
            if (now - lastFrameTime > uiUpdateMs) {
                if (mountedRef.current) {
                    setFrame(latestFrame);
                    lastUiCommitRef.current = now;
                }
                lastFrameTime = now;
            }

            // Lightweight heartbeat for UI to show pulses without heavy renders
            if (now - lastHeartbeatAt > 750) {
                lastHeartbeatAt = now;
                if (mountedRef.current) setHeartbeat(h => ({ count: h.count + 1, ts: now }));
            }
        });
        unsub_list.push(unsubFrame);

        // 4. Corner metrics (per completed lap) for analytics/summary
        if (window.electronAPI?.iracing?.onCorners) {
            const unsubCorners = window.electronAPI.iracing.onCorners((cornerPayload) => {
                if (!mountedRef.current || !cornerPayload) return;
                
                // DIAGNOSTIC: Log corner payload arrival
                const sampleCorner = cornerPayload.corners?.[0];
                console.log(`[useIracingTelemetry] 🔄 CORNERS received: lap=${cornerPayload.lapNumber} count=${cornerPayload.corners?.length || 0} sample=${sampleCorner ? `${sampleCorner.id}: entry=${sampleCorner.entrySpeed?.toFixed(0)}` : 'none'}`);

                const normalizedCornerPayload = {
                    ...cornerPayload,
                    sessionId: cornerPayload.sessionId || ctx?.session?.sessionId || sessionRef.current?.sessionId || 'unknown',
                    orderedCorners: cornerPayload.orderedCorners || cornerPayload.corners
                };

                lastCompleteRef.current = normalizedCornerPayload;
                setLastCompleteCorners(normalizedCornerPayload);
                setLiveCornerDraft(null);
                liveCornerDraftRef.current = null;

                setCornerHistory(prev => {
                    const filtered = prev.filter(entry => !(entry.sessionId === normalizedCornerPayload.sessionId && entry.lapNumber === normalizedCornerPayload.lapNumber));
                    const next = [normalizedCornerPayload, ...filtered].slice(0, 20);
                    cornerHistoryRef.current = next;
                    return next;
                });

                if (!selectedCornerLapRef.current || selectedCornerLapRef.current === normalizedCornerPayload.lapNumber) {
                    setLastCorners(normalizedCornerPayload);
                }

                const currentKey = `${normalizedCornerPayload.sessionId}:${ctx?.driver?.driverId || 'unknown'}`;
                if (cornerSessionKeyRef.current !== currentKey) {
                    cornerSessionKeyRef.current = currentKey;
                    setCornerPerformances([]);
                }

                try {
                    const newPerf = cornersPayloadToPerformances(cornerPayload);
                    setCornerPerformances(prev => [...prev, ...newPerf]);

                    // Console debugger: log per-corner official names and scores for this lap
                    const debugLine = (cornerPayload.corners || []).map((c, idx) => {
                        const turnLabel = c.name?.startsWith('T') ? c.name : `T${idx + 1} ${c.name || 'Corner'}`;
                        const score = typeof c.score === 'number' ? Math.round(c.score) : '—';
                        return `${turnLabel}: ${score}`;
                    }).join(' | ');
                    console.info(`[CornerDebug][Lap ${cornerPayload.lapNumber}] ${debugLine}`);
                } catch (e) {
                    console.warn('[useIracingTelemetry] failed to map corners payload', e);
                }
            });
            unsub_list.push(unsubCorners);
        }

        // 4b. Real-time Corner Mastery (Stage 3 scoring)
        if (window.electronAPI?.iracing?.onCornerPerformance) {
            const unsubCornerLive = window.electronAPI.iracing.onCornerPerformance((data) => {
                if (!mountedRef.current || !data) return;

                // Maintain a live draft of the in-progress lap without replacing the last completed lap view
                setLiveCornerDraft(prev => {
                    const base = prev || {
                        sessionId: data.sessionId || ctx?.session?.sessionId || sessionRef.current?.sessionId,
                        lapNumber: data.lapNumber,
                        corners: [],
                        orderedCorners: []
                    };

                    // Normalize physics metrics to match CornerAnalyticsPanel expectations
                    const metrics = {
                        id: data.cornerId,
                        name: data.cornerName,
                        score: data.score.overall,
                        entrySpeed: data.metrics.entrySpeed,
                        apexSpeed: data.metrics.minSpeed,
                        exitSpeed: data.metrics.exitSpeed,
                        timeMs: 0, // Not available in real-time pass
                        deltaMs: 0
                    };

                    const updatedCorners = [...(base.corners || [])];
                    const existingIdx = updatedCorners.findIndex(c => (c.id === data.cornerId || c.cornerId === data.cornerId));

                    if (existingIdx >= 0) {
                        updatedCorners[existingIdx] = metrics;
                    } else {
                        updatedCorners.push(metrics);
                    }

                    const draft = { ...base, corners: updatedCorners };
                    liveCornerDraftRef.current = draft;

                    // Only show live drafts when there is no completed lap yet, or when the user explicitly selected this lap
                    if ((!lastCompleteRef.current && selectedCornerLapRef.current === null) || selectedCornerLapRef.current === draft.lapNumber) {
                        setLastCorners(draft);
                    }

                    return draft;
                });
            });
            unsub_list.push(unsubCornerLive);
        }

        // 4c. Phase 2C: Corner Timelines (Layer 3 — micro-telemetry + fingerprint)
        if (window.electronAPI?.iracing?.onCornerTimelines) {
            const unsubTimelines = window.electronAPI.iracing.onCornerTimelines((data) => {
                if (!mountedRef.current || !data) return;
                console.log(`[useIracingTelemetry] 🧠 CORNER TIMELINES: lap=${data.lapNumber} count=${data.timelines?.length || 0}`);
                
                // Store as a map keyed by cornerID for O(1) lookup in CornerDeepDive
                const timelineMap = {};
                const timelines = data.timelines || data;
                if (Array.isArray(timelines)) {
                    for (const tl of timelines) {
                        const key = tl.cornerID || tl._cornerID || `T${tl.cornerNumber}`;
                        timelineMap[key] = tl;
                    }
                }
                setCornerTimelines(timelineMap);
            });
            unsub_list.push(unsubTimelines);
        }

        // 4d. Phase 2C: Coaching Hooks (Layer 4 — brake/apex/exit insights + quickTip)
        if (window.electronAPI?.iracing?.onCoachingHooks) {
            const unsubCoaching = window.electronAPI.iracing.onCoachingHooks((data) => {
                if (!mountedRef.current || !data) return;
                const hooks = data.hooks || data;
                console.log(`[useIracingTelemetry] 🎯 COACHING HOOKS: lap=${data.lapNumber} count=${Array.isArray(hooks) ? hooks.length : 0}`);
                
                // Store as a map keyed by cornerID for O(1) lookup, with array fallback
                const hookMap = {};
                if (Array.isArray(hooks)) {
                    for (const hook of hooks) {
                        const key = hook._cornerID || `T${hook.cornerNumber}`;
                        hookMap[key] = hook;
                    }
                }
                setCoachingHooks(hookMap);
            });
            unsub_list.push(unsubCoaching);
        }

        // 5. Lap complete events: refresh context + bump heartbeat to force render
        if (window.electronAPI?.iracing?.onLapComplete) {
            const unsubLap = window.electronAPI.iracing.onLapComplete((lapSummary) => {
                if (!mountedRef.current) return;
                
                // DIAGNOSTIC: Log lap complete arrival with sectors
                const sectorsStr = lapSummary?.sectors ? `[${lapSummary.sectors.map(s => (s/1000).toFixed(3)).join(', ')}]` : 'none';
                console.log(`[useIracingTelemetry] 🏁 LAP COMPLETE: lap=${lapSummary?.lapNumber} time=${lapSummary?.lapTime ? (lapSummary.lapTime/1000).toFixed(3) : '--'}s sectors=${sectorsStr}`);
                
                setLastLapCompleteEvent(lapSummary || null);
                setHeartbeat(h => ({ count: h.count + 1, ts: Date.now() }));

                // Optional: pull a fresh context snapshot shortly after lap completes
                if (window.electronAPI?.iracing?.getContext) {
                    if (lapRefreshTimer) clearTimeout(lapRefreshTimer);
                    lapRefreshTimer = setTimeout(async () => {
                        if (!mountedRef.current) return;
                        try {
                            const resp = await window.electronAPI.iracing.getContext();
                            if (resp?.success && resp.context) {
                                setCtx(resp.context);
                            }
                        } catch (e) {
                            console.warn('[useIracingTelemetry] context refresh after lap failed', e?.message || e);
                        }
                    }, 400);
                }
            });
            unsub_list.push(unsubLap);
        }

        // 6. Driver profile updated (history/stats changes)
        if (window.electronAPI?.iracing?.onDriverUpdated) {
            const unsubDriverUpdated = window.electronAPI.iracing.onDriverUpdated((driverData) => {
                if (!mountedRef.current || !driverData) return;
                console.log(`[useIracingTelemetry] 👤 DRIVER UPDATED: laps=${driverData?.history?.totalLaps}, avgScore=${driverData?.history?.avgOverallScore}`);
                
                // Update session ref with new driver history
                if (sessionRef.current) {
                    sessionRef.current = {
                        ...sessionRef.current,
                        history: driverData.history,
                        archetype: driverData.style?.archetype || sessionRef.current.archetype
                    };
                }

                // Update context to trigger re-render
                setCtx(prevCtx => prevCtx ? {
                    ...prevCtx,
                    driver: {
                        ...prevCtx.driver,
                        ...driverData
                    }
                } : prevCtx);

                // Force heartbeat to ensure UI updates
                setHeartbeat(h => ({ count: h.count + 1, ts: Date.now() }));
            });
            unsub_list.push(unsubDriverUpdated);
        }

        // Fallback: Pull context once if we haven't received it after a short delay
        if (window.electronAPI?.liveTelemetry?.getContext) {
            contextRetryTimer = setTimeout(async () => {
                if (!mountedRef.current || sessionRef.current) return;
                try {
                    const resp = await window.electronAPI.liveTelemetry.getContext(gameId);
                    if (resp?.success && resp.context && mountedRef.current) {
                        setCtx(resp.context);
                        sessionRef.current = resp.context?.session || sessionRef.current;
                    }
                } catch (e) {
                    console.warn('[useIracingTelemetry] context pull failed', e?.message || e);
                }
            }, 2000);
        }

        return () => {
            mountedRef.current = false;
            unsub_list.forEach(unsub => { if (typeof unsub === 'function') unsub(); });
            if (contextRetryTimer) clearTimeout(contextRetryTimer);
            if (cornerResetTimer) clearTimeout(cornerResetTimer);
            if (lapRefreshTimer) clearTimeout(lapRefreshTimer);
        };
    }, []);

    // Reset corner caches when the sim session changes
    useEffect(() => {
        const sessionId = ctx?.session?.sessionId || ctx?.session?.SessionID;
        if (!sessionId) return;

        if (cornerViewSessionRef.current !== sessionId) {
            cornerViewSessionRef.current = sessionId;
            lastCompleteRef.current = null;
            liveCornerDraftRef.current = null;
            cornerHistoryRef.current = [];
            setLastCorners(null);
            setLastCompleteCorners(null);
            setLiveCornerDraft(null);
            setCornerHistory([]);
            setSelectedCornerLap(null);
            selectedCornerLapRef.current = null;
            setCornerTimelines(null);
            setCoachingHooks(null);
        }
    }, [ctx?.session?.sessionId, ctx?.session?.SessionID]);

    const selectCornerLap = (lapNumber) => {
        selectedCornerLapRef.current = lapNumber;
        setSelectedCornerLap(lapNumber);

        if (lapNumber === null || lapNumber === undefined) {
            setLastCorners(lastCompleteRef.current || liveCornerDraftRef.current || null);
            return;
        }

        const fromHistory = cornerHistoryRef.current.find(entry => entry.lapNumber === lapNumber);
        if (fromHistory) {
            setLastCorners(fromHistory);
            return;
        }

        if (lastCompleteRef.current && lastCompleteRef.current.lapNumber === lapNumber) {
            setLastCorners(lastCompleteRef.current);
            return;
        }

        if (liveCornerDraftRef.current && liveCornerDraftRef.current.lapNumber === lapNumber) {
            setLastCorners(liveCornerDraftRef.current);
        }
    };

    return {
        frame,
        session: {
            ...ctx?.session,
            driverId: ctx?.driver?.driverId || ctx?.session?.driverId,
            bestLap: ctx?.lap?.bestLap,
            bestLapTime: ctx?.lap?.bestLap?.lapTime || 0,
            lastLapTime: lastLapCompleteEvent?.lapTime || ctx?.lap?.lastCompletedLap?.lapTime || 0,
            lastLapComplete: lastLapCompleteEvent || ctx?.lap?.lastCompletedLap,
            bestSectors: Array.isArray(ctx?.lap?.bestSectors) ? ctx.lap.bestSectors : [],
            currentSectors: Array.isArray(ctx?.lap?.currentSectors) ? ctx.lap.currentSectors : [],
            laps: Array.isArray(ctx?.lap?.lastNLaps) ? ctx.lap.lastNLaps : [],
            totalLaps: ctx?.lap?.totalLapsComplete || 0,
            history: (() => {
                const history = ctx?.driver?.history || {};
                const lapsNow = ctx?.lap?.totalLapsComplete || (Array.isArray(ctx?.lap?.lastNLaps) ? ctx.lap.lastNLaps.length : 0);

                // Fallbacks so Sovereign Standing is never empty
                const totalLaps = history.totalLaps || lapsNow;
                let avgOverallScore = history.avgOverallScore || 0;
                if (!avgOverallScore && Array.isArray(ctx?.lap?.lastNLaps) && ctx.lap.lastNLaps.length) {
                    const scored = ctx.lap.lastNLaps
                        .map(l => l?.drivingScore?.overall)
                        .filter(v => typeof v === 'number');
                    if (scored.length) {
                        avgOverallScore = Math.round(scored.reduce((a, b) => a + b, 0) / scored.length);
                    }
                }

                return {
                    ...history,
                    totalLaps,
                    avgOverallScore,
                    archetype: history.archetype || ctx?.driver?.style?.archetype || 'Neutral'
                };
            })(),
            archetype: ctx?.driver?.style?.archetype
        },
        state: {
            isLoading: !ctx,
            isConnected: (!!ctx && (ctx?.live?.onTrack || !!ctx?.session?.trackName)) || !!frame || heartbeat.count > 0,
            sessionId: ctx?.session?.sessionId || null,
            heartbeat
        },

        lastCorners,
        lastCompleteCorners,
        cornerHistory,
        liveCornerDraft,
        selectedCornerLap,
        selectCornerLap,
        cornerPerformances,
        cornerTimelines,
        coachingHooks
    };
}

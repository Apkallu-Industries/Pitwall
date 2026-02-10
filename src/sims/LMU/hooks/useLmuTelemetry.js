/**
 * useLmuTelemetry - Native hook for LMU simulator telemetry
 * 
 * Each sim is sovereign. No unified models.
 */

import { useEffect, useState, useRef } from 'react';

export function useLmuTelemetry() {
    const [ctx, setCtx] = useState(null);
    const [frame, setFrame] = useState(null);
    const [standings, setStandings] = useState([]);
    const [pitState, setPitState] = useState(null);
    const [raceControl, setRaceControl] = useState(null);
    const [liveDeltas, setLiveDeltas] = useState(null);
    const [trackMap, setTrackMap] = useState(null);
    const [vehicleInfo, setVehicleInfo] = useState(null);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        const gameId = 'lmu';
        const unsub_list = [];

        if (!window.electronAPI?.liveTelemetry) {
            console.warn('[useLmuTelemetry] electronAPI.liveTelemetry not available');
            return () => { mountedRef.current = false; };
        }

        // 1. Initial Context
        window.electronAPI.liveTelemetry.getContext(gameId).then((result) => {
            if (mountedRef.current && result?.success) {
                setCtx(result.context);
            }
        });

        // 2. Context Subscription
        const unsubContext = window.electronAPI.liveTelemetry.onContext(gameId, (context) => {
            if (mountedRef.current) setCtx(context);
        });
        unsub_list.push(unsubContext);

        // 3. Telemetry Frame Subscription (LMU hybrid frames)
        const unsubFrame = window.electronAPI.liveTelemetry.onFrame(gameId, (frameData) => {
            if (mountedRef.current) setFrame(frameData);
        });
        unsub_list.push(unsubFrame);

        // 4. Standings Subscription (REST)
        const unsubStandings = window.electronAPI.liveTelemetry.onStandings(gameId, (standingsData) => {
            if (mountedRef.current) setStandings(standingsData);
        });
        unsub_list.push(unsubStandings);

        // 5. Pit State Subscription (Legend Engine)
        if (window.electronAPI?.on) {
            const unsubPit = window.electronAPI.on('lmu:pitState', (pitEvent) => {
                if (mountedRef.current) setPitState(pitEvent);
            });
            unsub_list.push(unsubPit);

            // 6. Race Control Subscription (flags, weather)
            const unsubRaceControl = window.electronAPI.on('lmu:raceControl', (rcData) => {
                if (mountedRef.current) setRaceControl(rcData);
            });
            unsub_list.push(unsubRaceControl);

            // 7. Live Deltas Subscription (gaps, sector times, battles)
            const unsubDeltas = window.electronAPI.on('lmu:liveDeltas', (deltasData) => {
                if (mountedRef.current) setLiveDeltas(deltasData);
            });
            unsub_list.push(unsubDeltas);

            // 8. Track Map Data (One-off)
            const unsubTrackMap = window.electronAPI.on('lmu:trackMap', (mapData) => {
                if (mountedRef.current) setTrackMap(mapData);
            });
            unsub_list.push(unsubTrackMap);

            // 9. Vehicle Metadata (Manufacturer/Model)
            const unsubVehicle = window.electronAPI.on('lmu:vehicleInfo', (info) => {
                if (mountedRef.current) setVehicleInfo(info);
            });
            unsub_list.push(unsubVehicle);
        }

        return () => {
            mountedRef.current = false;
            unsub_list.forEach(unsub => { if (typeof unsub === 'function') unsub(); });
        };
    }, []);

    return {
        frame,
        session: ctx?.session || {},
        standings,
        pitState,
        raceControl,
        liveDeltas,
        trackMap,
        vehicleInfo,
        state: {
            isLoading: !ctx,
            isConnected: !!ctx && (ctx?.live?.onTrack || !!ctx?.session?.trackName || standings.length > 0),
            sessionId: ctx?.session?.sessionId || null,
            source: frame?.meta?.source || (standings.length > 0 ? 'rest' : 'unknown'),
            // Pit state convenience flags
            isPitting: frame?.pit?.isPitting || pitState?.event === 'PIT_ENTRY' || pitState?.event === 'PIT_STOPPED',
            pitStops: frame?.pit?.pitStops || 0
        },
        // Convenience getters for deltas
        deltas: {
            gapToLeader: liveDeltas?.gapToLeader || 0,
            gapToNext: liveDeltas?.gapToNext || 0,
            lastLapTime: liveDeltas?.lastLapTime || null,
            bestLapTime: liveDeltas?.bestLapTime || null,
            deltaToPersonalBest: liveDeltas?.deltaToPersonalBest || null,
            trend: liveDeltas?.trend || 0,
            carAhead: liveDeltas?.carAhead || null,
            carBehind: liveDeltas?.carBehind || null
        }
    };
}

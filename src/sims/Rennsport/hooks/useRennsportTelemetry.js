/**
 * useRennsportTelemetry - Native hook for Rennsport simulator telemetry
 * 
 * Each sim is sovereign. No unified models.
 */

import { useEffect, useState, useRef } from 'react';

export function useRennsportTelemetry() {
    const [ctx, setCtx] = useState(null);
    const [frame, setFrame] = useState(null);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        const gameId = 'rennsport'; // Hardcoded for sovereignty
        const unsub_list = [];

        if (!window.electronAPI?.liveTelemetry) {
            console.warn('[useRennsportTelemetry] electronAPI.liveTelemetry not available');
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

        // 3. Telemetry Frame Subscription (Rennsport raw frames)
        const unsubFrame = window.electronAPI.liveTelemetry.onFrame(gameId, (frameData) => {
            if (mountedRef.current) setFrame(frameData);
        });
        unsub_list.push(unsubFrame);

        return () => {
            mountedRef.current = false;
            unsub_list.forEach(unsub => { if (typeof unsub === 'function') unsub(); });
        };
    }, []);

    return {
        frame,
        session: ctx?.session || {},
        state: {
            isLoading: !ctx,
            isConnected: !!ctx && (ctx?.live?.onTrack || !!ctx?.session?.trackName),
            sessionId: ctx?.session?.sessionId || null
        }
    };
}

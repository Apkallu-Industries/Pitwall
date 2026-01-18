/**
 * useGameTelemetry - Native hook for Sovereign Sim Telemetry (Blueprint)
 * 
 * Each sim is sovereign. No unified models.
 * This hook is hardcoded to a gameId that matches the folder it resides in.
 */

import { useEffect, useState, useRef } from 'react';

export function useGameTelemetry(gameId = 'template_game') {
    const [ctx, setCtx] = useState(null);
    const [frame, setFrame] = useState(null);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        const currentGameId = gameId;
        const unsub_list = [];

        if (!window.electronAPI?.liveTelemetry) {
            console.warn(`[useGameTelemetry:${currentGameId}] electronAPI.liveTelemetry not available`);
            return () => { mountedRef.current = false; };
        }

        // 1. Initial Context
        window.electronAPI.liveTelemetry.getContext(currentGameId).then((result) => {
            if (mountedRef.current && result?.success) {
                setCtx(result.context);
            }
        });

        // 2. Context Subscription
        const unsubContext = window.electronAPI.liveTelemetry.onContext(currentGameId, (context) => {
            if (mountedRef.current) setCtx(context);
        });
        unsub_list.push(unsubContext);

        // 3. Telemetry Frame Subscription (Raw frames)
        const unsubFrame = window.electronAPI.liveTelemetry.onFrame(currentGameId, (frameData) => {
            if (mountedRef.current) setFrame(frameData);
        });
        unsub_list.push(unsubFrame);

        return () => {
            mountedRef.current = false;
            unsub_list.forEach(unsub => { if (typeof unsub === 'function') unsub(); });
        };
    }, [gameId]);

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

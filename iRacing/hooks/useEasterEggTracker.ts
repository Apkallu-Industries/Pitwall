
// hooks/useEasterEggTracker.ts
import { useState, useEffect, useRef } from 'react';
import { LiveTelemetryData, EasterEgg } from '../types';
import { easterEggs } from '../data/easter-eggs';

export const useEasterEggTracker = (
    liveTelemetry: LiveTelemetryData | null,
    track: string,
    onComplete: (egg: EasterEgg) => void,
    apiUrl: string,
    fetchFn: (url: string) => Promise<Response> = fetch
) => {
    const [completedEggs, setCompletedEggs] = useState<Set<string>>(new Set());
    const triggerStateRef = useRef<Record<string, { startTime: number }>>({});

    useEffect(() => {
        const fetchCompleted = async () => {
            try {
                const response = await fetchFn(`${apiUrl}/api/easter-eggs/completed`);
                if (response.ok) {
                    const ids: string[] = await response.json();
                    setCompletedEggs(new Set(ids));
                }
            } catch (e) {
                console.error("Failed to fetch completed Easter eggs:", e);
            }
        };
        fetchCompleted();
    }, [apiUrl, fetchFn]);
    
    useEffect(() => {
        if (!liveTelemetry || !track) return;
        
        const relevantEggs = easterEggs.filter(egg => egg.track === track && !completedEggs.has(egg.id));
        if (relevantEggs.length === 0) return;

        const now = Date.now();
        const { LapDistPct } = liveTelemetry;

        relevantEggs.forEach(egg => {
            const trigger = egg.trigger;
            const isAtLocation = LapDistPct >= trigger.lapDistPctStart && LapDistPct <= trigger.lapDistPctEnd;
            
            if (isAtLocation && trigger.condition(liveTelemetry)) {
                const state = triggerStateRef.current[egg.id];
                if (!state) {
                    // Condition just became true, start timer
                    triggerStateRef.current[egg.id] = { startTime: now };
                } else {
                    // Condition is still true, check duration
                    const durationMet = now - state.startTime;
                    if (durationMet >= trigger.duration) {
                        // EGG COMPLETED!
                        onComplete(egg);
                        setCompletedEggs(prev => new Set(prev).add(egg.id)); // Optimistically update
                        delete triggerStateRef.current[egg.id];
                    }
                }
            } else {
                // Condition is false or not at location, reset timer
                if (triggerStateRef.current[egg.id]) {
                    delete triggerStateRef.current[egg.id];
                }
            }
        });

    }, [liveTelemetry, track, completedEggs, onComplete]);
};

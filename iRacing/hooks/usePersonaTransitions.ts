import { useMemo } from 'react';
import { PersonaTimelineEntry, PersonaTransitionEvent, SessionOverlay } from '../types';

export const usePersonaTransitions = (timeline: PersonaTimelineEntry[], overlays: SessionOverlay[]): PersonaTransitionEvent[] => {
    return useMemo(() => {
        if (timeline.length < 2) {
            return [];
        }

        const transitions: PersonaTransitionEvent[] = [];

        for (let i = 1; i < timeline.length; i++) {
            const prev = timeline[i-1];
            const curr = timeline[i];

            if (prev.fingerprint.persona !== curr.fingerprint.persona) {
                const deltas = {
                    aggression: curr.fingerprint.aggression - prev.fingerprint.aggression,
                    smoothness: curr.fingerprint.smoothness - prev.fingerprint.smoothness,
                    consistency: curr.fingerprint.consistency - prev.fingerprint.consistency,
                    mechanicalSympathy: curr.fingerprint.mechanicalSympathy - prev.fingerprint.mechanicalSympathy,
                };
                
                const overlay = overlays.find(o => o.lapNumber === curr.lapNumber);

                transitions.push({
                    lapNumber: curr.lapNumber,
                    from: prev.fingerprint.persona,
                    to: curr.fingerprint.persona,
                    deltas,
                    overlay,
                });
            }
        }

        return transitions;

    }, [timeline, overlays]);
};
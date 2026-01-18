import { useMemo } from 'react';
import { TelemetryEvent, DriverFingerprint, PersonaTimelineEntry } from '../types';
import { getDriverPersona } from './useDriverFingerprint';

// Normalization constants from useDriverFingerprint
const AGGRESSION_FACTOR = 5;
const SMOOTHNESS_FACTOR = 3;
const MECH_SYMPATHY_FACTOR = 2;
const CONSISTENCY_FACTOR = 3;

export const usePersonaTimeline = (events: TelemetryEvent[], totalLaps: number): PersonaTimelineEntry[] => {
    return useMemo(() => {
        // Start creating the timeline after the first couple of laps for a stable baseline
        if (totalLaps < 2) {
            return [];
        }

        const timeline: PersonaTimelineEntry[] = [];

        // Iterate through each lap that has been completed
        for (let lap = 1; lap <= totalLaps; lap++) {
            const eventsUpToLap = events.filter(e => e.lapNumber <= lap);
            
            // Need a minimum number of events to create a meaningful fingerprint
            if (eventsUpToLap.length < 3) continue;

            const aggressionEvents = eventsUpToLap.filter(e => e.channel === 'brake' || e.channel === 'throttle').length;
            const gForceEvents = eventsUpToLap.filter(e => e.channel === 'gForceMagnitude').length;
            const tireAbuseEvents = eventsUpToLap.filter(e => e.channel.includes('Temp') && e.status === 'critical').length;

            // Calculate metrics as an average per lap up to the current point in time
            const aggression = Math.min(1, (aggressionEvents / lap) / AGGRESSION_FACTOR);
            const smoothness = 1 - Math.min(1, (gForceEvents / lap) / SMOOTHNESS_FACTOR);
            const mechanicalSympathy = 1 - Math.min(1, (tireAbuseEvents / lap) / MECH_SYMPATHY_FACTOR);
            
            let consistency = 0.5;
            const eventsPerLap: Record<number, number> = {};
            eventsUpToLap.forEach(e => {
                eventsPerLap[e.lapNumber] = (eventsPerLap[e.lapNumber] || 0) + 1;
            });

            const lapEventCounts = Object.values(eventsPerLap);
            if (lapEventCounts.length > 1) {
                const mean = lapEventCounts.reduce((a, b) => a + b, 0) / lapEventCounts.length;
                const stdDev = Math.sqrt(
                    lapEventCounts.map(count => Math.pow(count - mean, 2)).reduce((a, b) => a + b, 0) / lapEventCounts.length
                );
                consistency = 1 - Math.min(1, stdDev / CONSISTENCY_FACTOR);
            }
            
            const overdriving = eventsUpToLap.filter(e => e.channel.includes('Temp') && e.status === 'critical').length;

            const baseFingerprint = {
              aggression,
              smoothness,
              consistency,
              mechanicalSympathy,
              overdriving,
            };

            const persona = getDriverPersona(baseFingerprint);

            const fingerprint: DriverFingerprint = {
              ...baseFingerprint,
              persona,
            };
            
            timeline.push({ lapNumber: lap, fingerprint });
        }

        return timeline;
    }, [events, totalLaps]);
};
import { useMemo } from 'react';
import { TelemetryEvent, DriverFingerprint } from '../types';

// Normalization constants: divisor for events/lap to get a score from 0 to 1.
// These are heuristic and can be tuned.
const AGGRESSION_FACTOR = 5; // 5 hard inputs/lap = max aggression
const SMOOTHNESS_FACTOR = 3; // 3 high-G events/lap = max roughness
const MECH_SYMPATHY_FACTOR = 2; // 2 critical tire temp events/lap = max abuse
const CONSISTENCY_FACTOR = 3; // a standard deviation of 3 events/lap = max inconsistency

/**
 * Determines a descriptive persona label based on a driver's fingerprint scores.
 * @param fp The core driver fingerprint metrics.
 * @returns A string representing the driver's persona.
 */
export const getDriverPersona = (fp: Omit<DriverFingerprint, 'persona'>): string => {
    if (fp.aggression > 0.7 && fp.smoothness > 0.7 && fp.consistency > 0.7) return "Aggressive & Precise";
    if (fp.aggression > 0.8 && fp.mechanicalSympathy < 0.5) return "Hard Charger";
    if (fp.overdriving > 5 && fp.mechanicalSympathy < 0.4) return "Overdriving & Hard on Tires";
    if (fp.smoothness > 0.8 && fp.mechanicalSympathy > 0.8) return "Smooth & Consistent";
    if (fp.aggression < 0.3 && fp.consistency > 0.8) return "Conservative & Methodical";
    if (fp.consistency < 0.5) return "Inconsistent Laps";
    return "Balanced Style";
};

export const useDriverFingerprint = (events: TelemetryEvent[], totalLaps: number): DriverFingerprint | null => {
  return useMemo(() => {
    // Require a minimum amount of data to make a meaningful assessment
    if (events.length < 5 || totalLaps < 2) {
      return null;
    }

    const aggressionEvents = events.filter(e => e.channel === 'brake' || e.channel === 'throttle').length;
    const gForceEvents = events.filter(e => e.channel === 'gForceMagnitude').length;
    const tireAbuseEvents = events.filter(e => e.channel.includes('Temp') && e.status === 'critical').length;

    const aggression = Math.min(1, (aggressionEvents / totalLaps) / AGGRESSION_FACTOR);
    const smoothness = 1 - Math.min(1, (gForceEvents / totalLaps) / SMOOTHNESS_FACTOR);
    const mechanicalSympathy = 1 - Math.min(1, (tireAbuseEvents / totalLaps) / MECH_SYMPATHY_FACTOR);
    
    // For consistency, calculate the standard deviation of events per lap
    let consistency = 0.5; // Default to average if calculation isn't possible
    const eventsPerLap: Record<number, number> = {};
    events.forEach(e => {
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
    
    const overdriving = tireAbuseEvents;

    const baseFingerprint = {
      aggression,
      smoothness,
      consistency,
      mechanicalSympathy,
      overdriving,
    };

    const persona = getDriverPersona(baseFingerprint);

    return {
      ...baseFingerprint,
      persona,
    };
  }, [events, totalLaps]);
};
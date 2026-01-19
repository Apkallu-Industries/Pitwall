/**
 * LMU Data Transformer Hook
 * 
 * Maps raw LMU hybrid telemetry (REST + UDP) to the structured format
 * expected by Cathedral high-fidelity widgets.
 */

import { useMemo } from 'react';

export function useLmuTransformer(frame) {
    return useMemo(() => {
        if (!frame) return null;

        // Standardized Cathedral Sample Structure
        return {
            gameId: 'lmu',
            timestamp: frame.ts || Date.now(),

            // Car State
            carState: {
                speedKmh: frame.speed || 0,
                rpm: frame.rpm || 0,
                gear: frame.gear || 0,
                maxRpm: frame.maxRpm || 8500,
                fuelLiters: frame.fuel || 0,
                fuelCapacity: frame.fuelCapacity || 1,
                isInPits: frame.isInPitLane || false,
                pitLimiter: frame.pitLimiterOn || false
            },

            // Normalized Inputs (0-1)
            inputs: {
                throttle: frame.throttle || 0,
                brake: frame.brake || 0,
                clutch: frame.clutch || 0,
                steering: frame.steering || 0
            },

            // Tyres (Placeholder until hybrid frame carries full tyre block)
            tyres: frame.tyres || {
                temp: [0, 0, 0, 0],
                press: [0, 0, 0, 0],
                wear: [0, 0, 0, 0]
            },

            // Session/Lap Data
            session: {
                lap: frame.lap || 0,
                lapTimeMs: frame.lapTimeMs || 0,
                position: frame.position || 0,
                trackName: frame.trackName || 'Unknown',
                carName: frame.carName || 'Unknown'
            },

            // ERS / Hybrid (Specialized for Hypercar/WEC)
            ers: {
                battery: frame.ersBatteryLevel || 0,
                recovery: frame.ersRecoveryRate || 0,
                deployLimit: frame.ersDeployLimit || 100,
                deployRate: frame.ersDeployRate || 0
            },

            // Raw Signals Passthrough
            signals: {
                ...frame
            }
        };
    }, [frame]);
}

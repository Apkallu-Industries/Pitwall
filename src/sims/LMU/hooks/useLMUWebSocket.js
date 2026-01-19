/**
 * useLMUWebSocket - Legacy compatibility hook for native LMU widgets.
 * 
 * This hook wraps useLmuTelemetry but exposes the data in the 
 * legacy structure expected by ported LMU widgets.
 */

import { useLmuTelemetry } from './useLmuTelemetry';
import { useMemo } from 'react';

export function useLMUWebSocket(options = {}) {
    const { frame, session, state } = useLmuTelemetry();

    const formattedData = useMemo(() => {
        if (!frame) return { telemetry: null, sessionInfo: null, isConnected: state.isConnected };

        // Map sovereign frame to legacy LMU summary structure
        const summary = {
            Gear: frame.gear,
            RPM: frame.rpm,
            SpeedKmh: frame.speed,
            speed: frame.speed,
            Throttle: (frame.throttle || 0) * 100,
            throttle: (frame.throttle || 0) * 100, // Normalized for widgets
            Brake: (frame.brake || 0) * 100,
            brake: (frame.brake || 0) * 100,
            Clutch: (frame.clutch || 0) * 100,
            Steering: frame.steering,
            steering: frame.steering,
            CurrentLap: frame.lap,
            Lap: frame.lap,
            LapTimeMs: frame.lapTimeMs,
            LapLastLapTime: frame.lastLapTimeMs / 1000,
            LapBestLapTime: frame.bestLapTimeMs / 1000,
            InPits: frame.isInPitLane,
            PitLimiterOn: frame.pitLimiterOn,
            gLong: frame.gLong || 0,
            gLat: frame.gLat || 0,
            rideHeightFL: frame.rideHeightFL || 0,
            rideHeightFR: frame.rideHeightFR || 0,
            rideHeightRL: frame.rideHeightRL || 0,
            rideHeightRR: frame.rideHeightRR || 0,
            lapDistance: frame.lapDistance || 0,
            // ERS / Hybrid fields
            ersBatteryLevel: frame.ersBatteryLevel,
            ersRecoveryRate: frame.ersRecoveryRate,
            ersDeployLimit: frame.ersDeployLimit,
            ersDeployRate: frame.ersDeployRate
        };

        return {
            telemetry: {
                ...summary,
                summary,
                // Add tire and other blocks if needed by specific widgets
                tire: frame.tyres || {}
            },
            sessionInfo: session,
            currentLap: frame.lap,
            isConnected: state.isConnected,
            pitStatus: {
                inPits: frame.isInPitLane,
                onPitRoad: frame.isInPitLane,
                pitLimiterOn: frame.pitLimiterOn
            }
        };
    }, [frame, session, state.isConnected]);

    return formattedData;
}

export default useLMUWebSocket;

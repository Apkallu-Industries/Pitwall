import { useState, useRef, useCallback } from 'react';
import { LiveTelemetryData, TelemetryEvent } from '../types';
import { getChannelDisplayData, telemetryChannels, TelemetryChannel } from '../components/telemetryChannels';

// Channels to monitor for events
const CHANNELS_TO_MONITOR = [
  'throttle', 'brake',
  'lfTempI', 'lfTempM', 'lfTempO',
  'rfTempI', 'rfTempM', 'rfTempO',
  'lrTempI', 'lrTempM', 'lrTempO',
  'rrTempI', 'rrTempM', 'rrTempO',
  'gForceMagnitude',
  'lfShockVel', 'rfShockVel', 'lrShockVel', 'rrShockVel',
  'lfShockDefl', 'rfShockDefl', 'lrShockDefl', 'rrShockDefl',
];

// Helper to generate a human-readable message for an event
const generateEventMessage = (
    key: string,
    status: 'high' | 'critical',
    peakValue: number,
    duration: number,
    config: TelemetryChannel,
    peakRawValue: number | null
): string => {
    const durationSec = (duration / 1000).toFixed(1);
    
    if (key.includes('ShockVel')) {
        const direction = peakRawValue === null || peakRawValue >= 0 ? 'compression' : 'rebound';
        if (status === 'critical') {
            return `Critical Damper Velocity: ${config.label} hit ${peakValue.toFixed(2)} m/s (${direction}). Suggestion: Soften high-speed ${direction} damping.`;
        }
        return `High Damper Velocity: ${config.label} reached ${peakValue.toFixed(2)} m/s.`;
    }
    
    if (key.includes('ShockDefl')) {
        if (status === 'critical') {
            return `Suspension Bottom-Out: ${config.label} reached >95% travel. Suggestion: Stiffen high-speed compression or raise ride height.`;
        }
    }

    if (key.includes('Temp')) {
        return `Tire Temp Critical: ${config.label} hit ${peakValue.toFixed(0)}°C for ${durationSec}s.`;
    }
    if (key === 'brake') {
        return `Heavy Braking: 100% brake application for ${durationSec}s.`;
    }
    if (key === 'throttle') {
        return `Full Throttle: Sustained 100% throttle for ${durationSec}s.`;
    }
    if (key === 'gForceMagnitude') {
        return `High G-Force: Peaked at ${peakValue.toFixed(2)}g for ${durationSec}s.`;
    }
    return `Event on ${config.label} for ${durationSec}s.`;
};


export const useTelemetryHistory = () => {
    const [events, setEvents] = useState<TelemetryEvent[]>([]);
    const channelStatesRef = useRef<Record<string, { status: string; startTime: number; peakValue: number; peakRawValue: number | null; }>>({});

    const processTelemetry = useCallback((telemetry: LiveTelemetryData | null, lapNumber: number) => {
        if (!telemetry) return;

        const now = Date.now();

        CHANNELS_TO_MONITOR.forEach(key => {
            const channelConfig = telemetryChannels[key];
            if (!channelConfig) return;

            const { status, value, rawValue } = getChannelDisplayData(telemetry, key);
            const currentState = channelStatesRef.current[key];

            // If status is NOT normal (high or critical)
            if (status !== 'normal') {
                if (!currentState || currentState.status === 'normal') {
                    // Event started
                    channelStatesRef.current[key] = { status, startTime: now, peakValue: value, peakRawValue: rawValue as number | null };
                } else {
                    // Event continues, update peak value if necessary
                    if (value > currentState.peakValue) {
                      currentState.peakValue = value;
                      currentState.peakRawValue = rawValue as number | null;
                    }
                }
            }
            // If status IS normal
            else {
                if (currentState && currentState.status !== 'normal') {
                    // Event just ended
                    const duration = now - currentState.startTime;
                    if (duration > 500) { // Only log events longer than 500ms to avoid noise
                        const newEvent: TelemetryEvent = {
                            id: `${now}-${key}`,
                            timestamp: now,
                            lapNumber: lapNumber,
                            channel: key,
                            label: channelConfig.label,
                            status: currentState.status as 'high' | 'critical',
                            duration,
                            peakValue: currentState.peakValue,
                            message: generateEventMessage(key, currentState.status as 'high' | 'critical', currentState.peakValue, duration, channelConfig, currentState.peakRawValue),
                        };

                        setEvents(prev => [newEvent, ...prev].slice(0, 50)); // Keep last 50 events
                    }
                    // Reset state
                    channelStatesRef.current[key] = { status: 'normal', startTime: now, peakValue: 0, peakRawValue: null };
                }
            }
        });
    }, []);

    return { events, processTelemetry };
};

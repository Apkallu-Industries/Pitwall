import { useState, useRef, useCallback } from 'react';
import { LiveTelemetryData, SessionOverlay } from '../types';

export const useSessionOverlays = () => {
    const [overlays, setOverlays] = useState<SessionOverlay[]>([]);
    const lastLapRef = useRef<number | null>(null);
    const pitStopOnLapRef = useRef<boolean>(false);
    
    const processOverlays = useCallback((liveTelemetry: LiveTelemetryData | null) => {
        if (!liveTelemetry) return;
        
        const currentLap = liveTelemetry.Lap ?? 0;
        const onPitRoad = liveTelemetry.OnPitRoad ?? false;

        if (lastLapRef.current === null) {
            lastLapRef.current = currentLap;
            return;
        }
        
        // Track if a pitstop happens at any point during a lap
        if (onPitRoad) {
            pitStopOnLapRef.current = true;
        }

        // Detect lap change
        if (currentLap > lastLapRef.current) {
            const completedLap = lastLapRef.current;
            
            // Create the overlay for the lap that just finished
            const newOverlay: SessionOverlay = {
                lapNumber: completedLap,
                fuelLevel: liveTelemetry.FuelLevel, // Fuel at the end of the lap/start of new one
                weather: `${liveTelemetry.AirTemp?.toFixed(0)}°C Air / ${liveTelemetry.TrackTemp?.toFixed(0)}°C Track`,
                pitStop: pitStopOnLapRef.current,
            };

            setOverlays(prev => {
                // Prevent duplicate entries for the same lap
                if (prev.some(o => o.lapNumber === completedLap)) {
                    return prev;
                }
                const newOverlays = [...prev, newOverlay].sort((a, b) => a.lapNumber - b.lapNumber);
                return newOverlays;
            });
            
            // Reset pit stop tracker for the new lap
            pitStopOnLapRef.current = false;
        }

        lastLapRef.current = currentLap;
    }, []);

    return { overlays, processOverlays };
};

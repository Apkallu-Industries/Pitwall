import { useState, useEffect } from 'react';
import { LiveTelemetryData } from '../types';

const generateMockTelemetry = (tick: number): LiveTelemetryData => {
    const lapDist = (tick % 3000) / 3000;
    const speed = 150 + Math.sin(lapDist * Math.PI * 2) * 50;
    return {
        Lap: Math.floor(tick / 3000) + 1,
        LapLastLapTime: 90.123,
        LapDistPct: lapDist,
        Speed: speed / 3.6, // m/s
        RPM: 4000 + Math.sin(lapDist * Math.PI * 4) * 2000,
        Gear: Math.floor(speed / 50) + 1,
        Throttle: Math.cos(lapDist * Math.PI * 2) * 0.5 + 0.5,
        Brake: lapDist > 0.9 ? 1 : 0,
        SteeringWheelAngle: Math.sin(lapDist * Math.PI * 8) * 0.5,
        // Fill other required fields with default values
        FuelLevel: 50 - (tick % 3000) / 3000 * 2.5,
        FuelUsePerLap: 2.5,
        AirTemp: 22,
        TrackTemp: 35,
        DriverCarIdleRPM: 800,
        DriverCarRedLine: 8000,
        LFtempCL: 90, LFtempCM: 92, LFtempCR: 94,
        RFtempCL: 90, RFtempCM: 92, RFtempCR: 94,
        LRtempCL: 85, LRtempCM: 87, LRtempCR: 89,
        RRtempCL: 85, RRtempCM: 87, RRtempCR: 89,
        LFwearL: 95, LFwearM: 94, LFwearR: 93,
        RFwearL: 95, RFwearM: 94, RFwearR: 93,
        LRwearL: 96, LRwearM: 95, LRwearR: 94,
        RRwearL: 96, RRwearM: 95, RRwearR: 94,
        OnPitRoad: false,
        SessionTime: tick / 30, // 30Hz mock telemetry
        SessionTimeRemain: 3600,
        LapBestLapTime: 90.123,
    };
};

export const useMockTelemetry = (enabled: boolean) => {
    const [mockData, setMockData] = useState<LiveTelemetryData>(generateMockTelemetry(0));

    useEffect(() => {
        if (!enabled) return;

        let tick = 0;
        const interval = setInterval(() => {
            tick++;
            setMockData(generateMockTelemetry(tick));
        }, 1000 / 30); // 30Hz

        return () => clearInterval(interval);
    }, [enabled]);

    return mockData;
};

import { useMemo } from 'react';

export function useAceTransformer(frame) {
    return useMemo(() => {
        if (!frame || !frame.signals) return null;

        const s = frame.signals;
        const sess = frame.session || {};

        // Helper to extract 4-wheel array data safely
        const getWheelData = (arr, index) => (arr && arr[index] !== undefined) ? arr[index] : 0;

        // Transform Tyres (ACEvo arrays are [FL, FR, RL, RR])
        const tyres = {
            LF: {
                temp: getWheelData(s.tireTemps, 0),
                pressure: getWheelData(s.tirePressures, 0),
                wear: 0, // Not currently available in ACEvo sidecar
                slip: 0,
                brakeTemp: 0,
                surfaceTemp: getWheelData(s.tireTemps, 0)
            },
            RF: {
                temp: getWheelData(s.tireTemps, 1),
                pressure: getWheelData(s.tirePressures, 1),
                wear: 0,
                slip: 0,
                brakeTemp: 0,
                surfaceTemp: getWheelData(s.tireTemps, 1)
            },
            LR: {
                temp: getWheelData(s.tireTemps, 2),
                pressure: getWheelData(s.tirePressures, 2),
                wear: 0,
                slip: 0,
                brakeTemp: 0,
                surfaceTemp: getWheelData(s.tireTemps, 2)
            },
            RR: {
                temp: getWheelData(s.tireTemps, 3),
                pressure: getWheelData(s.tirePressures, 3),
                wear: 0,
                slip: 0,
                brakeTemp: 0,
                surfaceTemp: getWheelData(s.tireTemps, 3)
            }
        };

        // Transform Car State
        const carState = {
            speedKph: s.speedKmh,
            rpm: s.rpm,
            gear: s.gear, // AceAdapter does physics.Gear - 1, which works with LiveGauges logic
            gearRaw: s.gear,
            maxRpm: 8500, // Placeholder
            fuel: s.fuel,
            tc: 0,
            abs: 0,
            map: 0,
            bias: 0
        };

        // Transform Inputs (ACE raw is 0-1)
        const signals = {
            throttle: { pedal: (s.throttle || 0) * 100 },
            brake: { pedal: (s.brake || 0) * 100 },
            clutch: { pedal: (s.clutch || 0) * 100 },
            steering: { angle: s.steering || 0 }
        };

        return {
            tyres,
            carState,
            signals
        };

    }, [frame]);
}

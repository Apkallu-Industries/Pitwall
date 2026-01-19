/**
 * AccDataTransformer
 * 
 * Normalizes the raw ACC telemetry frame (arrays, etc.) into the structured
 * props expected by the Cathedral Standard Widgets (TyrePanel, LiveGauges, etc.).
 * 
 * Input: frame containing { signals: { wheelSlip: [fl, fr, rl, rr], ... } }
 * Output: { tyres: { LF: { temp, pressure, wear, slip }, ... }, carState: { ... } }
 */

import { useMemo } from 'react';

export function useAccTransformer(frame) {
    return useMemo(() => {
        if (!frame || !frame.physics) return null;

        // Native ACC Data Sources
        const p = frame.physics;
        const g = frame.graphics || {};
        const s = frame.static || {};

        if (process.env.NODE_ENV === 'development') {
            // console.log('[AccDataTransformer] Native Frame:', { speed: p.speedKmh, rpm: p.rpms });
        }

        // Helper to extract 4-wheel array data safely
        const getWheelData = (arr, index) => (arr && arr[index] !== undefined) ? arr[index] : 0;

        // Transform Tyres (ACC arrays are [FL, FR, RL, RR])
        const tyres = {
            LF: {
                temp: getWheelData(p.tyreCoreTemperature, 0),
                pressure: getWheelData(p.wheelsPressure, 0),
                wear: getWheelData(p.tyreWear, 0),
                slip: getWheelData(p.wheelSlip, 0),
                brakeTemp: getWheelData(p.brakeTemp, 0),
                surfaceTemp: getWheelData(p.tyreTempO, 0)
            },
            RF: {
                temp: getWheelData(p.tyreCoreTemperature, 1),
                pressure: getWheelData(p.wheelsPressure, 1),
                wear: getWheelData(p.tyreWear, 1),
                slip: getWheelData(p.wheelSlip, 1),
                brakeTemp: getWheelData(p.brakeTemp, 1),
                surfaceTemp: getWheelData(p.tyreTempO, 1)
            },
            LR: {
                temp: getWheelData(p.tyreCoreTemperature, 2),
                pressure: getWheelData(p.wheelsPressure, 2),
                wear: getWheelData(p.tyreWear, 2),
                slip: getWheelData(p.wheelSlip, 2),
                brakeTemp: getWheelData(p.brakeTemp, 2),
                surfaceTemp: getWheelData(p.tyreTempO, 2)
            },
            RR: {
                temp: getWheelData(p.tyreCoreTemperature, 3),
                pressure: getWheelData(p.wheelsPressure, 3),
                wear: getWheelData(p.tyreWear, 3),
                slip: getWheelData(p.wheelSlip, 3),
                brakeTemp: getWheelData(p.brakeTemp, 3),
                surfaceTemp: getWheelData(p.tyreTempO, 3)
            }
        };

        // Transform Car State
        const carState = {
            speedKph: p.speedKmh,
            rpm: p.rpms,
            gear: p.gear,
            maxRpm: s.maxRpm || 8500,
            fuel: p.fuel,
            tc: p.tc,
            abs: p.abs,
            map: g.EngineMap, // from graphics
            bias: p.brakeBias
        };

        // Transform Inputs (ACC raw is 0-1)
        const signals = {
            throttle: { pedal: (p.gas || 0) * 100 },
            brake: { pedal: (p.brake || 0) * 100 },
            clutch: { pedal: (p.clutch || 0) * 100 },
            steering: { angle: p.steerAngle || 0 }
        };

        return {
            tyres,
            carState,
            signals
        };

    }, [frame]);
}

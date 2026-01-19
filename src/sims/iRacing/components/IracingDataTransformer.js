import { useMemo } from 'react';

/**
 * IracingDataTransformer
 * 
 * Maps native iRacing sovereign frames to the props expected by iRacing UI widgets.
 */
export function useIracingTransformer(frame) {
    return useMemo(() => {
        if (!frame) return null;

        // Transform Car State
        const carState = {
            speedKph: frame.carState?.speedKph || 0,
            rpm: frame.carState?.rpm || 0,
            gear: frame.carState?.gear || 0,
            fuel: frame.carState?.fuel || 0,
            maxRpm: 8500 // Generic for now
        };

        return {
            carState,
            tyres: frame.tyres,
            signals: frame.signals,
            racecraft: frame.racecraft
        };
    }, [frame]);
}

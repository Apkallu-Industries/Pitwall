/**
 * RacecraftSignals - The "Combat Sensor"
 * 
 * Extracts and calculates wheel-to-wheel metrics from iRacing telemetry.
 */

class RacecraftSignals {
    /**
     * Extract racecraft-specific signals
     * @param {Function} getVal - The getVal helper from the adapter
     * @returns {Object} Racecraft signals
     */
    extract(getVal) {
        // Essential combat primitives
        const frontGap = getVal('CarIdxF2Time'); 
        const rearGap = getVal('CarIdxR2Time');
        const myDist = getVal('LapDistPct');
        const carPositions = getVal('CarIdxLapDistPct') || [];
        const playerIdx = getVal('PlayerCarIdx');

        let overlapFront = false;
        let overlapRear = false;
        let sideBySide = false;

        // sid-by-side threshold (~4-5 meters in normalized distance)
        const overlapThreshold = 0.0001; 

        if (Array.isArray(carPositions)) {
            for (let i = 0; i < carPositions.length; i++) {
                if (i === playerIdx) continue;
                const dist = carPositions[i];
                if (dist < 0) continue; 

                const diff = Math.abs(myDist - dist);
                if (diff < overlapThreshold) {
                    sideBySide = true;
                    if (dist > myDist) overlapFront = true;
                    else overlapRear = true;
                }
            }
        }

        return {
            gaps: {
                front: frontGap || 99.9,
                rear: rearGap || 99.9
            },
            combat: {
                inTraffic: (frontGap < 1.0 || rearGap < 1.0),
                sideBySide,
                overlapFront,
                overlapRear
            },
            pressure: this._calculatePressure(getVal)
        };
    }

    _calculatePressure(getVal) {
        const rearGap = getVal('CarIdxR2Time') || 99.9;
        const speed = getVal('Speed') || 0;
        
        if (rearGap < 0.3 && speed > 30) return 'high';
        if (rearGap < 0.7) return 'moderate';
        return 'low';
    }
}

module.exports = new RacecraftSignals();

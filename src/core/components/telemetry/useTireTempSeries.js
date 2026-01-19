// src/components/telemetry/useTireTempSeries.js
// Custom hook for tire temperature data
// Subscribes to iracing:telemetryFrame and maintains latest tire temps

import { useEffect, useState } from 'react';

/**
 * Hook that subscribes to telemetry updates and tracks tire temperatures
 * @returns {Object} Latest tire temperatures { LF, RF, LR, RR } each with { inner, mid, outer, carcass, avg }
 */
export function useTireTempSeries() {
  const [tireTemps, setTireTemps] = useState({
    LF: { inner: 0, mid: 0, outer: 0, carcass: 0, avg: 0 },
    RF: { inner: 0, mid: 0, outer: 0, carcass: 0, avg: 0 },
    LR: { inner: 0, mid: 0, outer: 0, carcass: 0, avg: 0 },
    RR: { inner: 0, mid: 0, outer: 0, carcass: 0, avg: 0 },
  });

  useEffect(() => {
    const processFrame = (frame) => {
      if (!frame) return;
      
      // Handle Cathedral format: frame.tireTemps.{LF,RF,LR,RR}.{inner,mid,outer,carcass}
      const temps = frame.tireTemps;
      if (!temps) return;

      const processCorner = (corner) => {
        if (!corner) return { inner: 0, mid: 0, outer: 0, carcass: 0, avg: 0 };
        const inner = corner.inner || 0;
        const mid = corner.mid || 0;
        const outer = corner.outer || 0;
        const carcass = corner.carcass || mid;
        const avg = Math.round((inner + mid + outer) / 3);
        return { inner, mid, outer, carcass, avg };
      };

      setTireTemps({
        LF: processCorner(temps.LF),
        RF: processCorner(temps.RF),
        LR: processCorner(temps.LR),
        RR: processCorner(temps.RR),
      });
    };

    // Subscribe using standard electronAPI.on pattern
    if (!window.electronAPI?.on) {
      console.warn('[useTireTempSeries] electronAPI.on not available');
      return;
    }

    // Listen to iracing:telemetryFrame (Cathedral format with tireTemps)
    const cleanup1 = window.electronAPI.on('iracing:telemetryFrame', processFrame);
    
    // Also listen to telemetry:update as fallback
    const cleanup2 = window.electronAPI.on('telemetry:update', (data) => {
      if (data?.tireTemps) processFrame(data);
    });

    return () => {
      if (cleanup1) cleanup1();
      if (cleanup2) cleanup2();
    };
  }, []);

  return tireTemps;
}


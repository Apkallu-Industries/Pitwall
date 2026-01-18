// src/components/telemetry/useDriverInputRates.js
// Custom hook for driver input rate metrics
// Subscribes to iracing:telemetryFrame and calculates input application/release rates

import { useEffect, useRef, useState } from 'react';

/**
 * Hook that subscribes to telemetry updates and calculates input rates
 * @returns {Object} Latest input rates { throttleRate, brakeRate, steeringRate }
 */
export function useDriverInputRates(activeGame = 'iracing') {
  const [rates, setRates] = useState({
    throttleRate: 0,
    brakeRate: 0,
    steeringRate: 0,
  });
  
  const prevValuesRef = useRef({ throttle: 0, brake: 0, steering: 0, ts: 0 });
  const lastUpdateRef = useRef(0);

  useEffect(() => {
    const processFrame = (frame) => {
      if (!frame) return;
      
      const now = frame.timestampHost || Date.now();
      const prev = prevValuesRef.current;
      const dt = (now - prev.ts) / 1000; // seconds
      
      // Skip if time delta is too small or first frame
      if (dt < 0.01 || prev.ts === 0) {
        prevValuesRef.current = {
          throttle: frame.carState?.throttle ?? 0,
          brake: frame.carState?.brake ?? 0,
          steering: frame.carState?.steeringAngle ?? 0,
          ts: now
        };
        return;
      }
      
      // Get current values (standardized 0-1 range from Golden Path)
      let throttle = frame.carState?.throttle ?? 0;
      let brake = frame.carState?.brake ?? 0;
      const steering = frame.carState?.steeringAngle ?? 0;
      
      // Normalize to 0-100 for rate calculation (%/s)
      const currentThrottlePct = throttle * 100;
      const currentBrakePct = brake * 100;
      
      // Calculate rates (unit/second)
      const throttleRate = (currentThrottlePct - prev.throttle) / dt;
      const brakeRate = (currentBrakePct - prev.brake) / dt;
      const steeringRate = (steering - prev.steering) / dt;
      
      // Store current values for next iteration
      prevValuesRef.current = { throttle: currentThrottlePct, brake: currentBrakePct, steering, ts: now };
      
      // Throttle UI updates
      const nowMs = performance.now();
      if (nowMs - lastUpdateRef.current >= 100) { // 10Hz for rates
        lastUpdateRef.current = nowMs;
        setRates({
          throttleRate: Math.round(throttleRate),
          brakeRate: Math.round(brakeRate),
          steeringRate: Math.round(steeringRate),
        });
      }
    };

    if (!window.electronAPI?.on) return;

    // Listen to namespaced telemetryFrame
    const channel = `${activeGame}:telemetryFrame`;
    const cleanup = window.electronAPI.on(channel, processFrame);

    return () => {
      if (cleanup) cleanup();
    };
  }, [activeGame]);
  return rates;
}

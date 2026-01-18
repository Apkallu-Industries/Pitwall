// src/components/telemetry/useGForceSeries.js
// Custom hook for managing G-force scatter plot data
// Subscribes to iracing:telemetryFrame and maintains buffer for G-G diagram

import { useEffect, useRef, useState } from 'react';

const MAX_POINTS = 1_000;     // Cap for scatter plot (last 1000 samples)
const UPDATE_INTERVAL_MS = 33; // ~30 FPS UI updates

/**
 * Hook that subscribes to telemetry updates and maintains G-force buffer
 * @returns {Array<{lat: number, long: number}>} Array of G-force points
 */
export function useGForceSeries(activeGame = 'iracing') {
  const [series, setSeries] = useState([]);
  const seriesRef = useRef([]);
  const lastUpdateRef = useRef(0);

  useEffect(() => {
    const processFrame = (frame) => {
      // Handle Cathedral format: frame.gForce.{lat, long, vert}
      const g = frame?.gForce;
      if (!g) return;

      // Extract lateral and longitudinal G-forces
      const point = {
        lat: g.lat || 0,   // Lateral G (+ = right)
        long: g.long || 0, // Longitudinal G (+ = forward)
      };

      // Append to buffer
      let next = [...seriesRef.current, point];

      // Keep only last N points (no time window, just point count)
      if (next.length > MAX_POINTS) {
        next = next.slice(next.length - MAX_POINTS);
      }

      // Always update buffer reference
      seriesRef.current = next;

      // Throttle UI updates to ~30 FPS
      const nowMs = performance.now();
      if (nowMs - lastUpdateRef.current >= UPDATE_INTERVAL_MS) {
        lastUpdateRef.current = nowMs;
        setSeries(next);
      }
    };

    // Subscribe using standard electronAPI.on pattern
    if (!window.electronAPI?.on) {
      console.warn('[useGForceSeries] electronAPI.on not available');
      return;
    }

    // Listen to namespaced telemetryFrame
    const channel = `${activeGame}:telemetryFrame`;
    const cleanup = window.electronAPI.on(channel, processFrame);

    return () => {
      if (cleanup) cleanup();
    };
  }, [activeGame]);

  return series;
}


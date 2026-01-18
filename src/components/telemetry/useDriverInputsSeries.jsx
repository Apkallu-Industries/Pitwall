// src/components/telemetry/useDriverInputsSeries.js
// Custom hook for managing time-windowed telemetry buffer
// Subscribes to telemetry:update and maintains ring buffer

import { useEffect, useRef, useState } from 'react';

const MAX_WINDOW_MS = 20_000; // 20 seconds
const MAX_POINTS = 2_000;     // Safety cap (at 100 Hz still bounded)
const UPDATE_INTERVAL_MS = 33; // ~30 FPS UI updates

/**
 * Hook that subscribes to telemetry updates and maintains a time-windowed buffer
 * @returns {Array<DriverInputPoint>} Array of driver input points for last 20 seconds
 */
export function useDriverInputsSeries(activeGame = 'iracing') {
  const [series, setSeries] = useState([]);
  const seriesRef = useRef([]);
  const lastUpdateRef = useRef(0);

  useEffect(() => {
    const handler = (frame) => {
      if (!frame || !frame.carState) return;

      const { carState } = frame;

      // Extract minimal data for this chart
      // Normalizing to 0-100 for throttle/brake if needed
      const point = {
        timestamp: frame.timestampHost || Date.now(),
        speed: carState.speedKph || 0,
        throttle: (carState.throttle > 1 ? carState.throttle : carState.throttle * 100) || 0,
        brake: (carState.brake > 1 ? carState.brake : carState.brake * 100) || 0,
      };

      const now = point.timestamp;
      let next = [...seriesRef.current, point];

      // Drop old points by time window
      const minTime = now - MAX_WINDOW_MS;
      next = next.filter(p => p.timestamp >= minTime);

      // Safety cap to prevent unbounded growth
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

    if (!window.electronAPI?.on) return;

    // Listen to namespaced telemetryFrame
    const channel = `${activeGame}:telemetryFrame`;
    const cleanup = window.electronAPI.on(channel, handler);

    return () => {
      if (cleanup) cleanup();
    };
  }, [activeGame]);

  return series;
}

// src/components/telemetry/types.ts
// Minimal data shapes for telemetry visualization
// Scoped to chart layer - does not leak full enriched packet

/**
 * Single point for driver input time-series chart
 */
export type DriverInputPoint = {
  timestamp: number;   // Unix timestamp in milliseconds
  speed: number;       // Vehicle speed (km/h)
  throttle: number;    // Throttle position (0-100%)
  brake: number;       // Brake pressure (0-100%)
};

/**
 * Configuration for time-series buffer
 */
export type SeriesBufferConfig = {
  maxWindowMs: number;  // Maximum time window (e.g., 20000 for 20 seconds)
  maxPoints: number;    // Safety cap to prevent unbounded growth
};

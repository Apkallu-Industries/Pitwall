import type { CornerPerformance } from '../types';

/**
 * Corner payload from backend (via telemetry:corners event)
 */
export interface BackendCornerPayload {
  sessionId: string;
  lapNumber: number;
  corners: Array<{
    id: string;
    name: string;
    type?: string;
    timeMs: number;
    entrySpeed: number;
    apexSpeed: number;
    exitSpeed: number;
    score: number;
    deltaMs: number | null;
    brakingStartPct: number | null;
    throttleOnPct: number | null;
  }>;
}

/**
 * Convert backend corner payload to frontend CornerPerformance format
 * Used by useSessionSummary for lap-by-lap corner scoring
 * 
 * Bridges the gap between:
 * - Backend: SessionEngine → CornerAnalyzer → telemetry:corners
 * - Frontend: useSessionSummary scoring system
 */
export function cornersPayloadToPerformances(
  payload: BackendCornerPayload
): CornerPerformance[] {
  if (!payload || !Array.isArray(payload.corners)) {
    return [];
  }

  return payload.corners.map((corner) => {
    // Calculate throttle application metric
    // If we have throttleOnPct and the corner has a defined range, compute as percentage
    let exitThrottleApplication = 0;
    if (typeof corner.throttleOnPct === 'number' && corner.throttleOnPct > 0) {
      // Simple heuristic: normalize throttle timing as 0-100 score
      // Earlier throttle on = higher score (more aggressive/confidence)
      // This is a proxy until we have actual throttle % data
      exitThrottleApplication = Math.min(100, Math.max(0, (1 - corner.throttleOnPct) * 100));
    }

    return {
      lapNumber: payload.lapNumber,
      cornerName: corner.name,
      type: corner.type || 'unknown',
      entrySpeed: corner.entrySpeed,
      minSpeed: corner.apexSpeed,
      exitSpeed: corner.exitSpeed,
      exitThrottleApplication,
    };
  });
}

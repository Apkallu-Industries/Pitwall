// Frontend adapter: backend telemetry:corners payload -> legacy CornerPerformance[]

export interface CornerPerformance {
  lapNumber: number;
  cornerName: string;
  type: string;
  entrySpeed: number;
  minSpeed: number;
  exitSpeed: number;
  exitThrottleApplication: number;
}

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

export function cornersPayloadToPerformances(payload: BackendCornerPayload): CornerPerformance[] {
  if (!payload || !Array.isArray(payload.corners)) return [];

  return payload.corners.map((corner) => {
    // Heuristic until we have actual throttle % traces:
    // earlier throttleOnPct => higher exitThrottleApplication (0..100)
    let exitThrottleApplication = 0;
    if (typeof corner.throttleOnPct === 'number') {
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

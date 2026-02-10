// Frontend adapter: backend telemetry:corners payload -> legacy CornerPerformance[]

export interface CornerPerformance {
  lapNumber: number;
  cornerName: string;
  type: string;
  entrySpeed: number;
  minSpeed: number;
  exitSpeed: number;
  exitThrottleApplication: number;
  // Phase 2C enrichment — scored breakdown + opportunity
  score?: {
    overall: number;
    optimization: number;
    stability: number;
    exit: number;
  } | null;
  opportunity?: {
    timeLossMs: number;
    exitDeltaKph: number;
    straightLength: number;
  } | null;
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
    // Phase 2C enrichments (may be present from CornerPerformanceService)
    scoreBreakdown?: { optimization?: number; stability?: number; exit?: number; overall?: number };
    opportunity?: { timeLossMs?: number; exitDeltaKph?: number; straightLength?: number };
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
      // Phase 2C: carry score breakdown if backend provides it
      score: corner.scoreBreakdown ? {
        overall: corner.scoreBreakdown.overall ?? corner.score ?? 0,
        optimization: corner.scoreBreakdown.optimization ?? 0,
        stability: corner.scoreBreakdown.stability ?? 0,
        exit: corner.scoreBreakdown.exit ?? 0,
      } : null,
      // Phase 2C: carry opportunity data if backend provides it
      opportunity: corner.opportunity ? {
        timeLossMs: corner.opportunity.timeLossMs ?? 0,
        exitDeltaKph: corner.opportunity.exitDeltaKph ?? 0,
        straightLength: corner.opportunity.straightLength ?? 0,
      } : null,
    };
  });
}

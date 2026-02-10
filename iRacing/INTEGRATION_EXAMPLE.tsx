/**
 * Example: Using cornerPerformances with useSessionSummary
 * 
 * This demonstrates how to wire the accumulated corner performances
 * from useIRacingSession into useSessionSummary for scoring.
 */

import useIRacingSession from '../src/core/hooks/useIRacingSession';
import { useSessionSummary } from './hooks/useSessionSummary';
import type { CornerScorecardItem } from './types';

export function SessionSummaryExample() {
  type IRacingSessionLike = {
    context?: {
      car?: { carName?: string };
      track?: { trackDisplayName?: string };
      lap?: { currentLap?: number };
    };
    cornerPerformances?: any[];
  } | null | undefined;

  const session = useIRacingSession() as IRacingSessionLike;
  
  // In a real implementation, you would get these from actual hooks:
  // const timeline = usePersonaTimeline(telemetryEvents, fingerprint);
  // const { coachingHistory } = useCoachingHistory(liveData, fingerprint);
  // const transitions = usePersonaTransitions(timeline, overallFingerprint);
  // const fingerprint = useDriverFingerprint(telemetryEvents, liveData);
  
  // For this example, using placeholder data
  const timeline: any[] = [];
  const coachingHistory: any[] = [];
  const transitions: any[] = [];
  const fingerprint = null;
  
  // Check if session is available
  if (!session?.context) {
    return <div>Waiting for session...</div>;
  }
  
  // Get car/track from context
  const car = session.context?.car?.carName || '';
  const track = session.context?.track?.trackDisplayName || '';
  const currentLap = session.context?.lap?.currentLap || 0;
  const sessionLapTimes: number[] = []; // Would come from lap tracker
  
  // NOW THE MAGIC: Pass accumulated cornerPerformances
  const summary = useSessionSummary(
    car,
    track,
    timeline,
    coachingHistory,
    transitions,
    fingerprint,
    currentLap,
    session.cornerPerformances || [], // ← This is now populated from telemetry:corners!
    sessionLapTimes
  );
  
  // Summary now contains:
  // - cornerScorecard: Array of CornerScorecardItem with scores & feedback
  // - lapSummaries: Each lap has its cornerPerformances
  // - Archetype-specific scoring (chicane vs sweeper vs hairpin)
  
  if (!summary) return <div>No summary data yet...</div>;
  
  return (
    <div>
      <h2>Corner Scorecard</h2>
      <p>Total laps analyzed: {summary.totalLaps}</p>
      {summary.cornerScorecard.map((corner: CornerScorecardItem) => (
        <div key={corner.cornerName} style={{ marginBottom: '1rem', padding: '0.5rem', border: '1px solid #ccc' }}>
          <strong>{corner.cornerName}</strong> ({corner.type})
          <br />
          Score: {corner.score.toFixed(1)}/10
          <br />
          {corner.feedback}
          <br />
          Laps: {corner.lapCount}, Avg min speed: {corner.avgMinSpeed.toFixed(1)} km/h
        </div>
      ))}
    </div>
  );
}

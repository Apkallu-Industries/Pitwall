/**
 * SimBanner - Live iRacing session status banner
 * 
 * Displays current car, track, driver, and coaching mode at the top of pages.
 * Uses the useIRacingSession hook to get live data.
 * Sacred Stream Compliant: Uses flat frame.{offset} access
 */

import { Badge } from '@core/components/ui/badge';
import { Wifi, WifiOff, Car, MapPin, Clock, Radio } from 'lucide-react';

export function SimBanner({ frame, session, state }) {
  // If no context or not connected, show disconnected state
  if (!state || state.isLoading || !state.isConnected || !frame || !session) {
    return (
      <div className="flex items-center justify-between px-4 py-2 bg-white/5 border border-white/10 rounded-lg mb-4">
        <div className="flex items-center gap-3">
          <WifiOff className="w-4 h-4 text-white/60" />
          <span className="text-sm text-white/70">
            {state.isLoading ? 'Waiting for simulation link...' : 'Waiting for telemetry stream...'}
          </span>
        </div>
      </div>
    );
  }

  // Sacred Stream: Flat access only
  const inPits = frame.inPits || false;
  const onTrack = frame.onTrack || false;
  const currentLap = frame.currentLap || 0;

  // Coaching mode badge colors
  const coachingModeColors = {
    full: 'bg-green-500/20 text-green-400 border-green-500/30',
    targeted: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    minimal: 'bg-white/20 text-white/70 border-white/30',
  };

  // Session state badge
  const getSessionState = () => {
    if (inPits) return { label: 'In Pits', color: 'bg-amber-500/20 text-amber-400' };
    if (state.isReplay) return { label: 'Replay', color: 'bg-purple-500/20 text-purple-400' };
    if (onTrack) return { label: 'On Track', color: 'bg-green-500/20 text-green-400' };
    return { label: 'Garage', color: 'bg-white/20 text-white/70' };
  };

  const sessionState = getSessionState();

  // Helper to normalize Names
  const normalizeName = (name) => {
    if (!name || name === 'Unknown Track' || name === 'Unknown Car') return '';
    if (name.includes(' ') && /[A-Z]/.test(name)) return name;

    return name
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\b\w/g, char => char.toUpperCase());
  };

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-white/5 border border-white/10 rounded-lg mb-4">
      {/* Left: Connection + Session State */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Wifi className="w-4 h-4 text-green-400" />
          <span className="text-sm text-green-400 font-medium">Sovereign Active</span>
        </div>
        <Badge className={sessionState.color}>
          {sessionState.label}
        </Badge>
      </div>

      {/* Center: Car + Track */}
      <div className="flex items-center gap-6">
        {session.carName && (
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-cyan-400" />
            <span className="text-sm text-white font-medium">{normalizeName(session.carName)}</span>
          </div>
        )}
        {session.trackName && (
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-rose-400" />
            <span className="text-sm text-white font-medium">{normalizeName(session.trackName)}</span>
          </div>
        )}
        {currentLap !== 0 && (
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <span className="text-sm text-white font-mono">Lap {currentLap}</span>
          </div>
        )}
      </div>

      {/* Right: Driver + Coaching Mode */}
      <div className="flex items-center gap-4">
        <Badge className={coachingModeColors[session.lastAnalysis?.coachingMode || 'full']}>
          <Radio className="w-3 h-3 mr-1" />
          {session.lastAnalysis?.coachingMode === 'full' && 'Full Coach'}
          {session.lastAnalysis?.coachingMode === 'targeted' && 'Targeted'}
          {session.lastAnalysis?.coachingMode === 'minimal' && 'Minimal'}
          {!session.lastAnalysis?.coachingMode && 'Full Coach'}
        </Badge>
      </div>
    </div>
  );
}

export default SimBanner;

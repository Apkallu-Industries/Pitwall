/**
 * usePitCanopy — State-based Pit Canopy trigger
 * 
 * Cathedral Law: The canopy drops on VEHICLE STATE, not user input.
 * 
 * Trigger: NotOnTrack && (InPit || PitLane) && Speed < 1
 * 
 * Must NOT trigger on: ESC, menus, pauses, replays, loading, spectator.
 * F1 drivers don't press ESC — they enter the box.
 */

import { useState, useEffect, useRef, useCallback } from 'react';

// Debounce time before canopy drops (ms)
// Prevents flicker during pit lane transit
const CANOPY_DROP_DELAY = 2500;

// Minimum time canopy was visible before auto-retract (ms)
const CANOPY_MIN_VISIBLE = 3000;

// Speed threshold (km/h) — below this counts as "stationary"
const SPEED_THRESHOLD = 5;

/**
 * Pit Canopy State Machine:
 *   RETRACTED → PENDING → DROPPED → RETRACTED
 * 
 *   RETRACTED: Normal driving mode, canopy hidden
 *   PENDING:   In pit, waiting for debounce to confirm
 *   DROPPED:   Canopy visible, review mode active
 */
export function usePitCanopy(frame, state) {
  const [canopyState, setCanopyState] = useState('RETRACTED'); // RETRACTED | PENDING | DROPPED
  const [wasManuallyDismissed, setWasManuallyDismissed] = useState(false);
  const pendingTimerRef = useRef(null);
  const dropTimeRef = useRef(null);
  const lastOnTrackRef = useRef(true);

  // Extract pit state from frame (handles multiple field naming conventions)
  const isOnTrack = frame?.flags?.onTrack ?? frame?.state_on_track ?? frame?.onTrack ?? false;
  const isInPit = frame?.flags?.isInPit ?? frame?.state_in_pits ?? frame?.inPits ?? false;
  const speed = frame?.carState?.speedKph ?? frame?.core_speed ?? frame?.speed ?? 0;
  const isReplay = frame?.flags?.isReplay ?? frame?.state_is_replay ?? false;
  const isConnected = state?.isConnected ?? false;

  // The canopy trigger condition (true = in the box)
  const shouldDrop = isConnected && !isOnTrack && (isInPit || speed < SPEED_THRESHOLD) && !isReplay;
  const isMovingOnTrack = isOnTrack && speed > SPEED_THRESHOLD;

  useEffect(() => {
    // === TRANSITION: Driver leaves pit → Retract immediately ===
    if (isMovingOnTrack && canopyState !== 'RETRACTED') {
      clearTimeout(pendingTimerRef.current);
      setCanopyState('RETRACTED');
      setWasManuallyDismissed(false);
      lastOnTrackRef.current = true;
      return;
    }

    // === TRANSITION: Pit state detected → Start pending timer ===
    if (shouldDrop && canopyState === 'RETRACTED' && !wasManuallyDismissed) {
      // Only trigger if we were previously on track (prevents trigger on app cold start in garage)
      if (lastOnTrackRef.current || (isConnected && isInPit)) {
        setCanopyState('PENDING');
        pendingTimerRef.current = setTimeout(() => {
          setCanopyState('DROPPED');
          dropTimeRef.current = Date.now();
        }, CANOPY_DROP_DELAY);
      }
    }

    // === TRANSITION: Conditions no longer met while PENDING → Cancel ===
    if (!shouldDrop && canopyState === 'PENDING') {
      clearTimeout(pendingTimerRef.current);
      setCanopyState('RETRACTED');
    }

    // Track last on-track state for cold-start prevention
    if (isOnTrack) {
      lastOnTrackRef.current = true;
    }

    return () => clearTimeout(pendingTimerRef.current);
  }, [shouldDrop, isMovingOnTrack, canopyState, wasManuallyDismissed, isConnected, isInPit, isOnTrack]);

  // Reset manual dismiss when driver goes back on track
  useEffect(() => {
    if (isMovingOnTrack && wasManuallyDismissed) {
      setWasManuallyDismissed(false);
    }
  }, [isMovingOnTrack, wasManuallyDismissed]);

  // Dismiss handler (driver acknowledges → retract)
  const dismissCanopy = useCallback(() => {
    const visibleDuration = Date.now() - (dropTimeRef.current || 0);
    if (visibleDuration < CANOPY_MIN_VISIBLE) return; // Prevent accidental dismiss
    
    setCanopyState('RETRACTED');
    setWasManuallyDismissed(true);
  }, []);

  return {
    /** Whether the canopy should be rendered */
    isCanopyVisible: canopyState === 'DROPPED',
    /** Whether the canopy is about to drop (loading/transition state) */
    isCanopyPending: canopyState === 'PENDING',
    /** Current state machine state */
    canopyState,
    /** Call to retract the canopy (driver acknowledges) */
    dismissCanopy,
    /** Raw pit detection flags for debugging */
    pitFlags: { isOnTrack, isInPit, speed, isReplay, shouldDrop },
  };
}

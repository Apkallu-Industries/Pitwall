// contexts/ReplayCoachingContext.tsx
// Manages replay mode state and coaching overlay triggers
// Syncs with LMU Tools replayMetrics WebSocket for timeline scrubbing
// CATH-003d: Includes health marker overlay for pipeline diagnostics

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useLMUToolsWebSocket } from '../hooks/useLMUToolsWebSocket';
import type { HealthSnapshotTrigger } from '../services/vaultHealthQueries';

export interface CoachingTip {
  id: string;
  timestamp: number; // Replay time in milliseconds
  lapNumber: number;
  sector?: number; // 1, 2, or 3
  category: 'braking' | 'racing-line' | 'throttle' | 'setup' | 'strategy' | 'awareness';
  severity: 'info' | 'warning' | 'critical'; // Visual priority
  message: string;
  detailMessage?: string; // Expanded coaching advice
  icon?: string; // Emoji or icon identifier
  triggerCondition?: string; // What triggered this tip
}

export interface ReplaySegment {
  startTime: number;
  endTime: number;
  label: string;
  description?: string;
  highlightColor?: string; // For timeline visualization
}

export enum SmartTipMode {
  Off = 'off',
  AutoPause = 'auto-pause',
  HighlightsOnly = 'highlights-only'
}

/**
 * Health marker for timeline overlay
 * CATH-003d: Pipeline health visualization in replay context
 */
export interface HealthMarker {
  id: string;
  timestamp: number;          // Timeline position in milliseconds
  trigger: HealthSnapshotTrigger;
  bufferSize: number;
  backoffAttempts: number;
  backoffExhausted: boolean;
  consecutiveFailures: number;
  tooltip: string;            // Pre-formatted tooltip text
  severity: 'info' | 'warning' | 'critical';
}

/**
 * Alert marker for timeline overlay
 * CATH-003d: Ops alert visualization in replay context
 * Bridges AlertTriage system to replay timeline
 */
export interface AlertMarker {
  id: string;
  alertId: string;            // Reference to TriageAlert._id
  timestamp: number;          // Timeline position in milliseconds (from alert.context.timestamp)
  category: string;           // hardware | software | network | performance | user_error | sim_bug | unknown
  severity: 'info' | 'warning' | 'critical';
  title: string;              // Alert title for tooltip
  tooltip: string;            // Pre-formatted tooltip text
  status: 'pending' | 'acknowledged' | 'resolved' | 'false_positive';
  replayable: boolean;        // Whether alert has replay context
}

interface ReplayCoachingContextValue {
  // Replay State
  isReplayMode: boolean;
  isReplayActive: boolean;
  replayLength: number; // Total replay duration in ms
  currentReplayTime: number; // Current playback position in ms
  playbackSpeed: number; // 0.25x, 0.5x, 1x, 2x, etc.
  
  // Coaching Tips
  coachingTips: CoachingTip[];
  activeCoachingTip: CoachingTip | null;
  
  // Replay Segments (notable moments)
  segments: ReplaySegment[];
  
  // Voice Settings
  voiceEnabled: boolean;
  
  // Smart Tip Mode
  smartTipMode: SmartTipMode;
  isReplayPaused: boolean;
  
  // Actions
  setPlaybackSpeed: (speed: number) => void;
  seekToTime: (time: number) => void;
  addCoachingTip: (tip: Omit<CoachingTip, 'id'>) => void;
  dismissCoachingTip: () => void;
  addSegment: (segment: ReplaySegment) => void;
  clearCoaching: () => void;
  toggleVoice: () => void;
  setSmartTipMode: (mode: SmartTipMode) => void;
  togglePlayPause: () => void;
  jumpToNextTip: () => void;
  jumpToPreviousTip: () => void;
  jumpToNextHighlight: () => void;
  
  // Analysis
  getTipsInRange: (startTime: number, endTime: number) => CoachingTip[];
  getTipsForLap: (lapNumber: number) => CoachingTip[];
  
  // Health Overlay (CATH-003d)
  healthMarkers: HealthMarker[];
  showHealthMarkers: boolean;
  healthMarkersLoading: boolean;
  loadHealthMarkers: (sessionId: string) => Promise<void>;
  toggleHealthMarkers: () => void;
  clearHealthMarkers: () => void;
  
  // Alert Overlay (CATH-003d extension)
  alertMarkers: AlertMarker[];
  showAlertMarkers: boolean;
  alertMarkersLoading: boolean;
  loadAlertMarkers: (sessionId: string, startTime?: number, endTime?: number) => Promise<void>;
  toggleAlertMarkers: () => void;
  clearAlertMarkers: () => void;
  seekToAlert: (alertId: string) => void;
}

const ReplayCoachingContext = createContext<ReplayCoachingContextValue | null>(null);

export function ReplayCoachingProvider({ children }: { children: React.ReactNode }) {
  const { replayMetrics, isConnected } = useLMUToolsWebSocket({ includeReplayMetrics: true });

  const [coachingTips, setCoachingTips] = useState<CoachingTip[]>([]);
  const [activeCoachingTip, setActiveCoachingTip] = useState<CoachingTip | null>(null);
  const [segments, setSegments] = useState<ReplaySegment[]>([]);
  const [playbackSpeed, setPlaybackSpeedState] = useState(1);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [smartTipMode, setSmartTipModeState] = useState<SmartTipMode>(SmartTipMode.Off);
  const [isReplayPaused, setIsReplayPaused] = useState(false);
  
  // Health Overlay State (CATH-003d)
  const [healthMarkers, setHealthMarkers] = useState<HealthMarker[]>([]);
  const [showHealthMarkers, setShowHealthMarkers] = useState(true);
  const [healthMarkersLoading, setHealthMarkersLoading] = useState(false);
  
  // Alert Overlay State (CATH-003d extension)
  const [alertMarkers, setAlertMarkers] = useState<AlertMarker[]>([]);
  const [showAlertMarkers, setShowAlertMarkers] = useState(true);
  const [alertMarkersLoading, setAlertMarkersLoading] = useState(false);

  // Derive replay state from LMU Tools
  const isReplayMode = isConnected && replayMetrics !== null;
  const isReplayActive = replayMetrics?.isReplayActive ?? false;
  const replayLength = replayMetrics?.replayLength ?? 0;
  const currentReplayTime = replayMetrics?.currentReplayTime ?? 0;

  // Voice synthesis for coaching tips
  const speakCoachingTip = useCallback(async (tip: CoachingTip) => {
    try {
      const textToSpeak = tip.detailMessage || tip.message;
      console.log('[ReplayCoaching] 🎙️ Speaking:', textToSpeak);

      const response = await fetch('http://localhost:3001/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'auto', // Uses user's configured provider (ElevenLabs, Azure, or Local)
          text: textToSpeak,
        }),
      });

      if (!response.ok) {
        console.error('[ReplayCoaching] TTS request failed:', response.statusText);
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      
      // Apply selected speaker device (use system default if not set)
      const deviceId = localStorage.getItem('audio_output_device');
      if (deviceId && deviceId !== 'default' && deviceId !== '' && (audio as any).setSinkId) {
        try {
          await (audio as any).setSinkId(deviceId);
          console.log('[ReplayCoaching] Using audio device:', deviceId);
        } catch (err) {
          console.warn('[ReplayCoaching] Custom device failed, using system default:', err);
        }
      }
      
      await audio.play();
      console.log('[ReplayCoaching] ✅ Speech delivered');
    } catch (error) {
      console.error('[ReplayCoaching] TTS delivery failed:', error);
    }
  }, []);

  // Auto-trigger coaching tips based on replay time
  useEffect(() => {
    if (!isReplayActive) return;

    // Find tips that should trigger at current time (within 500ms window)
    const triggerWindow = 500;
    const relevantTips = coachingTips.filter(tip => {
      const timeDiff = Math.abs(tip.timestamp - currentReplayTime);
      return timeDiff < triggerWindow && !tip.id.startsWith('triggered-');
    });

    if (relevantTips.length > 0 && !activeCoachingTip) {
      // Show highest severity tip
      const sortedTips = relevantTips.sort((a, b) => {
        const severityOrder = { critical: 0, warning: 1, info: 2 };
        return severityOrder[a.severity] - severityOrder[b.severity];
      });
      
      const tipToShow = sortedTips[0];
      setActiveCoachingTip(tipToShow);
      console.log('[ReplayCoaching] Triggered tip:', tipToShow.message);
      
      // Speak coaching tip if voice enabled
      if (voiceEnabled) {
        void speakCoachingTip(tipToShow);
      }
      
      // Auto-pause if Smart Tip Mode is enabled
      if (smartTipMode === SmartTipMode.AutoPause && !isReplayPaused) {
        setIsReplayPaused(true);
        console.log('[ReplayCoaching] Auto-paused for tip');
      }
    }
  }, [currentReplayTime, isReplayActive, coachingTips, activeCoachingTip, voiceEnabled, speakCoachingTip, smartTipMode, isReplayPaused]);

  const setPlaybackSpeed = useCallback((speed: number) => {
    setPlaybackSpeedState(speed);
    console.log('[ReplayCoaching] Playback speed set to:', speed);
    // TODO: Send command to LMU Tools to change replay speed if API available
  }, []);

  const seekToTime = useCallback((time: number) => {
    console.log('[ReplayCoaching] Seeking to:', time, 'ms');
    // TODO: Send command to LMU Tools to seek replay if API available
  }, []);

  const toggleVoice = useCallback(() => {
    setVoiceEnabled(prev => {
      const newState = !prev;
      console.log('[ReplayCoaching] Voice', newState ? 'enabled' : 'disabled');
      return newState;
    });
  }, []);

  const setSmartTipMode = useCallback((mode: SmartTipMode) => {
    setSmartTipModeState(mode);
    console.log('[ReplayCoaching] Smart Tip Mode:', mode);
  }, []);

  const togglePlayPause = useCallback(() => {
    setIsReplayPaused(prev => {
      const newState = !prev;
      console.log('[ReplayCoaching] Replay', newState ? 'paused' : 'playing');
      // TODO: Send command to LMU Tools to pause/play replay if API available
      return newState;
    });
  }, []);

  const jumpToNextTip = useCallback(() => {
    const currentIndex = coachingTips.findIndex(tip => tip.timestamp > currentReplayTime);
    if (currentIndex >= 0 && currentIndex < coachingTips.length) {
      const nextTip = coachingTips[currentIndex];
      seekToTime(nextTip.timestamp);
      console.log('[ReplayCoaching] Jumped to next tip:', nextTip.message);
    }
  }, [coachingTips, currentReplayTime, seekToTime]);

  const jumpToPreviousTip = useCallback(() => {
    const reversedTips = [...coachingTips].reverse();
    const previousTip = reversedTips.find(tip => tip.timestamp < currentReplayTime - 1000);
    if (previousTip) {
      seekToTime(previousTip.timestamp);
      console.log('[ReplayCoaching] Jumped to previous tip:', previousTip.message);
    }
  }, [coachingTips, currentReplayTime, seekToTime]);

  const jumpToNextHighlight = useCallback(() => {
    if (segments.length === 0) return;
    
    const nextSegment = segments.find(seg => seg.startTime > currentReplayTime);
    if (nextSegment) {
      seekToTime(nextSegment.startTime);
      console.log('[ReplayCoaching] Jumped to highlight:', nextSegment.label);
    }
  }, [segments, currentReplayTime, seekToTime]);

  const addCoachingTip = useCallback((tip: Omit<CoachingTip, 'id'>) => {
    const newTip: CoachingTip = {
      ...tip,
      id: `tip-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    };
    
    setCoachingTips(prev => [...prev, newTip]);
    console.log('[ReplayCoaching] Added tip:', newTip.message, 'at', newTip.timestamp, 'ms');
    
    return newTip.id;
  }, []);

  const dismissCoachingTip = useCallback(() => {
    if (activeCoachingTip) {
      // Mark as triggered so it doesn't show again
      setCoachingTips(prev => prev.map(tip =>
        tip.id === activeCoachingTip.id
          ? { ...tip, id: `triggered-${tip.id}` }
          : tip
      ));
      setActiveCoachingTip(null);
      console.log('[ReplayCoaching] Dismissed tip');
    }
  }, [activeCoachingTip]);

  const addSegment = useCallback((segment: ReplaySegment) => {
    setSegments(prev => [...prev, segment]);
    console.log('[ReplayCoaching] Added segment:', segment.label);
  }, []);

  const clearCoaching = useCallback(() => {
    setCoachingTips([]);
    setActiveCoachingTip(null);
    setSegments([]);
    console.log('[ReplayCoaching] Cleared all coaching data');
  }, []);

  const getTipsInRange = useCallback((startTime: number, endTime: number) => {
    return coachingTips.filter(tip => 
      tip.timestamp >= startTime && tip.timestamp <= endTime
    );
  }, [coachingTips]);

  const getTipsForLap = useCallback((lapNumber: number) => {
    return coachingTips.filter(tip => tip.lapNumber === lapNumber);
  }, [coachingTips]);

  // ============================================================================
  // Health Marker Functions (CATH-003d)
  // ============================================================================

  /**
   * Format tooltip text for health marker
   */
  const formatHealthTooltip = useCallback((snap: {
    trigger: HealthSnapshotTrigger;
    bufferSize: number;
    backoffAttempts: number;
    backoffExhausted: boolean;
    consecutiveFailures: number;
  }): string => {
    const lines = [
      `📊 ${snap.trigger.replace(/_/g, ' ').toUpperCase()}`,
      `Buffer: ${snap.bufferSize} events`,
    ];
    
    if (snap.backoffAttempts > 0) {
      lines.push(`Backoff: attempt ${snap.backoffAttempts}`);
    }
    
    if (snap.backoffExhausted) {
      lines.push('⚠️ IPC backoff exhausted');
    }
    
    if (snap.consecutiveFailures > 0) {
      lines.push(`Failures: ${snap.consecutiveFailures} consecutive`);
    }
    
    return lines.join('\n');
  }, []);

  /**
   * Determine severity from snapshot data
   */
  const getHealthSeverity = useCallback((snap: {
    trigger: HealthSnapshotTrigger;
    backoffExhausted: boolean;
    consecutiveFailures: number;
  }): 'info' | 'warning' | 'critical' => {
    if (snap.backoffExhausted || snap.trigger === 'critical_threshold') {
      return 'critical';
    }
    if (snap.trigger === 'warning_threshold' || snap.consecutiveFailures >= 2) {
      return 'warning';
    }
    return 'info';
  }, []);

  /**
   * Load health markers for a session from the Vault
   */
  const loadHealthMarkers = useCallback(async (sessionId: string) => {
    if (!sessionId) {
      console.warn('[ReplayCoaching] Cannot load health markers: no sessionId');
      return;
    }

    setHealthMarkersLoading(true);
    
    try {
      const response = await fetch(`/api/vault/health/session/${encodeURIComponent(sessionId)}`);
      
      if (!response.ok) {
        console.warn('[ReplayCoaching] Failed to load health markers:', response.statusText);
        setHealthMarkersLoading(false);
        return;
      }
      
      const snapshots = await response.json();
      
      const markers: HealthMarker[] = snapshots.map((snap: {
        _id?: string;
        capturedAt: string | Date;
        trigger: HealthSnapshotTrigger;
        bufferSize: number;
        backoffAttempts: number;
        backoffExhausted: boolean;
        consecutiveFailures: number;
      }) => ({
        id: snap._id || `health-${new Date(snap.capturedAt).getTime()}`,
        timestamp: new Date(snap.capturedAt).getTime(),
        trigger: snap.trigger,
        bufferSize: snap.bufferSize,
        backoffAttempts: snap.backoffAttempts,
        backoffExhausted: snap.backoffExhausted,
        consecutiveFailures: snap.consecutiveFailures,
        tooltip: formatHealthTooltip(snap),
        severity: getHealthSeverity(snap),
      }));
      
      setHealthMarkers(markers);
      console.log(`[ReplayCoaching] 🏥 Loaded ${markers.length} health markers for session ${sessionId}`);
    } catch (error) {
      console.error('[ReplayCoaching] Error loading health markers:', error);
    } finally {
      setHealthMarkersLoading(false);
    }
  }, [formatHealthTooltip, getHealthSeverity]);

  /**
   * Toggle health marker visibility
   */
  const toggleHealthMarkers = useCallback(() => {
    setShowHealthMarkers(prev => {
      const newState = !prev;
      console.log('[ReplayCoaching] Health markers', newState ? 'shown' : 'hidden');
      return newState;
    });
  }, []);

  /**
   * Clear all health markers
   */
  const clearHealthMarkers = useCallback(() => {
    setHealthMarkers([]);
    console.log('[ReplayCoaching] Cleared health markers');
  }, []);

  // ============================================================================
  // Alert Marker Functions (CATH-003d extension)
  // ============================================================================

  /**
   * Format tooltip text for alert marker
   */
  const formatAlertTooltip = useCallback((alert: {
    title: string;
    category: string;
    severity: string;
    status: string;
    context?: { trackName?: string; lapNumber?: number };
  }): string => {
    const categoryIcons: Record<string, string> = {
      hardware: '🔧',
      software: '💻',
      network: '🌐',
      performance: '📊',
      user_error: '👤',
      sim_bug: '🐛',
      unknown: '❓',
    };
    const icon = categoryIcons[alert.category] || '⚠️';
    
    const lines = [
      `${icon} ${alert.title}`,
      `Category: ${alert.category.replace(/_/g, ' ')}`,
      `Status: ${alert.status}`,
    ];
    
    if (alert.context?.trackName) {
      lines.push(`Track: ${alert.context.trackName}`);
    }
    if (alert.context?.lapNumber) {
      lines.push(`Lap: ${alert.context.lapNumber}`);
    }
    
    return lines.join('\n');
  }, []);

  /**
   * Map alert severity to display severity
   */
  const mapAlertSeverity = useCallback((severity: string): 'info' | 'warning' | 'critical' => {
    if (severity === 'critical' || severity === 'error') return 'critical';
    if (severity === 'warning') return 'warning';
    return 'info';
  }, []);

  /**
   * Load alert markers for a session from AlertTriage persistence
   */
  const loadAlertMarkers = useCallback(async (
    sessionId: string,
    startTime?: number,
    endTime?: number
  ) => {
    if (!sessionId) {
      console.warn('[ReplayCoaching] Cannot load alert markers: no sessionId');
      return;
    }

    setAlertMarkersLoading(true);
    
    try {
      // Try to use the IPC-based persistence API if available
      const api = (window as unknown as { alertTriageAPI?: {
        list: (filter?: { sessionId?: string; status?: string }) => Promise<unknown[]>;
      } }).alertTriageAPI;
      
      let alerts: unknown[] = [];
      
      if (api?.list) {
        // Use IPC to fetch alerts for this session
        alerts = await api.list({ sessionId });
        console.log(`[ReplayCoaching] 🚨 Loaded ${alerts.length} alerts via IPC for session ${sessionId}`);
      } else {
        // Fallback: try HTTP API
        const params = new URLSearchParams({ sessionId });
        if (startTime) params.append('startTime', startTime.toString());
        if (endTime) params.append('endTime', endTime.toString());
        
        const response = await fetch(`/api/alerts/session?${params}`);
        
        if (response.ok) {
          alerts = await response.json();
          console.log(`[ReplayCoaching] 🚨 Loaded ${alerts.length} alerts via HTTP for session ${sessionId}`);
        } else {
          console.warn('[ReplayCoaching] HTTP alert fetch failed:', response.statusText);
        }
      }
      
      // Transform alerts to markers
      const markers: AlertMarker[] = (alerts as Array<{
        _id?: string;
        id?: string;
        title: string;
        category: string;
        severity: string;
        status: string;
        context?: { 
          timestamp?: number | string;
          trackName?: string;
          lapNumber?: number;
          replayable?: boolean;
        };
        timestamp?: number | string;
        createdAt?: string;
      }>)
        .filter(alert => {
          // Filter to alerts with valid timestamps in range
          const ts = alert.context?.timestamp || alert.timestamp || (alert.createdAt ? new Date(alert.createdAt).getTime() : null);
          if (!ts) return false;
          const timestamp = typeof ts === 'string' ? new Date(ts).getTime() : ts;
          if (startTime && timestamp < startTime) return false;
          if (endTime && timestamp > endTime) return false;
          return true;
        })
        .map(alert => {
          const ts = alert.context?.timestamp || alert.timestamp || new Date(alert.createdAt!).getTime();
          const timestamp = typeof ts === 'string' ? new Date(ts).getTime() : ts;
          
          return {
            id: `alert-marker-${alert._id || alert.id}`,
            alertId: alert._id || alert.id || '',
            timestamp,
            category: alert.category || 'unknown',
            severity: mapAlertSeverity(alert.severity),
            title: alert.title,
            tooltip: formatAlertTooltip(alert),
            status: (alert.status as AlertMarker['status']) || 'pending',
            replayable: alert.context?.replayable ?? false,
          };
        });
      
      setAlertMarkers(markers);
      console.log(`[ReplayCoaching] 🚨 Processed ${markers.length} alert markers`);
    } catch (error) {
      console.error('[ReplayCoaching] Error loading alert markers:', error);
    } finally {
      setAlertMarkersLoading(false);
    }
  }, [formatAlertTooltip, mapAlertSeverity]);

  /**
   * Toggle alert marker visibility
   */
  const toggleAlertMarkers = useCallback(() => {
    setShowAlertMarkers(prev => {
      const newState = !prev;
      console.log('[ReplayCoaching] Alert markers', newState ? 'shown' : 'hidden');
      return newState;
    });
  }, []);

  /**
   * Clear all alert markers
   */
  const clearAlertMarkers = useCallback(() => {
    setAlertMarkers([]);
    console.log('[ReplayCoaching] Cleared alert markers');
  }, []);

  /**
   * Seek to a specific alert's timestamp
   */
  const seekToAlert = useCallback((alertId: string) => {
    const marker = alertMarkers.find(m => m.alertId === alertId || m.id === alertId);
    if (marker) {
      seekToTime(marker.timestamp);
      console.log('[ReplayCoaching] Seeked to alert:', marker.title);
    } else {
      console.warn('[ReplayCoaching] Alert not found:', alertId);
    }
  }, [alertMarkers, seekToTime]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!isReplayMode) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in input/textarea
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;

      switch (e.key) {
        case ' ': // Spacebar - Play/Pause
          e.preventDefault();
          togglePlayPause();
          break;
        
        case 'ArrowLeft': // Left arrow - Seek backward
          e.preventDefault();
          if (e.shiftKey) {
            seekToTime(Math.max(0, currentReplayTime - 30000)); // -30s
          } else {
            seekToTime(Math.max(0, currentReplayTime - 5000)); // -5s
          }
          break;
        
        case 'ArrowRight': // Right arrow - Seek forward
          e.preventDefault();
          if (e.shiftKey) {
            seekToTime(Math.min(replayLength, currentReplayTime + 30000)); // +30s
          } else {
            seekToTime(Math.min(replayLength, currentReplayTime + 5000)); // +5s
          }
          break;
        
        case 'ArrowUp': // Up arrow - Previous tip
          e.preventDefault();
          jumpToPreviousTip();
          break;
        
        case 'ArrowDown': // Down arrow - Next tip
          e.preventDefault();
          jumpToNextTip();
          break;
        
        case '1':
          e.preventDefault();
          setPlaybackSpeed(0.25);
          break;
        
        case '2':
          e.preventDefault();
          setPlaybackSpeed(0.5);
          break;
        
        case '3':
          e.preventDefault();
          setPlaybackSpeed(1);
          break;
        
        case '4':
          e.preventDefault();
          setPlaybackSpeed(2);
          break;
        
        case '5':
          e.preventDefault();
          setPlaybackSpeed(4);
          break;
        
        case 't':
        case 'T': {
          e.preventDefault();
          // Cycle through smart tip modes
          const modes = [SmartTipMode.Off, SmartTipMode.AutoPause, SmartTipMode.HighlightsOnly];
          const currentIndex = modes.indexOf(smartTipMode);
          const nextMode = modes[(currentIndex + 1) % modes.length];
          setSmartTipMode(nextMode);
          break;
        }
        
        case 'h':
        case 'H':
          e.preventDefault();
          jumpToNextHighlight();
          break;
        
        case 'Escape':
          e.preventDefault();
          dismissCoachingTip();
          if (isReplayPaused && smartTipMode === SmartTipMode.AutoPause) {
            setIsReplayPaused(false);
            console.log('[ReplayCoaching] Resumed after tip dismiss');
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isReplayMode,
    currentReplayTime,
    replayLength,
    smartTipMode,
    isReplayPaused,
    togglePlayPause,
    seekToTime,
    jumpToNextTip,
    jumpToPreviousTip,
    jumpToNextHighlight,
    setPlaybackSpeed,
    setSmartTipMode,
    dismissCoachingTip,
  ]);

  const value: ReplayCoachingContextValue = {
    isReplayMode,
    isReplayActive,
    replayLength,
    currentReplayTime,
    playbackSpeed,
    coachingTips,
    activeCoachingTip,
    segments,
    voiceEnabled,
    smartTipMode,
    isReplayPaused,
    setPlaybackSpeed,
    seekToTime,
    addCoachingTip,
    dismissCoachingTip,
    addSegment,
    clearCoaching,
    toggleVoice,
    setSmartTipMode,
    togglePlayPause,
    jumpToNextTip,
    jumpToPreviousTip,
    jumpToNextHighlight,
    getTipsInRange,
    getTipsForLap,
    // Health Overlay (CATH-003d)
    healthMarkers,
    showHealthMarkers,
    healthMarkersLoading,
    loadHealthMarkers,
    toggleHealthMarkers,
    clearHealthMarkers,
    // Alert Overlay (CATH-003d extension)
    alertMarkers,
    showAlertMarkers,
    alertMarkersLoading,
    loadAlertMarkers,
    toggleAlertMarkers,
    clearAlertMarkers,
    seekToAlert,
  };

  return (
    <ReplayCoachingContext.Provider value={value}>
      {children}
    </ReplayCoachingContext.Provider>
  );
}

export function useReplayCoaching() {
  const context = useContext(ReplayCoachingContext);
  if (!context) {
    throw new Error('useReplayCoaching must be used within ReplayCoachingProvider');
  }
  return context;
}

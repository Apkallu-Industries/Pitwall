// hooks/useLMUToolsWebSocket.ts
// Connects to LMU Tools native WebSocket endpoints to consume rich session data
// Port is always 6398 (LMU Tools HTTP server port 6397 + 1)

import { useState, useEffect, useRef } from 'react';

export interface LMUToolsDriver {
  position: number;
  driverName: string;
  vehicleName: string;
  carClass: string;
  lapNumber: number;
  lastLapTime: number;
  bestLapTime: number;
  gap: string;
  gapToLeader: string;
  timeBehindLeader: number;
  timeBehindNext: number;
  isPlayer: boolean;
  pitState: string;
  lapsLed: number;
  teamName?: string;
  nationality?: string;
}

export interface LMUToolsSessionInfo {
  session: string; // "Practice", "Qualifying", "Race"
  sessionType: number;
  sessionTime: number;
  sessionTimeRemaining: number;
  sessionLapsRemaining: number;
  currentEventTime: number;
  trackName: string;
  trackConfig: string;
  airTemp: number;
  trackTemp: number;
  isTimedSession: boolean;
  sessionHasGreenFlag: boolean;
  sessionHasRedFlag: boolean;
  yellowFlagState: number;
  safetyCarActive: boolean;
  code80Active: boolean;
}

export interface LMUToolsStandingsHistory {
  lap: number;
  standings: Array<{
    position: number;
    driverId: string;
    driverName: string;
  }>;
}

export interface LMUToolsReplayMetrics {
  replayLength: number;
  currentReplayTime: number;
  isReplayActive: boolean;
}

interface UseLMUToolsWebSocketReturn {
  drivers: LMUToolsDriver[];
  sessionInfo: LMUToolsSessionInfo | null;
  standingsHistory: LMUToolsStandingsHistory[];
  replayMetrics: LMUToolsReplayMetrics | null;
  isConnected: boolean;
  connectionError: string | null;
  playerDriver: LMUToolsDriver | null;
}

/**
 * Hook to connect to LMU Tools native WebSocket endpoints
 * Provides rich session data that LMU Tools already parses and structures
 * 
 * @param options.enabled - Whether to connect to the WebSocket (default: true)
 * @param options.includeReplayMetrics - Whether to connect to replay metrics endpoint (default: false)
 * @returns Session data from LMU Tools
 */
export function useLMUToolsWebSocket(options: {
  enabled?: boolean;
  includeReplayMetrics?: boolean;
} = {}): UseLMUToolsWebSocketReturn {
  const { enabled = true, includeReplayMetrics = false } = options;

  const [drivers, setDrivers] = useState<LMUToolsDriver[]>([]);
  const [sessionInfo, setSessionInfo] = useState<LMUToolsSessionInfo | null>(null);
  const [standingsHistory, setStandingsHistory] = useState<LMUToolsStandingsHistory[]>([]);
  const [replayMetrics, setReplayMetrics] = useState<LMUToolsReplayMetrics | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const replayWsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const WS_URL = 'ws://localhost:6398/websocket/controlpanel';
    const REPLAY_WS_URL = 'ws://localhost:6398/websocket/replaymetrics';
    const RECONNECT_DELAY = 3000;

    function connectControlPanel() {
      try {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('[useLMUToolsWebSocket] ✅ Connected to LMU Tools control panel');
          setIsConnected(true);
          setConnectionError(null);
        };

        ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);

            if (message && message.type === 'standings' && message.body) {
              // Update driver standings
              setDrivers(message.body);
              console.log('[useLMUToolsWebSocket] 📊 Standings updated:', message.body.length, 'drivers');
            } else if (message && message.type === 'sessionInfo' && message.body) {
              // Update session info
              setSessionInfo(message.body);
              console.log('[useLMUToolsWebSocket] 🏁 Session info updated:', message.body.session);
            } else if (message && message.type === 'standingsHistory' && message.body) {
              // Update standings history
              setStandingsHistory(message.body);
              console.log('[useLMUToolsWebSocket] 📈 Standings history updated:', message.body.length, 'laps');
            }
          } catch (error) {
            console.error('[useLMUToolsWebSocket] ❌ Failed to parse message:', error);
          }
        };

        ws.onerror = (error) => {
          console.error('[useLMUToolsWebSocket] ❌ WebSocket error:', error);
          setConnectionError('WebSocket connection error');
        };

        ws.onclose = () => {
          console.log('[useLMUToolsWebSocket] 🔌 Disconnected from LMU Tools');
          setIsConnected(false);

          // Attempt reconnection
          if (enabled) {
            console.log(`[useLMUToolsWebSocket] 🔄 Reconnecting in ${RECONNECT_DELAY / 1000}s...`);
            reconnectTimeoutRef.current = setTimeout(() => {
              connectControlPanel();
            }, RECONNECT_DELAY);
          }
        };
      } catch (error) {
        console.error('[useLMUToolsWebSocket] ❌ Failed to create WebSocket:', error);
        setConnectionError('Failed to connect to LMU Tools');
      }
    }

    function connectReplayMetrics() {
      if (!includeReplayMetrics) return;

      try {
        const ws = new WebSocket(REPLAY_WS_URL);
        replayWsRef.current = ws;

        ws.onopen = () => {
          console.log('[useLMUToolsWebSocket] ✅ Connected to LMU Tools replay metrics');
        };

        ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);

            if (message && message.type === 'replayMetrics' && message.body) {
              setReplayMetrics(message.body);
              console.log('[useLMUToolsWebSocket] 📹 Replay metrics updated:', message.body);
            }
          } catch (error) {
            console.error('[useLMUToolsWebSocket] ❌ Failed to parse replay metrics:', error);
          }
        };

        ws.onerror = (error) => {
          console.error('[useLMUToolsWebSocket] ❌ Replay metrics WebSocket error:', error);
        };

        ws.onclose = () => {
          console.log('[useLMUToolsWebSocket] 🔌 Disconnected from replay metrics');
        };
      } catch (error) {
        console.error('[useLMUToolsWebSocket] ❌ Failed to create replay metrics WebSocket:', error);
      }
    }

    // Connect to both endpoints
    connectControlPanel();
    if (includeReplayMetrics) {
      connectReplayMetrics();
    }

    // Cleanup on unmount
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (replayWsRef.current) {
        replayWsRef.current.close();
      }
    };
  }, [enabled, includeReplayMetrics]);

  // Derive player driver from standings
  const playerDriver = drivers.find(d => d.isPlayer) || null;

  return {
    drivers,
    sessionInfo,
    standingsHistory,
    replayMetrics,
    isConnected,
    connectionError,
    playerDriver,
  };
}

import { useEffect, useMemo, useRef, useState } from 'react';

/**
 * Lightweight WebSocket telemetry consumer.
 * Tracks connection state, last message, packet rate, and last packet age.
 */
export function useWebSocketTelemetry(url, { enabled = true } = {}) {
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const [lastMessage, setLastMessage] = useState(null);
  const [packets, setPackets] = useState(0);
  const [lastPacketTs, setLastPacketTs] = useState(null);
  const wsRef = useRef(null);
  const rateRef = useRef({ lastCount: 0, lastTime: Date.now(), rate: 0 });

  const stats = useMemo(() => {
    const now = Date.now();
    const ageSec = lastPacketTs ? (now - lastPacketTs) / 1000 : null;
    return {
      packetRate: rateRef.current.rate,
      lastPacketAgeSec: ageSec,
      packets,
    };
  }, [packets, lastPacketTs]);

  useEffect(() => {
    if (!enabled || !url) return () => {};

    const ws = new WebSocket(url);
    wsRef.current = ws;
    setError(null);

    ws.onopen = () => setConnected(true);
    ws.onerror = (ev) => {
      setError(ev?.message || 'WebSocket error');
      setConnected(false);
    };
    ws.onclose = () => setConnected(false);
    ws.onmessage = (evt) => {
      setPackets((p) => p + 1);
      setLastPacketTs(Date.now());
      try {
        setLastMessage(JSON.parse(evt.data));
      } catch {
        setLastMessage(evt.data);
      }

      // packet rate calc
      const now = Date.now();
      const delta = now - rateRef.current.lastTime;
      if (delta >= 1000) {
        const diff = packets + 1 - rateRef.current.lastCount;
        rateRef.current = { lastCount: packets + 1, lastTime: now, rate: diff / (delta / 1000) };
      }
    };

    return () => {
  try { ws.close(); } catch (_err) { /* noop */ }
      wsRef.current = null;
      setConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, enabled]);

  return { connected, error, lastMessage, stats };
}

export default useWebSocketTelemetry;

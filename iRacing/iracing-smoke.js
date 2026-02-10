#!/usr/bin/env node
/**
 * iRacing sidecar smoke test
 * - Polls HTTP status
 * - Optionally samples first few WS frames
 * Exit codes:
 * 0 = success (sdk detected + connected OR any WS frame received)
 * 2 = SDK not detected
 * 3 = not connected / no frames within timeout
 * 4 = network/other error
 */

/* eslint-env node */
/* eslint-disable no-undef */
const { WebSocket } = require('ws');

const HTTP_URL = process.env.IRACING_STATUS_URL || 'http://localhost:3001/api/iracing/status';
const WS_URL = process.env.IRACING_WS_URL || 'ws://localhost:3001';
const STATUS_TIMEOUT_MS = 2000;
const WS_TIMEOUT_MS = 5000;


async function fetchJson(url, timeoutMs) {
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    clearTimeout(t);
    throw err;
  }
}

async function checkStatus() {
  try {
    const status = await fetchJson(HTTP_URL, STATUS_TIMEOUT_MS);
    const { sdkDetected, connected, freshnessMs } = status;
    console.log('[smoke] status:', { sdkDetected, connected, freshnessMs });
    if (!sdkDetected) return { ok: false, code: 2, status };
    if (connected) return { ok: true, code: 0, status };
    return { ok: false, code: 3, status };
  } catch (err) {
    console.error('[smoke] status error:', err.message || err);
    return { ok: false, code: 4, status: null };
  }
}

async function sampleWsFrames() {
  return new Promise((resolve) => {
    const ws = new WebSocket(WS_URL);
    const timeout = setTimeout(() => {
      console.error('[smoke] WS timeout');
  try { ws.close(); } catch (_e) { /* ignore */ }
      resolve({ ok: false, code: 3, frames: [] });
    }, WS_TIMEOUT_MS);

    const frames = [];
    ws.on('open', () => console.log('[smoke] WS open', WS_URL));
    ws.on('message', (data) => {
      try { frames.push(JSON.parse(data.toString())); }
      catch { frames.push({ raw: data.toString() }); }
      if (frames.length >= 5) {
        clearTimeout(timeout);
        ws.close();
        resolve({ ok: true, code: 0, frames });
      }
    });
    ws.on('error', (err) => {
      clearTimeout(timeout);
      console.error('[smoke] WS error:', err.message || err);
      resolve({ ok: false, code: 4, frames });
    });
    ws.on('close', () => {
      if (frames.length > 0) {
        clearTimeout(timeout);
        resolve({ ok: true, code: 0, frames });
      }
    });
  });
}

async function main() {
  const status = await checkStatus();
  if (status.ok) {
    console.log('[smoke] status ok');
    process.exit(0);
  }

  // If SDK detected but not yet connected, try WS to see if frames arrive.
  if (status.code === 3 || status.code === 2) {
    const wsResult = await sampleWsFrames();
    if (wsResult.ok) {
      console.log('[smoke] received frames:', wsResult.frames.slice(0, 2));
      process.exit(0);
    }
    process.exit(wsResult.code);
  }

  process.exit(status.code);
}

main();

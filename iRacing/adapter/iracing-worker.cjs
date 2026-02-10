// iRacing native adapter worker (optional isolation)
const adapter = require('./iracing-adapter-native.cjs');

let lastFrameTs = null;
let heartbeatTimer = null;

function wireEvents() {
  adapter.on('telemetry:frame', (frame) => {
    lastFrameTs = Date.now();
    safeSend({ type: 'telemetry:frame', data: frame });
  });

  adapter.on('telemetry:sessionInfo', (sessionInfo) => {
    safeSend({ type: 'telemetry:sessionInfo', data: sessionInfo });
  });

  adapter.on('telemetry:state', (state) => {
    safeSend({ type: 'telemetry:state', data: state });
  });
}

async function startAdapter() {
  try {
    await adapter.start();
    const ok = (typeof adapter.waitForConnection === 'function')
      ? await adapter.waitForConnection(parseInt(process.env.IRACING_LINK_TIMEOUT_MS, 10) || 5000)
      : true;

    if (!ok) {
      safeSend({ type: 'telemetry:state', data: { state: 'stopped', game: 'iracing', reason: 'link-failed' } });
      return;
    }

    safeSend({ type: 'handshake', data: { gameId: 'iracing', ready: true } });
    safeSend({ type: 'telemetry:state', data: { state: 'running', game: 'iracing' } });

    heartbeatTimer = setInterval(() => {
      const age = lastFrameTs ? Date.now() - lastFrameTs : null;
      const status = age !== null && age > 4000 ? 'stale' : 'healthy';
      safeSend({ type: 'telemetry:heartbeat', data: { game: 'iracing', ageMs: age, status } });
    }, 2000);
  } catch (e) {
    safeSend({ type: 'telemetry:state', data: { state: 'stopped', game: 'iracing', reason: e.message } });
  }
}

async function stopAdapter() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  try {
    await adapter.stop();
  } catch (e) {
    // swallow
  }
}

function safeSend(payload) {
  if (process && typeof process.send === 'function') {
    try { process.send(payload); } catch (e) { /* ignore */ }
  }
}

wireEvents();

process.on('message', async (msg) => {
  if (!msg || !msg.type) return;
  if (msg.type === 'start') {
    await startAdapter();
  } else if (msg.type === 'stop') {
    await stopAdapter();
    process.exit(0);
  }
});

process.on('disconnect', async () => {
  await stopAdapter();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await stopAdapter();
  process.exit(0);
});

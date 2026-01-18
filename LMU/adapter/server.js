// adapters/lmu/server.js
// Lightweight runner to start the LMU adapter from Electron main

try {
  const { start } = require('./telemetry-server');
  const port = Number(process.env.LMU_BRIDGE_PORT || 3011);
  start({ port });
  // Keep process alive
  process.on('SIGINT', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));
} catch (e) {
  console.error('[LMU Runner] failed to start:', e?.message || e);
  process.exit(1);
}

// LMU legacy runner shim
// - Boots the archival LMU hybrid adapter (REST + UDP + WS) with explicit port overrides
// - Ensures ports come from LegacyAdapterProxyManager registry to avoid collisions

const path = require('path');

function main() {
  // Ports injected by LegacyAdapterProxyManager via env overrides
  const wsPort = Number(process.env.LMU_BRIDGE_PORT || 3011);
  const httpPort = Number(process.env.LMU_BRIDGE_HTTP_PORT || 3012);
  const udpPort = process.env.LMU_UDP_PORT ? Number(process.env.LMU_UDP_PORT) : undefined;

  const runnerPath = path.join(__dirname, '..', '..', 'Archive', 'adapters', 'lmu', 'telemetry-server.cjs');
  const { start } = require(runnerPath);

  console.log(`[lmu.runner] starting LMU adapter ws=${wsPort} http=${httpPort}${udpPort ? ` udp=${udpPort}` : ''}`);

  start({
    port: wsPort,
    httpPort,
    udpPort,
  });

  const shutdown = () => {
    console.log('[lmu.runner] shutting down');
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();

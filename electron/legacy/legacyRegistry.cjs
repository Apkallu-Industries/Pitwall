const path = require('path');

// Legacy adapter registry describing ports, health endpoints, and runner entrypoints
// Runner paths point to the original legacy servers under Archive/* to avoid rewrites.

const ROOT = path.resolve(__dirname, '..', '..');

const legacyRegistry = {
  lmu: {
    id: 'lmu',
    name: 'Le Mans Ultimate',
    wsPort: 3011,
    httpPort: 3012,
    udpPort: 3055,
    healthPath: '/api/lmu/status',
    runner: path.join(ROOT, 'electron', 'legacy', 'lmu.runner.cjs'),
    env: {
      LMU_BRIDGE_PORT: 3011,
      LMU_BRIDGE_HTTP_PORT: 3012,
      LMU_UDP_PORT: 3055,
    },
  },
  acc: {
    id: 'acc',
    name: 'Assetto Corsa Competizione',
    wsPort: 3021,
    httpPort: 3022,
    udpPort: 3025,
    healthPath: '/api/acc/status',
    runner: path.join(ROOT, 'Archive', 'adapters', 'acc', 'server.cjs'),
  },
  pmr: {
    id: 'pmr',
    name: 'Project Motor Racing',
    wsPort: 3031,
    httpPort: 3032,
    udpPort: 7576,
    healthPath: '/api/pmr/status',
    runner: path.join(ROOT, 'Archive', 'adapters', 'pmr', 'server.cjs'),
  },
  rennsport: {
    id: 'rennsport',
    name: 'Rennsport',
    wsPort: 3030,
    httpPort: null,
    healthPath: '/api/rennsport/status',
    runner: path.join(ROOT, 'Archive', 'adapters', 'rennsport', 'server.cjs'),
  },
  ac: {
    id: 'ac',
    name: 'Assetto Corsa',
    wsPort: 3015,
    httpPort: null,
    healthPath: '/api/ac/status',
    runner: path.join(ROOT, 'Archive', 'adapters', 'ac', 'server.cjs'),
  },
  iracing: {
    id: 'iracing',
    name: 'iRacing',
    wsPort: 3021,
    httpPort: 3021,
    healthPath: '/api/iracing/status',
    runner: path.join(ROOT, 'electron', 'legacy', 'iracing.runner.cjs'),
    env: (adapter) => ({
      IRACING_WS_PORT: adapter.wsPort,
      IRACING_HTTP_PORT: adapter.httpPort || adapter.wsPort,
    }),
  },
  'lmu-motec': {
    id: 'lmu-motec',
    name: 'LMU MoTeC Export',
    wsPort: 3016,
    httpPort: null,
    healthPath: '/api/lmu-motec/status',
    runner: path.join(ROOT, 'Archive', 'adapters', 'lmu-motec', 'server.cjs'),
  },
};

function listLegacyAdapters() {
  return Object.values(legacyRegistry);
}

function getLegacyAdapter(id) {
  return legacyRegistry[id] || null;
}

module.exports = {
  legacyRegistry,
  listLegacyAdapters,
  getLegacyAdapter,
};

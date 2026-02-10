// Unified telemetry game profile registry (Layer 1: Auto-Describe)
// Each profile defines capabilities, recommended ports, and auto-detect/auto-fix support.

export const TELEMETRY_PROFILES = [
  {
    id: 'ACC',
    name: 'Assetto Corsa Competizione',
  telemetryType: ['UDP', 'Shared Memory'],
  expectedPorts: { udp: 3025, ws: 3021, http: 3022 },
  wsUrl: 'ws://localhost:3021',
  httpUrl: 'http://localhost:3022',
    capabilities: ['live', 'replay', 'historical', 'health'],
    instructions: [
      'In ACC: Options → General → Enable UDP telemetry. Set UDP port to 3025 and frequency to 60Hz.',
      'Ensure DDRE is running on the same PC; no port forwarding required.',
    ],
    layers: {
      autoDescribe: true,
      autoStart: true,
      autoDetect: true,
      autoFix: true,
    },
    detect: {
      processes: ['AC2-Win64-Shipping.exe'],
      udp: [{ host: 'localhost', port: 3025 }],
      sharedMemory: ['ACCSharedMemory'],
    },
    fix: {
      configFiles: ['Documents/Assetto Corsa Competizione/Config/accBroadcast.json'],
      actions: ['ensure ports', 'enable broadcast'],
    },
  },
  {
    id: 'AC_EVO',
    name: 'Assetto Corsa Evo',
  telemetryType: ['UDP', 'Shared Memory'],
  expectedPorts: { udp: 3025, ws: 3021, http: 3022 },
  wsUrl: 'ws://localhost:3021',
  httpUrl: 'http://localhost:3022',
    capabilities: ['live', 'health'],
    instructions: [
      'Early Access assumptions: ACC-style UDP/shmem. Point UDP to 3025; keep DDRE on same PC.',
      'Once schema stabilizes, auto-fix will patch the broadcast config similarly to ACC.',
    ],
    layers: {
      autoDescribe: true,
      autoStart: true,
      autoDetect: true,
      autoFix: 'planned',
    },
    detect: {
      processes: ['AC_Evo.exe'],
      udp: [{ host: 'localhost', port: 3025 }],
      sharedMemory: ['ACCSharedMemory'],
    },
    fix: {
      configFiles: ['Documents/Assetto Corsa Evo/Config/accBroadcast.json'],
      actions: ['ensure ports', 'enable broadcast'],
    },
  },
  {
    id: 'IRACING',
    name: 'iRacing',
  telemetryType: ['SDK', 'File'],
  expectedPorts: { udp: null, ws: 3001, http: 3001 },
  wsUrl: 'ws://localhost:3001',
  httpUrl: 'http://localhost:3001',
  requiresSdk: true,
    capabilities: ['live', 'replay', 'historical'],
    instructions: [
      'SDK is always on. DDRE reads shared memory / .ibt logs; no port config required.',
      'Install iRacing SDK (iRSDK64.dll) to enable live telemetry.',
    ],
    layers: {
      autoDescribe: true,
      autoStart: true,
      autoDetect: true,
      autoFix: false,
    },
    detect: {
      processes: ['iRacingSim64DX11.exe'],
      files: ['Documents/iRacing/telemetry/*.ibt'],
    },
  },
  {
    id: 'LMU',
    name: 'Le Mans Ultimate',
  telemetryType: ['UDP', 'File'],
  expectedPorts: { udp: 3055, ws: 3011, http: 3012 },
  wsUrl: 'ws://localhost:3011',
  httpUrl: 'http://localhost:3012',
    capabilities: ['live', 'historical', 'health'],
    instructions: [
      'Enable telemetry export in settings. Set UDP plugin port to 3055 if available.',
      'DuckDB exports appear in UserData/Telemetry; DDRE can ingest when enabled.',
    ],
    layers: {
      autoDescribe: true,
      autoStart: true,
      autoDetect: true,
      autoFix: true,
    },
    detect: {
      processes: ['LeMansUltimate.exe'],
      udp: [{ host: 'localhost', port: 3055 }],
      files: ['Documents/Le Mans Ultimate/UserData/Telemetry/*.duckdb'],
    },
    fix: {
      configFiles: ['Documents/Le Mans Ultimate/UserData/Telemetry/config.json'],
      actions: ['enable telemetry', 'set UDP port', 'set DuckDB path'],
    },
  },
  {
    id: 'RENNSPORT',
    name: 'Rennsport',
  telemetryType: ['UDP', 'File'],
  expectedPorts: { udp: 9763, ws: 3030, http: null },
  wsUrl: 'ws://localhost:3030',
  httpUrl: null,
    capabilities: ['live', 'historical', 'health'],
    instructions: [
      'Enable UDP telemetry in settings; set port to 9763.',
      'MoTeC log creation can be ingested when present.',
    ],
    layers: {
      autoDescribe: true,
      autoStart: true,
      autoDetect: true,
      autoFix: true,
    },
    detect: {
      processes: ['Rennsport.exe'],
      udp: [{ host: 'localhost', port: 9763 }],
      files: ['Documents/RENNsport/Telemetry/*.ld'],
    },
    fix: {
      configFiles: ['Documents/RENNsport/Settings/telemetry.json'],
      actions: ['enable UDP', 'set port'],
    },
  },
  {
    id: 'PMR',
    name: 'Project Motor Racing',
  telemetryType: ['UDP'],
  expectedPorts: { udp: 7576, ws: 3021, http: null },
  wsUrl: 'ws://localhost:3021',
  httpUrl: null,
    capabilities: ['live', 'health'],
    instructions: [
      'No config required. PMR broadcasts on UDP 7576 by default; DDRE listens automatically.',
    ],
    layers: {
      autoDescribe: true,
      autoStart: true,
      autoDetect: true,
      autoFix: false,
    },
    detect: {
      udp: [{ host: 'localhost', port: 7576 }],
    },
  },
];

export const PROFILE_BY_ID = TELEMETRY_PROFILES.reduce((acc, profile) => {
  acc[profile.id] = profile;
  return acc;
}, {});

export default TELEMETRY_PROFILES;

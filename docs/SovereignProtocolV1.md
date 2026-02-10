# Sovereign Protocol v1: Switchboard Handshake

The **Switchboard Handshake** is the "diplomatic ritual" required for any Sovereign Island to establish a trusted telemetry link with the DDRE Switchboard (Launcher). This protocol ensures that the launcher knows exactly what capabilities an island provides before opening the gate.

## The Handshake Sequence

1.  **Spawn:** The Switchboard spawns the Island sidecar process.
2.  **Handshake:** The Island sidecar generates and sends a `handshake` packet to the Switchboard within 5 seconds.
3.  **Validation:** The Switchboard validates the packet. If invalid or missing after 5 seconds, an **Abort Sequence** is triggered (process termination).
4.  **Proof of Life:** The Switchboard waits for the first `telemetry:frame` (the "pulse").
5.  **Synchronization:** Once the pulse is received, the Switchboard broadcasts `handshake:connected` to all windows.
6.  **Confirmation:** The Island UI displays a "CONNECTED" banner for 2 seconds.

## Handshake Contract (JSON)

```json
{
  "islandId": "string",       // Unique ID (e.g., "ACC", "IRACING")
  "version": "string",        // Internal version of the island app
  "capabilities": {
    "supportsTelemetry": true,
    "supportsInputs": true,
    "supportsSessionState": true,
    "supportsReplay": false,
    "supportsCoaching": true
  },
  "adapters": {
    "telemetry": "ready",
    "inputs": "ready",
    "session": "ready"
  },
  "heartbeatInterval": 100,   // Frequency of telemetry pulses (ms)
  "timestamp": 1234567890     // Generation timestamp
}
```

## Implementation Guide

Every island must include a `handshake.cjs` helper and trigger the handshake in its `app.cjs` bootstrap:

### Helper (`handshake.cjs`)
```javascript
module.exports = {
  generateHandshake: () => ({
    islandId: 'MY_SIM',
    version: '1.0.0',
    capabilities: { ... },
    adapters: { ... },
    heartbeatInterval: 100,
    timestamp: Date.now()
  })
};
```

### Integration (`app.cjs`)
```javascript
const { parentPort } = require('electron');
const { generateHandshake } = require('./handshake.cjs');

if (parentPort) {
  parentPort.postMessage({ type: 'handshake', data: generateHandshake() });
}
```

## Error Handling

*   **HANDSHAKE_TIMEOUT:** If no packet arrive in 5s, the Switchboard kills the process.
*   **MALFORMED_HANDSHAKE:** If required fields are missing, the Switchboard refuses the link.

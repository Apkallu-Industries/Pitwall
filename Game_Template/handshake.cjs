/**
 * Switchboard Handshake Helper - Generic Template
 * 
 * Generates the diplomatic handshake packet required for the Switchboard to open the gate.
 * Strictly follows Sovereign Protocol v1.
 * 
 * [INSTRUCTIONS FOR NEW GAMES]
 * 1. Update islandId to your game code (e.g., 'ACC', 'IRACING').
 * 2. Set version to your app's version.
 * 3. Define capabilities based on what your implementation supports.
 * 4. Update adapters readiness as they initialize.
 */

function generateHandshake() {
    const islandId = 'TEMPLATE'; // TODO: Update to Game ID
    const version = '1.0.0';

    const capabilities = {
        supportsTelemetry: true,
        supportsInputs: false,
        supportsSessionState: true,
        supportsReplay: false,
        supportsCoaching: false
    };

    const adapters = {
        telemetry: 'ready',
        inputs: 'pending',
        session: 'ready'
    };

    return {
        islandId,
        version,
        capabilities,
        adapters,
        heartbeatInterval: 100, // ms
        timestamp: Date.now()
    };
}

module.exports = { generateHandshake };

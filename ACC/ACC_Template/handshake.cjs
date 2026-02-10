const path = require('path');
const Ajv = require('ajv');
const schema = require('../../src/shared/handshake/schema.json');

function generateHandshake() {
    const payload = {
        gameId: 'acc',
        displayName: 'Assetto Corsa Competizione',
        version: '3.0.0-sovereign',
        heartbeatIntervalMs: 2000,
        capabilities: {
            telemetry: true,
            aiCoaching: true,
            voice: true
        },
        ready: false
    };
    const ajv = new Ajv();
    const validate = ajv.compile(schema);
    if (!validate(payload)) {
        console.error('Handshake validation error:', validate.errors);
    }
    return payload;
}

module.exports = { generateHandshake };

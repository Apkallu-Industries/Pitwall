const path = require('path');
const Ajv = require('ajv');
const schema = require('../../src/shared/handshake/schema.json');

function generateHandshake() {
    const payload = {
        gameId: 'Rennsport',
        displayName: 'Rennsport',
        capabilities: {
            telemetry: true,
            aiCoaching: false,
            voice: false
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

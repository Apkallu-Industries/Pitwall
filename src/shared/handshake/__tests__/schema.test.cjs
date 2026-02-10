const Ajv = require('ajv');
const schema = require('../schema.json');

const ajv = new Ajv();
const validate = ajv.compile(schema);

const validPayload = {
    gameId: 'acc',
    displayName: 'Assetto Corsa Competizione',
    capabilities: {
        telemetry: true,
        aiCoaching: true,
        voice: false
    },
    ready: false
};

const invalidPayload = {
    gameId: 'acc',
    // missing displayName
    capabilities: {
        telemetry: true
    },
    ready: 'not-a-boolean'
};

console.log('--- Handshake Schema Validation Tests ---');

if (validate(validPayload)) {
    console.log('✅ Valid payload passed validation.');
} else {
    console.error('❌ Valid payload FAILED validation:', validate.errors);
    process.exit(1);
}

if (!validate(invalidPayload)) {
    console.log('✅ Invalid payload correctly rejected.');
    console.log('   Errors found:', validate.errors.map(e => `${e.instancePath} ${e.message}`).join(', '));
} else {
    console.error('❌ Invalid payload INCORRECTLY passed validation.');
    process.exit(1);
}

console.log('--- All Tests Passed ---');

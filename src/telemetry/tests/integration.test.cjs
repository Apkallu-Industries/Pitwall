// src/telemetry/tests/integration.test.cjs
// Full pipeline verification: Schema -> Reader -> Mapper

const assert = require('assert');
const { createStructReader } = require('../createStructReader.cjs');
const { mapToUnified } = require('../telemetryMapper.cjs');
const accSchema = require('../../../ACC/structs/acc.json');
const koffi = require('koffi');

async function runIntegrationTest() {
    console.log('🧪 Running Pipeline Integration Test (Mock ACC)...');

    try {
        // 1. Create Reader
        const structConfig = await createStructReader(accSchema, 'physics');
        const { Struct, size } = structConfig;
        console.log(`- Created struct reader. Struct size: ${size} bytes`);

        // 2. Prepare Mock Buffer (ACC Physics)
        // Offsets: 0: packetId, 4: gas, 8: brake, 16: gear, 20: rpms, 28: speedKmh
        const buf = Buffer.alloc(size);
        buf.writeInt32LE(12345, 0);   // packetId
        buf.writeFloatLE(0.85, 4);    // gas
        buf.writeFloatLE(0.1, 8);     // brake
        buf.writeInt32LE(3, 16);      // gear (3rd)
        buf.writeInt32LE(7500, 20);   // rpms
        buf.writeFloatLE(155.6, 28);  // speedKmh

        // 3. Decode
        const rawData = koffi.decode(buf, Struct);
        console.log(`- Decoded raw data: PacketID=${rawData.packetId}, Speed=${rawData.speedKmh}`);

        // 4. Map to Unified
        const unified = mapToUnified('acc', rawData);
        console.log(`- Mapped to UnifiedTelemetrySample:`, JSON.stringify(unified.sample, null, 2));

        // 5. Assertions
        assert.strictEqual(unified.game, 'acc');
        assert.strictEqual(unified.packetId, 12345);
        assert.strictEqual(unified.sample.speedKmh, 155.6);
        assert.strictEqual(unified.sample.gear, 3);
        assert.strictEqual(unified.sample.rpm, 7500);
        assert.strictEqual(unified.sample.throttle, 0.85);

        console.log('✅ Integration Test PASSED');
    } catch (err) {
        console.error('❌ Integration Test FAILED:', err);
        process.exit(1);
    }
}

runIntegrationTest();

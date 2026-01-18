// R3E/adapter/r3e-reader-native.cjs
// Native reader for RaceRoom Racing Experience using the high-performance utility stack.

const emitter = require('../../shared/services/backendEmitter.cjs');
const { createStructReader } = require('../../src/telemetry/createStructReader.cjs');
const { getCache, readStructFast, reset } = require('../../src/telemetry/memoryProbeCache.cjs');
const AdaptiveTicker = require('../../src/telemetry/adaptiveTicker.cjs');
const { mapToUnified } = require('../../src/telemetry/telemetryMapper.cjs');
const r3eSchema = require('../../src/telemetry/structs/r3e.json');

const MAP_NAME = '$R3E$';
const PROBE_ID = 'r3e_shared';

let ticker = null;
let lastSample = null;

async function startR3EReader() {
    if (ticker) return;

    try {
        console.log('[r3e] 🏁 Initializing High-Performance intake...');

        // 1. Prepare struct
        const structConfig = await createStructReader(r3eSchema, 'shared');

        // 2. Initialize cached memory probe
        await getCache(PROBE_ID, MAP_NAME, structConfig);

        // 3. Setup adaptive ticker
        ticker = new AdaptiveTicker(20); // 50Hz base for R3E

        ticker.on('tick', () => {
            try {
                const rawData = readStructFast(PROBE_ID);
                if (!rawData) return;

                const sample = mapToUnified('r3e', rawData);
                lastSample = sample;

                emitter.emit('telemetry:sample', sample);

                // Occasional log
                if (Date.now() % 5000 < 25) {
                    console.debug(`[r3e] 🏎️  Version: ${rawData.version_major}.${rawData.version_minor} | Speed: ${Math.round(sample.sample.speedKmh)}km/h | Gear: ${sample.sample.gear}`);
                }
            } catch (err) {
                console.warn('[r3e] tick error:', err.message);
            }
        });

        ticker.start();
        console.log('[r3e] 🏛️  Now polling via AdaptiveTicker.');

    } catch (err) {
        console.error('[r3e] ❌ Initialization failed:', err.message);
        throw err;
    }
}

function stopR3EReader() {
    if (ticker) {
        ticker.stop();
        ticker = null;
    }
    reset(PROBE_ID);
    console.log('[r3e] 🛑 Stopped.');
}

function getLastR3ESample() {
    return lastSample;
}

module.exports = {
    startR3EReader,
    stopR3EReader,
    getLastR3ESample
};

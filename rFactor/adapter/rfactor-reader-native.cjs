// rFactor/adapter/rfactor-reader-native.cjs
// Native reader for rFactor 2 using the high-performance utility stack.

const emitter = require('../../shared/services/backendEmitter.cjs');
const { createStructReader } = require('../../src/telemetry/createStructReader.cjs');
const { getCache, readStructFast, reset } = require('../../src/telemetry/memoryProbeCache.cjs');
const AdaptiveTicker = require('../../src/telemetry/adaptiveTicker.cjs');
const { mapToUnified } = require('../../src/telemetry/telemetryMapper.cjs');
const rf2Schema = require('../../src/telemetry/structs/rf2.json');

const MAP_NAME = '$rFactor2SMMP_Telemetry$';
const PROBE_ID = 'rf2_telemetry';

let ticker = null;
let lastSample = null;

async function startRF2Reader() {
    if (ticker) return;

    try {
        console.log('[rf2] 🏁 Initializing High-Performance intake...');

        // 1. Prepare struct
        const structConfig = await createStructReader(rf2Schema, 'telemetry');

        // 2. Initialize cached memory probe
        await getCache(PROBE_ID, MAP_NAME, structConfig);

        // 3. Setup adaptive ticker
        ticker = new AdaptiveTicker(10); // 100Hz base for RF2 (as it's high fidelity)

        ticker.on('tick', () => {
            try {
                const rawData = readStructFast(PROBE_ID);
                if (!rawData) return;

                const sample = mapToUnified('rf2', rawData);
                lastSample = sample;

                emitter.emit('telemetry:sample', sample);

                // Occasional log
                if (Date.now() % 5000 < 15) {
                    console.debug(`[rf2] 🏎️  ID: ${rawData.mID} | Speed: ${Math.round(sample.sample.speedKmh)}km/h | RPM: ${Math.round(sample.sample.rpm)}`);
                }
            } catch (err) {
                console.warn('[rf2] tick error:', err.message);
            }
        });

        ticker.start();
        console.log('[rf2] 🏛️  Now polling via AdaptiveTicker.');

    } catch (err) {
        console.error('[rf2] ❌ Initialization failed:', err.message);
        throw err;
    }
}

function stopRF2Reader() {
    if (ticker) {
        ticker.stop();
        ticker = null;
    }
    reset(PROBE_ID);
    console.log('[rf2] 🛑 Stopped.');
}

function getLastRF2Sample() {
    return lastSample;
}

module.exports = {
    startRF2Reader,
    stopRF2Reader,
    getLastRF2Sample
};

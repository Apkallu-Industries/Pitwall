// AMS2/adapter/ams2-reader-native.cjs
// Native reader for Automobilista 2 (Madness Engine) using the high-performance utility stack.

const emitter = require('../../shared/services/backendEmitter.cjs');
const { createStructReader } = require('../../src/telemetry/createStructReader.cjs');
const { getCache, readStructFast, reset } = require('../../src/telemetry/memoryProbeCache.cjs');
const AdaptiveTicker = require('../../src/telemetry/adaptiveTicker.cjs');
const { mapToUnified } = require('../../src/telemetry/telemetryMapper.cjs');
const ams2Schema = require('../../src/telemetry/structs/ams2.json');

const MAP_NAME = '$pcars2$';
const PROBE_ID = 'ams2_shared';

let ticker = null;
let lastSample = null;

async function startAMS2Reader() {
    if (ticker) return;

    try {
        console.log('[ams2] 🏁 Initializing SHM intake...');

        // 1. Prepare struct
        const structConfig = await createStructReader(ams2Schema, 'shared_memory');

        // 2. Initialize cached memory probe
        await getCache(PROBE_ID, MAP_NAME, structConfig);

        // 3. Setup adaptive ticker
        ticker = new AdaptiveTicker(16); // 60Hz base

        ticker.on('tick', () => {
            try {
                const rawData = readStructFast(PROBE_ID);
                if (!rawData) return;

                const sample = mapToUnified('ams2', rawData);
                lastSample = sample;

                emitter.emit('telemetry:sample', sample);

                // Occasional log
                if (Date.now() % 5000 < 20) {
                    console.debug(`[ams2] 🏎️  Build: ${rawData.mBuildVersionNumber} | Speed: ${Math.round(sample.sample.speedKmh)}km/h | RPM: ${Math.round(sample.sample.rpm)}`);
                }
            } catch (err) {
                console.warn('[ams2] tick error:', err.message);
            }
        });

        ticker.start();
        console.log('[ams2] 🏛️  Now polling via AdaptiveTicker.');

    } catch (err) {
        console.error('[ams2] ❌ Initialization failed:', err.message);
        throw err;
    }
}

function stopAMS2Reader() {
    if (ticker) {
        ticker.stop();
        ticker = null;
    }
    reset(PROBE_ID);
    console.log('[ams2] 🛑 Stopped.');
}

function getLastAMS2Sample() {
    return lastSample;
}

module.exports = {
    startAMS2Reader,
    stopAMS2Reader,
    getLastAMS2Sample
};

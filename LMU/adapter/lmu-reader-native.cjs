const EventEmitter = require('events');
const { createStructReader } = require('../../src/telemetry/createStructReader.cjs');
const { getCache, readStructFast, reset } = require('../../src/telemetry/memoryProbeCache.cjs');
const AdaptiveTicker = require('../../src/telemetry/adaptiveTicker.cjs');
const { mapToUnified } = require('../../src/telemetry/telemetryMapper.cjs');
const rf2Schema = require('../../src/telemetry/structs/rf2.json');

const MAP_NAME = '$rFactor2SMMP_Telemetry$';
const PROBE_ID = 'lmu_telemetry';

let ticker = null;
let lastSample = null;
const events = new EventEmitter();

async function startLMUReader(callback) {
    if (ticker) return;

    try {
        console.log('[LMU] 🏁 Initializing High-Performance Native Shared Memory intake...');

        // 1. Prepare struct
        const structConfig = await createStructReader(rf2Schema, 'telemetry');

        // 2. Initialize cached memory probe
        await getCache(PROBE_ID, MAP_NAME, structConfig);

        // 3. Setup adaptive ticker
        ticker = new AdaptiveTicker(16); // ~60Hz

        ticker.on('tick', () => {
            try {
                const rawData = readStructFast(PROBE_ID);
                if (!rawData) return;

                const sample = mapToUnified('rf2', rawData);
                lastSample = sample;

                if (callback) callback({ type: 'telemetry:frame', ...sample });
                events.emit('telemetry:frame', sample);

                // Diagnostic log every 5s
                if (Date.now() % 5000 < 20) {
                    console.log(`[LMU] 🏎️  Speed: ${Math.round(sample.sample.speedKmh)}km/h | RPM: ${Math.round(sample.sample.rpm)}`);
                }
            } catch (err) {
                // Silently ignore tick errors to prevent crash
            }
        });

        ticker.start();
        console.log('[LMU] 🏛️  Native SHM Reader Active.');
        return true;
    } catch (err) {
        console.warn('[LMU] ⚠️ Native intake failed (sim probably closed):', err.message);
        return false;
    }
}

function stopLMUReader() {
    if (ticker) {
        ticker.stop();
        ticker = null;
    }
    reset(PROBE_ID);
    console.log('[LMU] 🛑 Stopped.');
}

function getLastLMUSample() {
    return lastSample;
}

module.exports = {
    startLMUReader,
    stopLMUReader,
    getLastLMUSample,
    events
};

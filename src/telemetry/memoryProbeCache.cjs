// src/telemetry/memoryProbeCache.cjs
// Caches shared‑memory mappings and provides high‑performance fast‑path reads.

const SharedMemoryReader = require('../../shared/services/SharedMemoryReader.cjs');

/** @type {Map<string, SharedMemoryReader>} */
const probes = new Map();

/**
 * @param {string} probeId - Unique ID for the probe (e.g., 'acc_physics')
 * @param {string} mapName - Win32 mapping name
 * @param {object} structConfig - { Struct, size }
 * @returns {Promise<SharedMemoryReader>}
 */
async function getCache(probeId, mapName, structConfig) {
    if (probes.has(probeId)) {
        return probes.get(probeId);
    }

    const reader = new SharedMemoryReader({ mapName, struct: structConfig });
    await reader.start();

    probes.set(probeId, reader);
    return reader;
}

/**
 * Fast-path read from a specific probe.
 * @param {string} probeId 
 * @returns {object|null}
 */
function readStructFast(probeId) {
    const reader = probes.get(probeId);
    if (!reader) return null;
    return reader.read();
}

/**
 * Resets a specific probe or all probes.
 * @param {string} [probeId] 
 */
function reset(probeId) {
    if (probeId) {
        const reader = probes.get(probeId);
        if (reader) {
            reader.stop();
            probes.delete(probeId);
        }
    } else {
        for (const reader of probes.values()) {
            reader.stop();
        }
        probes.clear();
    }
}

module.exports = {
    getCache,
    readStructFast,
    reset
};

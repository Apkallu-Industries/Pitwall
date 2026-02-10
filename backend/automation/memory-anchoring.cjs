// backend/automation/memory-anchoring.cjs
// Cathedral Memory Offset Registry
// Part of UAF Phase 4

const MemoryOffsets = {
    pmr: {
        pitFuelLiters: { base: 0x0, type: "Float", signature: "F3 0F 11 05 ?? ?? ?? ?? 48 8B 05" }, // Example: To be resolved via scanner
        pitRequestFlag: { base: 0x0, type: "Int", signature: "89 0D ?? ?? ?? ?? 85 C9 74" }
    },
    acevo: {
        // ACC Heritage: Memory blocks (graphics, static, physics)
        pitFuelLiters: { block: "graphics", offset: 0x1D0, type: "Float" }, // Based on Heritage mapping
        pitMenuState: { block: "static", offset: 0x100, type: "Int" }
    }
};

/**
 * Resolve a memory anchor for a specific sim and key
 */
function resolveAnchor(simId, key) {
    const sim = MemoryOffsets[simId];
    if (!sim) return null;
    return sim[key] || null;
}

module.exports = {
    MemoryOffsets,
    resolveAnchor
};

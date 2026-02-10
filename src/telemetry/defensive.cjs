// src/telemetry/defensive.cjs
// Simple defensive helpers for memory access.
function isBadPtr(ptr) {
    // In koffi, a null pointer has address 0 or is falsy.
    return !ptr || ptr.isNull?.() || ptr.address === 0;
}
function guardSize(buffer, expected) {
    if (buffer.byteLength < expected) {
        throw new Error(`Buffer too small: ${buffer.byteLength} < ${expected}`);
    }
}
module.exports = { isBadPtr, guardSize };

// tests/pmr-udp-tests.cjs
// Simple test harness for PMR UDP parser robustness
// Run with: node tests/pmr-udp-tests.cjs

const { decodeRaceInfo, decodeParticipant, decodeTelemetryPacket, UDPPacketType } = require('../backend/telemetry/udp/pmr-parser.cjs');

function testDecode(fn, buffer, description) {
    try {
        const result = fn(buffer);
        console.log(`[PASS] ${description}:`, result);
    } catch (e) {
        console.warn(`[WARN] ${description} threw error:`, e.message);
    }
}

// Helper to create a buffer with given bytes
function buf(...bytes) {
    return Buffer.from(bytes);
}

// 1. Empty packet
testDecode(decodeRaceInfo, buf(), 'Empty packet for RaceInfo');

// 2. Too short packet (only type byte)
testDecode(decodeRaceInfo, buf(UDPPacketType.RaceInfo), 'Too short RaceInfo packet');

// 3. Malformed dynamic string (length exceeds buffer)
const malformedStr = Buffer.concat([
    buf(UDPPacketType.RaceInfo, 0, 0), // type + version
    Buffer.from([0xFF]), // length 255 but no data
]);
testDecode(decodeRaceInfo, malformedStr, 'Malformed dynamic string in RaceInfo');

// 4. Participant packet with insufficient data
const shortParticipant = Buffer.concat([
    buf(UDPPacketType.ParticipantRaceState, 0, 0), // type + version
    buf(0x01), // isPlayerRaw
    // missing vehicleId and strings
]);
testDecode(decodeParticipant, shortParticipant, 'Short Participant packet');

// 5. Telemetry packet with truncated wheel list
const shortTelemetry = Buffer.concat([
    buf(UDPPacketType.ParticipantVehicleTelemetry, 0, 0), // type + version
    Buffer.alloc(4, 0), // vehicleId
    buf(0x01), // wheel count = 1 but no wheel data
]);
testDecode(decodeTelemetryPacket, shortTelemetry, 'Short Telemetry packet');

console.log('PMR UDP parser robustness tests completed.');

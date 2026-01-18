// PMR/adapter/standard/pmr-structs.cjs
// Bridge to existing PMR parser logic.

const parser = require('../pmr-parser.cjs');

/**
 * Cathedral Standard Structs for PMR.
 * Since PMR uses UDP with manual buffer parsing, this module
 * exports the packet types and decoding functions from the core parser.
 */
module.exports = {
    // Packet Types
    PacketType: parser.UDPPacketType,
    SessionState: parser.UDPRaceSessionState,
    
    // Decoding functions
    decodeRaceInfo: parser.decodeRaceInfo,
    decodeParticipant: parser.decodeParticipant,
    decodeTelemetry: parser.decodeTelemetryPacket,
    
    // Constants
    PORTS: {
        GAME: 7576,
        SIMHUB: 7573
    },
    MULTICAST: '224.0.0.150'
};

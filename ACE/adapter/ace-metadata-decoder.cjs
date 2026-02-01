const AdaptiveDecoder = require('../../Game_Template/archeology/AdaptiveDecoder.cjs');

/**
 * ACEVO Metadata Decoder
 * Extends the Cathedral Archaeology AdaptiveDecoder.
 */
class AceMetadataDecoder extends AdaptiveDecoder {
    constructor() {
        const schema = {
            track: { type: "utf16", hints: ["SPA", "MONZA", "NORDS", "NURBURGRING", "IMOLA", "KYALAMI", "MISANO", "ZOLDER", "BRANDS", "SILVERSTONE", "HUNGARORING", "BARCELONA", "PAUL_RICARD"] },
            carModel: { type: "utf16", hints: ["PORSCHE", "BMW", "FERRARI", "LAMBORGHINI", "AUDI", "MERCEDES", "MCLAREN", "ASTON", "HONDA", "LEXUS", "BENTLEY", "NISSAN"] },
            smVersion: { type: "utf16", hints: ["AC_EVO", "EVO", "KUNOS"] }
        };
        super(schema);
    }

    decode(buffer) {
        // Legacy ACC offsets for Heritage check
        const heritageOffsets = {
            smVersion: 0,
            carModel: 30,
            track: 62
        };

        const result = this.performSovereignDecode(buffer, heritageOffsets);

        // Flatten for Adapter consumption
        return {
            ...result.metadata,
            confidence: result.confidence,
            origin: result.origin,
            valid: result.confidence > 0.1
        };
    }
}

const decoderInstance = new AceMetadataDecoder();
module.exports = {
    decodeMetadata: (buf) => decoderInstance.decode(buf)
};



/**
 * Cathedral Archaeology — Adaptive Decoder (AdaptiveDecoder.cjs)
 * Part of the Golden Path Protocol v1.
 * 
 * Base class for all lineage-aware sim decoders.
 * Handles hint-based scanning, confidence scoring, and origin tracking.
 */

class AdaptiveDecoder {
    constructor(schema = {}) {
        this.schema = schema;
    }

    /**
     * Decode a UTF-16LE string safely
     */
    decodeString(buffer, offset, maxLength) {
        if (offset + maxLength * 2 > buffer.length) return "";
        const slice = buffer.slice(offset, offset + maxLength * 2);
        const str = slice.toString('utf16le').split('\0')[0];
        return str.trim();
    }

    /**
     * Scan a buffer for a specific schema field using hints
     */
    scanFor(buffer, fieldSlug) {
        const field = this.schema[fieldSlug];
        if (!field || !field.hints) return null;

        const candidates = [];
        const step = 2; // UTF-16 alignment

        for (let i = 0; i < buffer.length - 64; i += step) {
            const str = this.decodeString(buffer, i, 32);
            if (str.length < 3) continue;

            let score = 0;
            // Hint-based lineage scoring
            field.hints.forEach(hint => {
                if (str.toUpperCase().includes(hint.toUpperCase())) score += 0.5;
            });

            // Sanity check
            if (/^[A-Za-z0-9_\- ]+$/.test(str)) score += 0.2;
            
            if (score > 1.0) {
                candidates.push({ str, offset: i, score: Math.min(1.0, score) });
            }
        }

        candidates.sort((a, b) => b.score - a.score);
        return candidates[0] || null;
    }

    /**
     * Base decode method - templates should override this
     * But it provides the "Golden Path" logic: Heritage -> Archaeology
     */
    performSovereignDecode(buffer, heritageOffsets = {}) {
        const result = {
            metadata: {},
            confidence: 0,
            origin: "Initial"
        };

        // 1. Heritage Layer (Fast check)
        let heritageScore = 0;
        const legacyData = {};
        
        for (const [key, offset] of Object.entries(heritageOffsets)) {
            const val = this.decodeString(buffer, offset, 32);
            legacyData[key] = val;
            
            // Validate against hints if available
            if (this.schema[key] && val) {
                this.schema[key].hints.forEach(hint => {
                    if (val.toUpperCase().includes(hint.toUpperCase())) heritageScore += 0.4;
                });
            }
        }

        if (heritageScore >= 0.8) {
            return {
                metadata: legacyData,
                confidence: Math.min(1.0, heritageScore),
                origin: "ACC Lineage"
            };
        }

        // 2. Archaeology Layer (Deep scan)
        const scannedData = {};
        let totalScore = 0;
        let fieldCount = 0;

        for (const key of Object.keys(this.schema)) {
            const candidate = this.scanFor(buffer, key);
            if (candidate) {
                scannedData[key] = candidate.str;
                totalScore += candidate.score;
            } else {
                scannedData[key] = legacyData[key] || "";
            }
            fieldCount++;
        }

        return {
            metadata: scannedData,
            confidence: fieldCount > 0 ? totalScore / fieldCount : 0,
            origin: "Dynamic Scan"
        };
    }
}

module.exports = AdaptiveDecoder;

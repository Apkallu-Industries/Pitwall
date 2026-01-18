/**
 * SignalExtractor - The Semantic Bridge
 * 
 * Translates raw iRacing telemetry variables into structured, 
 * categorized signals for AI and scoring.
 */

const fs = require('fs');
const path = require('path');

class SignalExtractor {
    constructor() {
        this.mapping = null;
        this.varHeaders = [];
        this.resolvedMapping = {};
        
        this._loadMapping();
    }

    _loadMapping() {
        try {
            const mappingPath = path.join(__dirname, 'mappings', 'iracing-variables.json');
            if (fs.existsSync(mappingPath)) {
                this.mapping = JSON.parse(fs.readFileSync(mappingPath, 'utf8'));
            } else {
                console.warn('[SignalExtractor] Mapping file not found:', mappingPath);
            }
        } catch (e) {
            console.error('[SignalExtractor] Failed to load mapping:', e.message);
        }
    }

    /**
     * Update the dynamic variable headers from the iRacing adapter
     * @param {Array} varHeaders - Current session's variable headers
     */
    updateVarHeaders(varHeaders) {
        this.varHeaders = varHeaders;
        this._resolveMapping();
    }

    /**
     * Resolve variable names in the mapping to actual header entries
     */
    _resolveMapping() {
        if (!this.mapping || !this.varHeaders.length) return;

        this.resolvedMapping = {};

        for (const [catName, catData] of Object.entries(this.mapping.categories)) {
            this.resolvedMapping[catName] = {
                priority: catData.priority,
                signals: this._resolveSignals(catData.variables)
            };
        }
    }

    _resolveSignals(vars) {
        const resolved = {};
        for (const [name, value] of Object.entries(vars)) {
            if (typeof value === 'object' && !Array.isArray(value)) {
                // Nested structure (e.g., tyres.LF)
                resolved[name] = this._resolveSignals(value);
            } else {
                // Leaf node (variable name or fallback array)
                const fallbacks = Array.isArray(value) ? value : [value];
                const header = this.varHeaders.find(vh => fallbacks.includes(vh.name));
                if (header) {
                    resolved[name] = header;
                }
            }
        }
        return resolved;
    }

    /**
     * Extract all categorized signals from the shared buffer
     * @param {Buffer} buffer - Shared memory buffer
     * @param {number} dataOffset - Offset to the active telemetry data buffer
     * @returns {Object} Structured signals
     */
    extract(buffer, dataOffset) {
        const signals = {};

        for (const [catName, catData] of Object.entries(this.resolvedMapping)) {
            signals[catName] = this._extractLevel(buffer, dataOffset, catData.signals);
            
            // Post-process: Calculate carcass if missing but components exist
            if (catName === 'tyres') {
                for (const side of ['LF', 'RF', 'LR', 'RR']) {
                    const tyre = signals.tyres[side];
                    if (tyre && !tyre.carcass && tyre.inside && tyre.middle && tyre.outside) {
                        tyre.carcass = parseFloat(((tyre.inside + tyre.middle + tyre.outside) / 3).toFixed(2));
                    }
                }
            }
        }

        return signals;
    }

    _extractLevel(buffer, dataOffset, signalsMapping) {
        const level = {};

        for (const [signalName, value] of Object.entries(signalsMapping)) {
            if (value.offset === undefined) {
                // Nested level
                level[signalName] = this._extractLevel(buffer, dataOffset, value);
            } else {
                // Leaf (header)
                const header = value;
                const pos = dataOffset + header.offset;
                
                try {
                    let val;
                    if (header.count > 1) {
                        val = [];
                        const size = this._getTypeSize(header.type);
                        for (let i = 0; i < header.count; i++) {
                            val.push(this._readValue(buffer, pos + (i * size), header.type));
                        }
                    } else {
                        val = this._readValue(buffer, pos, header.type);
                    }
                    level[signalName] = val;
                } catch (e) {
                    level[signalName] = null;
                }
            }
        }

        return level;
    }

    _getTypeSize(type) {
        switch (type) {
            case 0: return 1; // char / int8
            case 1: return 1; // bool / int8
            case 2: return 4; // int32
            case 3: return 4; // bitfield / int32
            case 4: return 4; // float / float32
            case 5: return 8; // double / float64
            default: return 4;
        }
    }

    _readValue(buffer, pos, type) {
        switch (type) {
            case 0: return buffer.readInt8(pos);
            case 1: return buffer.readInt8(pos) !== 0;
            case 2: return buffer.readInt32LE(pos);
            case 3: return buffer.readUInt32LE(pos);
            case 4: return buffer.readFloatLE(pos);
            case 5: return buffer.readDoubleLE(pos);
            default: return 0;
        }
    }
}

module.exports = new SignalExtractor();

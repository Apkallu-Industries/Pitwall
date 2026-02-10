/**
 * iRacing Sovereign Signal Extractor
 * 
 * Internalized logic to parse dynamic iRacing headers.
 */

class IracingSignalExtractor {
    constructor() {
        this.varHeaders = [];
    }

    updateVarHeaders(varHeaders) {
        this.varHeaders = varHeaders;
    }

    getTypeSize(type) {
        switch (type) {
            case 0: return 1; // char
            case 1: return 1; // bool
            case 2: return 4; // int32
            case 3: return 4; // bitfield
            case 4: return 4; // float
            case 5: return 8; // double
            default: return 4;
        }
    }

    readValue(buffer, pos, type) {
        try {
            switch (type) {
                case 0: return buffer.readInt8(pos);
                case 1: return buffer.readInt8(pos) !== 0;
                case 2: return buffer.readInt32LE(pos);
                case 3: return buffer.readUInt32LE(pos);
                case 4: return buffer.readFloatLE(pos);
                case 5: return buffer.readDoubleLE(pos);
                default: return 0;
            }
        } catch (e) { return 0; }
    }

    getValByHeader(buffer, dataOffset, header) {
        if (!header) return 0;
        const pos = dataOffset + header.offset;
        if (header.count > 1) {
            const arr = [];
            const typeSize = this.getTypeSize(header.type);
            for (let i = 0; i < header.count; i++) {
                arr.push(this.readValue(buffer, pos + (i * typeSize), header.type));
            }
            return arr;
        }
        return this.readValue(buffer, pos, header.type);
    }

    getVal(buffer, dataOffset, name) {
        const header = this.varHeaders.find(vh => vh.name === name);
        if (!header) return 0;

        const pos = dataOffset + header.offset;

        if (header.count > 1) {
            const arr = [];
            const typeSize = this.getTypeSize(header.type);
            for (let i = 0; i < header.count; i++) {
                arr.push(this.readValue(buffer, pos + (i * typeSize), header.type));
            }
            return arr;
        }

        return this.readValue(buffer, pos, header.type);
    }
}

module.exports = IracingSignalExtractor;

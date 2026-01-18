/**
 * Pure-JS Protobuf Decoder for Browser/Renderer
 * Decoupled from Node.js 'fs' and 'url' modules.
 */

export function decodeProtobuf(buffer, offset = 0, end = buffer.length, path = "") {
    const results = [];
    const tagCounts = {};
    while (offset < end) {
        let byte = buffer[offset++];
        const wireType = byte & 0x07;
        const tag = byte >> 3;
        
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        const occurrence = tagCounts[tag] > 1 ? `[${tagCounts[tag] - 1}]` : "";
        const currentPath = path ? `${path}.${tag}${occurrence}` : `${tag}${occurrence}`;

        let value;
        if (wireType === 0) { // Varint
            let varint = 0;
            let shift = 0;
            while (true) {
                let v = buffer[offset++];
                varint |= (v & 0x7F) << shift;
                if (!(v & 0x80)) break;
                shift += 7;
            }
            value = varint;
        } else if (wireType === 1) { // 64-bit
            value = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength).getFloat64(offset, true);
            offset += 8;
        } else if (wireType === 2) { // Length-delimited
            let length = 0;
            let shift = 0;
            while (true) {
                let v = buffer[offset++];
                length |= (v & 0x7F) << shift;
                if (!(v & 0x80)) break;
                shift += 7;
            }
            const subBuffer = buffer.slice(offset, offset + length);
            
            // Heuristic to check if it might be a nested message or a string
            const isAscii = subBuffer.length > 0 && Array.from(subBuffer).every(b => (b >= 32 && b <= 126) || b === 10 || b === 13);
            
            if (isAscii && subBuffer.length > 2) {
                value = `STR: ${new TextDecoder().decode(subBuffer)}`;
            } else {
                value = {
                    type: 'nested',
                    length,
                    data: decodeProtobuf(subBuffer, 0, length, currentPath)
                };
            }
            offset += length;
        } else if (wireType === 5) { // 32-bit
            value = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength).getFloat32(offset, true);
            offset += 4;
        } else {
            break;
        }

        results.push({ path: currentPath, tag, wireType, value });
    }
    return results;
}

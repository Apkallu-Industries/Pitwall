/**
 * Pure-JS Protobuf Encoder for Browser/Renderer
 * Encodes structured Protobuf representation into binary bytes.
 */

export function encodeVarint(value) {
    const bytes = [];
    while (value >= 0x80) {
        bytes.push((value & 0x7F) | 0x80);
        value >>= 7;
    }
    bytes.push(value);
    return new Uint8Array(bytes);
}

export function encodeProtobuf(entries) {
    const output = [];
    
    for (const entry of entries) {
        const { tag, wireType, value } = entry;
        
        // Encode Tag + Wire Type
        const header = (tag << 3) | wireType;
        output.push(...encodeVarint(header));
        
        if (wireType === 0) { // Varint
            output.push(...encodeVarint(value));
        } else if (wireType === 1) { // 64-bit
            const buffer = new ArrayBuffer(8);
            new DataView(buffer).setFloat64(0, value, true);
            output.push(...new Uint8Array(buffer));
        } else if (wireType === 2) { // Length-delimited
            let subBytes;
            if (value.type === 'nested') {
                subBytes = encodeProtobuf(value.data);
            } else if (typeof value === 'string' && value.startsWith('STR: ')) {
                subBytes = new TextEncoder().encode(value.substring(5));
            } else {
                // Fallback for raw data or other types
                subBytes = value instanceof Uint8Array ? value : new Uint8Array(value);
            }
            output.push(...encodeVarint(subBytes.length));
            output.push(...subBytes);
        } else if (wireType === 5) { // 32-bit
            const buffer = new ArrayBuffer(4);
            new DataView(buffer).setFloat32(0, value, true);
            output.push(...new Uint8Array(buffer));
        }
    }
    
    return new Uint8Array(output);
}

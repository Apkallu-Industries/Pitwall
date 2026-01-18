// src/telemetry/createStructReader.cjs
// Lazy‑load koffi and build a struct from a JSON schema.

let koffi = null;

async function loadKoffi() {
    if (!koffi) {
        koffi = require('koffi');
    }
    return koffi;
}

/**
 * Transforms schema fields into a Koffi-compatible object with padding.
 * Note: Koffi expects { fieldName: typeStr } or { fieldName: [align, typeStr] }
 */
function transformFieldsToPaddedObject(k, fields) {
    const members = {};
    let currentOffset = 0;
    let padCount = 0;

    // Sort fields by offset if present, otherwise assume they are in order
    const sortedFields = [...fields].sort((a, b) => (a.offset || 0) - (b.offset || 0));

    sortedFields.forEach(f => {
        const targetOffset = f.offset !== undefined ? f.offset : currentOffset;

        if (targetOffset > currentOffset) {
            const gap = targetOffset - currentOffset;
            members[`_pad${padCount++}`] = `uint8_t[${gap}]`;
            currentOffset += gap;
        } else if (targetOffset < currentOffset) {
            // Overlapping fields are not supported in simple struct definitions
            // This could happen if R3E schema has overlaps or incorrect offsets
            console.warn(`[createStructReader] Warning: Field ${f.name} target offset ${targetOffset} is less than current ${currentOffset}. Skipping padding.`);
        }

        members[f.name] = f.type;

        try {
            const size = k.sizeof(f.type);
            currentOffset += size;
        } catch (e) {
            // If type is not yet registered (e.g. named struct), this might fail
            // We'll assume the schema is correctly ordered or offsets are only for base types
            // In case of failure, we just increment based on some logic or ignore
            console.warn(`[createStructReader] Could not calculate size for ${f.type}, offset tracking might be off.`);
        }
    });

    return members;
}

/**
 * @param {object} schema - The full schema object (e.g., from structs/index.cjs)
 * @param {string} structKey - Key in schema.structs (e.g., 'physics')
 * @returns {Promise<object>} – { Struct, size }
 */
async function createStructReader(schema, structKey) {
    const k = await loadKoffi();

    // Register types (named structs) if provided
    if (schema.types) {
        for (const [name, def] of Object.entries(schema.types)) {
            try {
                k.struct(name, transformFieldsToPaddedObject(k, def.fields));
            } catch (e) {
                // Ignore if already registered
            }
        }
    }

    const def = schema.structs[structKey];
    if (!def) throw new Error(`Struct ${structKey} not found in schema ${schema.name}`);

    const koffiMembers = transformFieldsToPaddedObject(k, def.fields);

    // Use a unique name for the struct
    const structName = `r_${schema.name}_${structKey}_${Date.now()}`;

    let Struct;
    try {
        if (def.pack) {
            // Correct Koffi packed struct syntax: k.pack(name, members, N)
            Struct = k.pack(structName, koffiMembers, def.pack);
        } else {
            Struct = k.struct(structName, koffiMembers);
        }
    } catch (err) {
        console.error(`[createStructReader] FAILED to define ${structName}:`, err.message);
        throw err;
    }

    return { Struct, size: k.sizeof(Struct) };
}

module.exports = { createStructReader };

const koffi = require('koffi');
try {
    console.log('--- Padding Generation Test ---');

    function createPaddedStruct(name, fields) {
        const members = {};
        let currentOffset = 0;
        let padCount = 0;

        // Sort fields by offset if present
        const sortedFields = [...fields].sort((a, b) => (a.offset || 0) - (b.offset || 0));

        sortedFields.forEach(f => {
            const targetOffset = f.offset || currentOffset;
            if (targetOffset > currentOffset) {
                const gap = targetOffset - currentOffset;
                members[`_pad${padCount++}`] = `uint8_t[${gap}]`;
                currentOffset += gap;
            }
            members[f.name] = f.type;
            const size = koffi.sizeof(f.type);
            currentOffset += size;
        });

        return koffi.struct(name, members);
    }

    const s = createPaddedStruct('Padded', [
        { name: 'v1', type: 'int', offset: 0 },
        { name: 'v2', type: 'int', offset: 20 }
    ]);

    console.log('Padded size:', koffi.sizeof(s));
    console.log('v2 offset:', koffi.offsetof(s, 'v2'));
    if (koffi.offsetof(s, 'v2') === 20) {
        console.log('✅ Padding logic works!');
    }

} catch (e) {
    console.error('Test Failed:', e);
}

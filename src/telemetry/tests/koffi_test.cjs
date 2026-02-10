const koffi = require('koffi');
try {
    console.log('--- Koffi Exploration ---');

    // Test 1: Simple struct definition
    const S1 = koffi.struct('S1', {
        a: 'int',
        b: 'float'
    });
    console.log('S1 definition:', S1);
    console.log('koffi.sizeof(S1):', koffi.sizeof(S1));

    // Test 2: Anonymous struct
    const S2 = koffi.struct({
        x: 'double',
        y: 'double'
    });
    console.log('S2 definition:', S2);
    console.log('koffi.sizeof(S2):', koffi.sizeof(S2));

    // Test 3: Array field
    const S3 = koffi.struct({
        arr: koffi.array('float', 3)
    });
    console.log('S3 definition:', S3);
    console.log('koffi.sizeof(S3):', koffi.sizeof(S3));

    // Test 4: Packing
    const S4 = koffi.pack(1, () => koffi.struct({
        c: 'char',
        i: 'int'
    }));
    console.log('S4 (packed 1) size:', koffi.sizeof(S4));

    const S5 = koffi.struct({
        c: 'char',
        i: 'int'
    });
    console.log('S5 (default pack) size:', koffi.sizeof(S5));

} catch (e) {
    console.error('Koffi Test Failed:', e);
}

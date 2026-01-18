const koffi = require('koffi');
try {
    console.log('--- Alignment and Offset Test ---');

    // Test 9: [alignment, type] in object
    try {
        console.log('Var I: struct(name, { field: [align, type] })');
        const SI = koffi.struct('SI', {
            a: [1, 'char'],
            b: [4, 'int']
        });
        console.log('SI size:', koffi.sizeof(SI));
        console.log('offsetof(SI, b):', koffi.offsetof(SI, 'b'));
    } catch (e) {
        console.log('Var I failed:', e.message);
    }

    // Test 10: Padding fields
    try {
        console.log('Var J: Manual padding');
        const SJ = koffi.struct('SJ', {
            a: 'char',
            _pad: 'char[3]',
            b: 'int'
        });
        console.log('SJ size:', koffi.sizeof(SJ));
        console.log('offsetof(SJ, b):', koffi.offsetof(SJ, 'b'));
    } catch (e) {
        console.log('Var J failed:', e.message);
    }

} catch (e) {
    console.error('Koffi Pack Test Failed:', e);
}

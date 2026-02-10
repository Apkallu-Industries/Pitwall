const koffi = require('koffi');
console.log('Koffi Keys:', Object.keys(koffi).sort());
if (koffi.struct) {
    console.log('koffi.struct exists');
}
if (koffi.pack) {
    console.log('koffi.pack exists');
} else {
    console.log('koffi.pack does NOT exist');
}

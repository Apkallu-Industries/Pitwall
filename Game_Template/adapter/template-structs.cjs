// Game_Template/adapter/template-structs.cjs
let koffi = null;
let TemplateStruct = null;

function loadKoffi() {
    if (koffi) return { koffi, TemplateStruct };
    try {
        koffi = require('koffi');

        TemplateStruct = koffi.struct('TemplateStruct', {
            // Header
            version: 'int32',
            sessionTime: 'float',

            // Physics
            speed: 'float',
            rpm: 'float',
            gear: 'int32',

            // Inputs
            throttle: 'float',
            brake: 'float',
            clutch: 'float',
            steering: 'float',

            // Identity
            driverName: koffi.array('char', 64),
        }, { pack: 4 });

        return { koffi, TemplateStruct };
    } catch (e) {
        console.warn('[TemplateStructs] Koffi failed to load:', e.message);
        return { koffi: null, TemplateStruct: null };
    }
}

module.exports = {
    loadKoffi,
    // layout: TemplateStruct // Note: Use loadKoffi().TemplateStruct
};

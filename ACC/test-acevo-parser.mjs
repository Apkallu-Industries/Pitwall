// test-acevo-parser.mjs – Golden file test for ACEVOSetupParser
import { parseACEVOSetup } from './lib/acevo-setup-parser.js';
import fs from 'fs';
import assert from 'assert';

// Path to a known .carsetup file (use the same sample used for decoding)
const carsetupPath = 'AC_Evo/Porsche 911 GT3 Cup (992)/Nurburgring/DDRE.carsetup';
const binary = fs.readFileSync(carsetupPath);

const result = parseACEVOSetup(binary);

// Basic sanity checks
assert(result && result.setup, 'Result should contain setup object');
assert(result.provenance && result.provenance.game === 'ACEVO', 'Provenance game should be ACEVO');

// Example expected fields (adjust based on known values)
const pressures = result.setup.tires?.pressures;
assert(pressures && typeof pressures.fl === 'string', 'Front-left pressure should be present');

console.log('✅ ACEVOSetupParser golden test passed');

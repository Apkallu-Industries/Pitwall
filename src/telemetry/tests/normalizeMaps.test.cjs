// src/telemetry/tests/normalizeMaps.test.cjs
const { FLAG_TYPES, SIM_FLAG_MAPS, SIM_PIT_MAPS, PIT_STATES } = require('../normalizers/flagMap.cjs');
const { TYRE_INDEX, getInternalIndex } = require('../normalizers/tyreIndexMap.cjs');

console.log('--- Testing normalizeMaps ---');

// Flag mapping
console.log(`AMS2 Flag 1 (Green): ${SIM_FLAG_MAPS.ams2[1]} (Expected: ${FLAG_TYPES.GREEN})`);
if (SIM_FLAG_MAPS.ams2[1] !== FLAG_TYPES.GREEN) throw new Error('AMS2 flag map failed');

console.log(`ACC Flag 1 (Blue): ${SIM_FLAG_MAPS.acc[1]} (Expected: ${FLAG_TYPES.BLUE})`);
if (SIM_FLAG_MAPS.acc[1] !== FLAG_TYPES.BLUE) throw new Error('ACC flag map failed');

// Pit mapping
console.log(`AMS2 Pit Mode 2 (In Pit): ${SIM_PIT_MAPS.ams2[2]} (Expected: ${PIT_STATES.IN_PIT})`);
if (SIM_PIT_MAPS.ams2[2] !== PIT_STATES.IN_PIT) throw new Error('Pit map failed');

// Tyre mapping
const mappedIdx = getInternalIndex('r3e', 3); // RR in R3E
console.log(`R3E Index 3 to Internal: ${mappedIdx} (Expected: ${TYRE_INDEX.RR})`);
if (mappedIdx !== TYRE_INDEX.RR) throw new Error('Tyre index map failed');

console.log('--- normalizeMaps Tests Passed ---');

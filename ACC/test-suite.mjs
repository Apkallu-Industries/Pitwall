/**
 * Test script for ACC/ACEVO Setup Generator
 * Verifies mapping of Cathedral-JSON to Kunos-native JSON
 */

import { ACCSetupMapper } from './lib/acc-setup-mapper.js';
import fs from 'fs';

const sampleSetup = {
  provenance: {
    car: 'porsche_992_gt3_r',
    game: 'ACC'
  },
  electronics: {
    tc1: '4 level',
    tc2: '2 level',
    abs: '3 level',
    ecuMap: '7 level'
  },
  suspension: {
    springs: { front: '150 N/mm', rear: '110 N/mm' },
    arbs: { front: '+5 clicks', rear: '+3 clicks' },
    rideHeight: { front: '55 mm', rear: '70 mm' }
  },
  aero: {
    rearWing: '+9 clicks',
    brakeDucts: { front: '3 clicks', rear: '3 clicks' }
  },
  tires: {
    pressures: { fl: '26.5 PSI', fr: '26.8 PSI', rl: '26.2 PSI', rr: '26.4 PSI' }
  }
};

console.log('🧪 Testing Kunos (ACC/ACEVO) Setup Mapper...\n');

try {
  const native = ACCSetupMapper.mapToNative(sampleSetup);
  
  console.log('✅ Mapping Successful');
  console.log('------------------------------------');
  console.log('Electronics:');
  console.log('  - TC1:', native.basicSetup.electronics.tC1, '(expected 4)');
  console.log('  - TC2:', native.basicSetup.electronics.tC2, '(expected 2)');
  console.log('  - ABS:', native.basicSetup.electronics.abs, '(expected 3)');
  console.log('  - ECU:', native.basicSetup.electronics.eCUMap, '(expected 7)');
  
  console.log('\nAero/Brakes:');
  console.log('  - Rear Wing:', native.advancedSetup.aeroBalance.rearWing, '(expected 9)');
  console.log('  - Brake Duct F:', native.advancedSetup.aeroBalance.brakeDuct[0], '(expected 3)');
  console.log('  - Brake Duct R:', native.advancedSetup.aeroBalance.brakeDuct[1], '(expected 3)');

  console.log('\nTyres (4-Corner):');
  console.log('  - Pressures:', native.basicSetup.tyres.tyrePressure);

  // Save for inspection
  fs.writeFileSync('test-output.json', JSON.stringify(native, null, 2));
  console.log('\n📝 Native output saved to test-output.json');

} catch (e) {
  console.error('❌ Mapping Failed:', e);
}

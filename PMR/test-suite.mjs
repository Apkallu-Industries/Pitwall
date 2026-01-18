/**
 * Test script for PMR Setup Generator
 * Run this to verify VSET generation works correctly
 */

import { generateVsetXml, generateVsetFilename, validateVsetXml } from './lib/vset-generator.js';
import { PMRSetupMapper } from './lib/pmr-setup-mapper.js';

import fs from 'fs';
import path from 'path';

// Sample AI-generated setup (matching the format from your example)
const sampleSetup = {
  variant: 'balanced',
  name: 'Spa-Balanced Race Setup',
  description: 'All-round setup optimized for consistent race pace with moderate grip and stability.',
  suspension: {
    springs: { front: '135 kgf/mm', rear: '155 kgf/mm' },
    arbs: { front: '-2 clicks', rear: '+1 click' },
    rideHeight: { front: '48 mm', rear: '40 mm' },
    camber: { front: '-1.2°', rear: '-1.3°' },
    toe: { front: '0.10° out', rear: '-0.04° in' }
  },
  dampers: {
    bump: { front: '+1 click', rear: '+1 click' },
    rebound: { front: '+1 click', rear: '+2 clicks' }
  },
  aero: {
    frontWing: '-2 clicks',
    rearWing: '+2 clicks',
    splitter: '-1 mm'
  },
  differential: {
    preload: '6 Nm',
    power: '55%',
    coast: '45%'
  },
  tires: {
    pressures: { fl: '22.2 PSI', fr: '22.2 PSI', rl: '25.3 PSI', rr: '25.3 PSI' },
    compound: 'medium'
  },
  brakes: {
    balance: '61%'
  }
};

const metadata = {
  carName: 'Maserati_MC12_GT1',
  trackName: 'Spa-Francorchamps',
  variant: 'balanced'
};

console.log('🧪 Testing PMR Setup Generator...\n');

// Test 1: Parameter Mapping
console.log('Test 1: Parameter Mapping');
const mappedParams = PMRSetupMapper.mapToParameters(sampleSetup);
console.log('✓ Mapped parameters:', Object.keys(mappedParams).length, 'parameters');
console.log('  - FL tire pressure:', mappedParams['FL-tire-pressure'], 'Pa (should be ~153064)');
console.log('  - Front camber:', mappedParams['FL-camber'], '° (should be -1.2)');
console.log('  - Front spring:', mappedParams['FL-spring-rate'], 'N/m (should be 135000)');
console.log('  - Brake bias:', mappedParams['brake-bias'], '(should be 0.61)');
console.log('');

// Test 2: XML Generation
console.log('Test 2: XML Generation');
const xml = generateVsetXml(sampleSetup, metadata);
console.log('✓ Generated XML:', xml.length, 'characters');
console.log('  - Contains VehicleSetupSettings:', xml.includes('VehicleSetupSettings'));
console.log('  - Contains parameters section:', xml.includes('<parameters>'));
console.log('');

// Test 3: XML Validation
console.log('Test 3: XML Validation');
const validation = validateVsetXml(xml);
console.log('✓ Validation result:', validation.valid ? 'VALID' : 'INVALID');
if (!validation.valid) {
  console.log('  - Error:', validation.error);
}
console.log('');

// Test 4: Filename Generation
console.log('Test 4: Filename Generation');
const filename = generateVsetFilename(metadata);
console.log('✓ Generated filename:', filename);
console.log('  - Expected format: ID_CarName-TrackName-Variant.vset');
console.log('');

// Test 5: Save to file
console.log('Test 5: Save to File');
const outputPath = path.join(process.cwd(), 'PMR', 'setups', filename);
try {
  fs.writeFileSync(outputPath, xml, 'utf8');
  console.log('✓ Saved to:', outputPath);
  console.log('  - File size:', fs.statSync(outputPath).size, 'bytes');
} catch (error) {
  console.log('✗ Failed to save:', error.message);
}
console.log('');

// Test 6: Compare with existing setup
console.log('Test 6: Compare with Existing Setup');
const existingSetupPath = path.join(process.cwd(), 'ID_Maserati_MC12_GT1-Spa-All-Rounder.vset');
try {
  const existingXml = fs.readFileSync(existingSetupPath, 'utf8');
  console.log('✓ Loaded existing setup for comparison');
  console.log('  - Existing size:', existingXml.length, 'characters');
  console.log('  - Generated size:', xml.length, 'characters');
  console.log('  - Size difference:', Math.abs(existingXml.length - xml.length), 'characters');
} catch (error) {
  console.log('  - No existing setup found for comparison');
}
console.log('');

console.log('✅ All tests completed!');
console.log('\nNext steps:');
console.log('1. Load the generated .vset file in PMR');
console.log('2. Verify all values match the AI recommendations');
console.log('3. Test drive to confirm setup is drivable');

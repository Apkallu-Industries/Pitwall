// tests/rig-identity-test.cjs
const { classifyTier } = require('../backend/services/HardwareTier.cjs');
const DeviceSnapshotStore = require('../backend/services/DeviceSnapshotStore.cjs');

const mockInfo = {
  gpu: { model: 'NVIDIA GeForce RTX 5080', vramGb: 16 },
  cpu: { model: 'Intel Core i9-14900K', threads: 32, speed: 5.8 },
  ram: { totalGb: 64 },
  controllers: {
    allDevices: [
      { id: '346E:0001', type: 'wheelbase', name: 'MOZA R21', source: 'VENDOR_SDK', tier: 5 },
      { id: '346E:0004', type: 'pedals', name: 'MOZA SR-P Pedals', source: 'VENDOR_SDK', tier: 3 }
    ]
  },
  storageInventory: [
    { name: 'Samsung 990 Pro 2TB', sizeGb: 2000, type: 'SSD', isSystemDrive: true }
  ]
};

async function runTest() {
  console.log('--- Testing Hardware Tiering ---');
  const tier = classifyTier(mockInfo);
  console.log('Rank:', tier.rank);
  console.log('PC Tier:', tier.pcTier);
  console.log('Gear Tier:', tier.gearTier);
  console.log('Confidence:', tier.confidence);

  console.log('\n--- Testing RigId Stability ---');
  const sig1 = DeviceSnapshotStore._generateSignature(mockInfo);
  const id1 = DeviceSnapshotStore._hashSignature(sig1);
  console.log('RigId 1:', id1);

  // Re-order controllers
  const mockInfoReordered = JSON.parse(JSON.stringify(mockInfo));
  mockInfoReordered.controllers.allDevices.reverse();
  
  const sig2 = DeviceSnapshotStore._generateSignature(mockInfoReordered);
  const id2 = DeviceSnapshotStore._hashSignature(sig2);
  console.log('RigId 2 (Reordered):', id2);

  if (id1 === id2) {
    console.log('✅ Identity Stable (Hash matches despite reordering)');
  } else {
    console.error('❌ Identity Unstable!');
  }

  process.exit(0);
}

runTest();

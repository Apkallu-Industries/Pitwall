// test-setup-diff.mjs – Unit test for Semantic Diff Engine
import { SetupDiffService } from './src/lib/setup-diff-service.js';
import assert from 'assert';

const baseline = {
  suspension: {
    springRate: { front: "120 N/mm", rear: "140 N/mm" },
    camber: { fl: "-3.50 deg", fr: "-3.50 deg" }
  },
  tires: {
    pressures: { fl: "24.5 PSI", fr: "24.5 PSI" }
  },
  aero: {
    rearWing: "+4 clicks"
  }
};

const current = {
  suspension: {
    springRate: { front: "135 N/mm", rear: "140 N/mm" },
    camber: { fl: "-3.80 deg", fr: "-3.80 deg" }
  },
  tires: {
    pressures: { fl: "25.2 PSI", fr: "25.2 PSI" }
  },
  aero: {
    rearWing: "+2 clicks"
  }
};

const report = SetupDiffService.compare(baseline, current);

// 1. Check Total Changes
assert.strictEqual(report.totalChanges, 6, 'Should detect 6 mechanical changes');

// 2. Check Subsystem Grouping
assert.strictEqual(report.grouped.length, 3, 'Should have 3 grouped subsystems (Suspension, Tires, Aero)');

// 3. Check Semantic Impacts
const suspensionGroup = report.grouped.find(g => g.subsystem === 'Suspension');
const springChange = suspensionGroup.items.find(i => i.path === 'suspension.springRate.front');
assert(springChange.impacts.length > 0, 'Front spring increase should have semantic impacts');
assert(springChange.impacts.includes('Sharper turn-in response'), 'Impact should mention sharper turn-in');

const aeroGroup = report.grouped.find(g => g.subsystem === 'Aero');
const wingChange = aeroGroup.items.find(i => i.path === 'aero.rearWing');
assert.strictEqual(wingChange.direction, 'decrease', 'Wing change should be a decrease');
assert(wingChange.impacts.includes('Higher top-end speed'), 'Impact should mention top speed');

console.log('✅ SetupDiffService Semantic Test Passed!');

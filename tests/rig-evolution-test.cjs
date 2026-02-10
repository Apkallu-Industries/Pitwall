// tests/rig-evolution-test.cjs
const RigAchievementEvaluator = require('../backend/services/RigAchievementEvaluator.cjs');
const { RigRank } = require('../backend/shared/models/RigSnapshot.cjs');

const g29Snapshot = {
  rigRank: RigRank.BRONZE,
  pcTier: 3,
  wheelbase: { model: 'Logitech G29', torqueNm: 2 },
  pedals: { model: 'Logitech G29 Pedals', technology: 'potentiometer' }
};

const upgradeSnapshot = {
  rigRank: RigRank.PLATINUM,
  pcTier: 5,
  wheelbase: { model: 'MOZA R21', torqueNm: 21 },
  pedals: { model: 'MOZA CRP', technology: 'loadcell' }
};

function runTest() {
  console.log('--- Testing Rig Evolution & Achievements ---');

  // Test 1: Upgrade Reason
  const reason = RigAchievementEvaluator.getChangeReason(upgradeSnapshot, g29Snapshot);
  console.log('Change Reason:', reason);
  if (reason === 'Wheelbase Upgrade') {
    console.log('✅ Reason Detected (Wheelbase prioritized)');
  }

  // Test 2: Achievement Triggers
  const achievements = RigAchievementEvaluator.evaluate(upgradeSnapshot, g29Snapshot);
  console.log('Achievements:', achievements.map(a => a.id));

  const expected = ['PEDAL_AWAKENING', 'TORQUE_UNLEASHED', 'SILICON_POWER'];
  const allFound = expected.every(id => achievements.find(a => a.id === id));

  if (allFound) {
    console.log('✅ All Achievements Triggered Correctly');
  } else {
    console.error('❌ Achievement Missed!');
  }

  process.exit(0);
}

runTest();

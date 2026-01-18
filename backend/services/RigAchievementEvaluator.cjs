// backend/services/RigAchievementEvaluator.cjs
const { RigRank } = require('../../shared/models/RigSnapshot.cjs');

/**
 * RigAchievementEvaluator
 * Evaluates hardware milestones based on Rig Snapshots.
 * Triggers achievements for significant gear and PC upgrades.
 */
class RigAchievementEvaluator {
  /**
   * Evaluate a new snapshot against the previous one or absolute thresholds.
   * @param {Object} current - The newly captured RigSnapshot
   * @param {Object} previous - The latest historical RigSnapshot for the user
   */
  evaluate(current, previous) {
    const achievements = [];

    // 1. Pedal Awakening (First Loadcell)
    const isCurrentLC = current.pedals?.technology === 'loadcell';
    const wasPrevLC = previous?.pedals?.technology === 'loadcell';
    if (isCurrentLC && !wasPrevLC) {
      achievements.push({
        id: 'PEDAL_AWAKENING',
        title: 'Pedal Awakening',
        description: 'First Loadcell pedals detected. Welcome to consistency.',
        icon: 'footprints'
      });
    }

    // 2. Torque Unleashed (First High Torque Base)
    const currentTorque = current.wheelbase?.torqueNm || 0;
    const prevTorque = previous?.wheelbase?.torqueNm || 0;
    if (currentTorque >= 10 && prevTorque < 10) {
      achievements.push({
        id: 'TORQUE_UNLEASHED',
        title: 'Torque Unleashed',
        description: `Wheelbase torque exceeded 10Nm (${currentTorque}Nm). Hold on tight.`,
        icon: 'zap'
      });
    }

    // 3. Sovereign Ascent (Ultimate Rank)
    if (current.rigRank === RigRank.SOVEREIGN && previous?.rigRank !== RigRank.SOVEREIGN) {
      achievements.push({
        id: 'SOVEREIGN_ASCENT',
        title: 'Sovereign Ascent',
        description: 'Achieved the ultimate rank in the Cathedral.',
        icon: 'crown'
      });
    }

    // 4. Silicon Power (Tier 5 PC)
    if (current.pcTier === 5 && (previous?.pcTier || 0) < 5) {
      achievements.push({
        id: 'SILICON_POWER',
        title: 'Silicon Power',
        description: 'Tier 5 computing nodes online. Maximum fidelity enabled.',
        icon: 'cpu'
      });
    }

    return achievements;
  }

  /**
   * Determine the primary reason for a hardware change.
   */
  getChangeReason(current, previous) {
    if (!previous) return 'Initial Ascension';

    if (current.wheelbase?.model !== previous.wheelbase?.model) return 'Wheelbase Upgrade';
    if (current.pedals?.model !== previous.pedals?.model) return 'Pedal Upgrade';
    if (current.pc?.gpu?.model !== previous.pc?.gpu?.model) return 'GPU Upgrade';
    if (current.pc?.cpu?.model !== previous.pc?.cpu?.model) return 'CPU Upgrade';
    if (current.rigRank !== previous.rigRank) return 'Rank Advancement';

    return 'Configuration Change';
  }
}

module.exports = new RigAchievementEvaluator();

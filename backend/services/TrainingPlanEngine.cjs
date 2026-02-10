// TrainingPlanEngine.cjs
// Generates a set of training drills based on the latest progression data.
// This service is deliberately lightweight – it pulls the driver’s weakest skill axis,
// current archetype, and recent skill deltas to produce 3‑5 actionable drills.

const mongoose = require('mongoose');
const AcademyModule = require('../../shared/models/AcademyModule.cjs');
const ProgressionEngine = require('../../shared/services/ProgressionEngine.cjs');

/**
 * Helper to pick the weakest axis from a skill profile.
 * @param {Object} skillProfile - normalized scores {braking, steering, throttle, consistency, adaptability}
 * @returns {string} axis key
 */
function getWeakestAxis(skillProfile) {
  const axes = ['braking', 'steering', 'throttle', 'consistency', 'adaptability'];
  let weakest = axes[0];
  let minScore = skillProfile[weakest] ?? Infinity;
  axes.forEach(ax => {
    const score = skillProfile[ax];
    if (score !== undefined && score < minScore) {
      minScore = score;
      weakest = ax;
    }
  });
  return weakest;
}

/**
 * Generates a training plan for a driver.
 * @param {string} driverId - unique driver identifier
 * @returns {Promise<Array>} array of drill objects
 */
async function generatePlan(driverId) {
  // Retrieve the latest progression snapshot for the driver.
  const progression = await ProgressionEngine.getLatestProgression(driverId);
  if (!progression) {
    throw new Error('No progression data available for driver ' + driverId);
  }

  const { skillProfile, archetype } = progression;
  const weakestAxis = getWeakestAxis(skillProfile);

  // Pull relevant modules from the DB.
  const axisModules = await AcademyModule.find({ axis: weakestAxis }).lean();
  const archetypeModules = await AcademyModule.find({ archetype }).lean();
  const universalModules = await AcademyModule.find({ universal: true }).lean();

  // Combine and limit to 5 drills, preferring axis then archetype then universal.
  const combined = [...axisModules, ...archetypeModules, ...universalModules];
  const drills = combined.slice(0, 5).map(mod => ({
    moduleId: mod.moduleId,
    title: mod.title,
    description: mod.description,
    xpReward: mod.baseXp,
    difficulty: mod.difficulty || 'medium'
  }));

  return drills;
}

module.exports = { generatePlan };

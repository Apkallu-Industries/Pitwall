// backend/router/AcademyRouter.cjs
// Exposes Teaching Engine endpoints for the frontend via IPC (electron preload).
// All functions are async and return plain objects that will be sent over the
// process.parentPort bridge defined in backend/router.cjs.

const TrainingPlanEngine = require('../services/TrainingPlanEngine.cjs');
const XPService = require('../services/XPService.cjs');
const ProgressionEngine = require('../../shared/services/ProgressionEngine.cjs');
const AcademyModule = require('../../shared/models/AcademyModule.cjs');
const NarrativeEngine = require('../../shared/services/NarrativeEngine.cjs');
const AcademyXP = require('../../shared/models/AcademyXP.cjs');
const DrillHistory = require('../../shared/models/DrillHistory.cjs');

/**
 * Get a set of recommended drills for a driver.
 * @param {string} driverId
 * @returns {Promise<Array>} array of drill objects
 */
async function getRecommendation(driverId) {
  try {
    const drills = await TrainingPlanEngine.generatePlan(driverId);
    return { ok: true, drills };
  } catch (e) {
    console.error('[AcademyRouter] getRecommendation error:', e);
    return { ok: false, error: e.message };
  }
}

/**
 * Complete a drill and award XP.
 * @param {string} driverId
 * @param {string} moduleId
 * @returns {Promise<Object>} result with new XP/level
 */
async function completeDrill(driverId, moduleId) {
  try {
    // Find the module to get its base XP
    const mod = await AcademyModule.findOne({ moduleId }).lean();
    if (!mod) throw new Error('Module not found');
    const reward = mod.baseXp || 100;
    const result = await XPService.awardXP(driverId, moduleId, reward);
    return { ok: true, ...result };
  } catch (e) {
    console.error('[AcademyRouter] completeDrill error:', e);
    return { ok: false, error: e.message };
  }
}

/**
 * Return the full module library (all defined modules).
 */
async function getModuleLibrary() {
  const modules = await AcademyModule.find({}).lean();
  return { ok: true, modules };
}

/**
 * Return mastery state (XP and level) for a driver.
 */
async function getMasteryState(driverId) {
  const records = await AcademyXP.find({ driverId }).lean();
  return { ok: true, records };
}

/**
 * Return drill completion history for a driver.
 */
async function getDrillHistory(driverId) {
  const history = await DrillHistory.find({ driverId }).sort({ timestamp: -1 }).lean();
  return { ok: true, history };
}

// New endpoint: fetch the latest narrative for a driver
async function getNarrative(driverId) {
  try {
    const result = await NarrativeEngine.getLatestNarrative(driverId);
    return result;
  } catch (e) {
    console.error('[AcademyRouter] getNarrative error:', e);
    return { ok: false, error: e.message };
  }
}

module.exports = {
  getRecommendation,
  getNarrative,
  completeDrill,
  getModuleLibrary,
  getMasteryState,
  getDrillHistory
};

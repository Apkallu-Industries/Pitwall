// XPService.cjs
// Handles awarding XP and calculating mastery levels for training drills.

const mongoose = require('mongoose');
const AcademyXP = require('../../shared/models/AcademyXP.cjs');
const DrillHistory = require('../../shared/models/DrillHistory.cjs');

// XP thresholds for levels 0‑5
const LEVEL_THRESHOLDS = [0, 200, 500, 900, 1400];

/**
 * Calculate mastery level based on total XP.
 * @param {number} xp total accumulated XP
 * @returns {number} level (0‑5)
 */
function calculateLevel(xp) {
  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i]) return i;
  }
  return 0;
}

/**
 * Award XP for a completed drill.
 * @param {string} driverId unique driver identifier
 * @param {string} moduleId module that was completed
 * @param {number} amount XP to award (defaults to module.baseXp if omitted)
 */
async function awardXP(driverId, moduleId, amount) {
  // Upsert XP record
  const doc = await AcademyXP.findOneAndUpdate(
    { driverId, moduleId },
    { $inc: { xp: amount } },
    { new: true, upsert: true }
  );

  const level = calculateLevel(doc.xp);

  // Log drill history
  await DrillHistory.create({
    driverId,
    moduleId,
    xpAwarded: amount,
    levelAfter: level,
    timestamp: new Date()
  });

  // Emit an event so the frontend can react (via emitter bridge)
  const emitter = require('../../shared/services/backendEmitter.cjs');
  emitter.emit('driver:xpUpdate', { driverId, moduleId, xp: doc.xp, level });

  return { xp: doc.xp, level };
}

module.exports = { awardXP, calculateLevel };

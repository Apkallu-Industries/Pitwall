// src/workers/achievementEvaluator.js
import fs from 'fs';
import path from 'path';
import { DriverStats } from '../models/driverStats.js';
import { Achievement } from '../models/achievement.js';
import { connectMongo } from '../utils/mongo.js';

/**
 * Load rule definitions from JSON DSL.
 */
function loadRules() {
  const rulesPath = path.resolve('src', 'achievements', 'rules.json');
  const raw = fs.readFileSync(rulesPath, 'utf-8');
  return JSON.parse(raw).rules;
}

/**
 * Helper to unlock an achievement if not already unlocked.
 */
async function unlockAchievement(userId, rule, context = {}) {
  const exists = await Achievement.findOne({
    userId,
    achievementId: rule.id,
  }).exec();
  if (exists) return; // already unlocked
  await Achievement.create({
    userId,
    achievementId: rule.id,
    unlockedAt: new Date(),
    progress: 0,
    context,
  });
  console.info(`[achievement] unlocked ${rule.id} for user ${userId}`);
}

/**
 * Evaluate all rules for a given user based on their driverStats.
 */
export async function evaluateAchievements(userId) {
  await connectMongo();
  const rules = loadRules();
  const stats = await DriverStats.find({ userId }).exec();

  for (const rule of rules) {
    switch (rule.type) {
      case 'trackMastery': {
        // Find track stats entries and compute average mastery
        const trackStats = stats.filter(s => s.type === 'track');
        for (const ts of trackStats) {
          const values = Array.from(ts.cornerMasteryMap?.values() || []);
          if (values.length === 0) continue;
          const avg = values.reduce((a, b) => a + b, 0) / values.length;
          if (avg >= rule.threshold) {
            await unlockAchievement(userId, rule, { sim: ts.sim, track: ts.track, avg });
          }
        }
        break;
      }
      case 'cornerMastery': {
        // Any corner with score >= threshold unlocks this rule
        const trackStats = stats.filter(s => s.type === 'track');
        for (const ts of trackStats) {
          for (const [cornerId, score] of ts.cornerMasteryMap.entries()) {
            if (score >= rule.threshold) {
              await unlockAchievement(userId, rule, { sim: ts.sim, track: ts.track, cornerId, score });
            }
          }
        }
        break;
      }
      case 'simMaster': {
        // Count sessions for the simulator
        const simStats = stats.filter(s => s.type === 'sim');
        for (const ss of simStats) {
          if (ss.sessions >= rule.sessions) {
            await unlockAchievement(userId, rule, { sim: ss.sim, sessions: ss.sessions });
          }
        }
        break;
      }
      case 'carMaster': {
        const carStats = stats.filter(s => s.type === 'car');
        for (const cs of carStats) {
          if (cs.bestLap && cs.bestLap <= rule.bestLapThreshold) {
            await unlockAchievement(userId, rule, { sim: cs.sim, car: cs.car, bestLap: cs.bestLap });
          }
        }
        break;
      }
      default:
        console.warn('[achievement] unknown rule type', rule.type);
    }
  }
}

// If run directly (node src/workers/achievementEvaluator.js <userId>)
import { fileURLToPath } from 'url';
if (process.argv[1] && import.meta.url && process.argv[1] === fileURLToPath(import.meta.url)) {
  const userId = process.argv[2];
  if (!userId) {
    console.error('Provide userId as argument');
    process.exit(1);
  }
  evaluateAchievements(userId)
    .then(() => {
      console.info('Evaluation complete');
      process.exit(0);
    })
    .catch(err => {
      console.error('Evaluation error', err);
      process.exit(1);
    });
}

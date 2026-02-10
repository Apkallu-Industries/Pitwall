const fs = require('fs');
const path = require('path');
const DriverStats = require('../models/driverStats.cjs');
const Achievement = require('../models/achievement.cjs');
const { connectMongo } = require('../utils/mongo.cjs');

/**
 * Load rule definitions from JSON DSL.
 */
function loadRules() {
  // In production, we assume rules.json is copied to backend/shared/achievements/rules.json
  const rulesPath = path.resolve(__dirname, '..', 'achievements', 'rules.json');
  
  // Fallback for dev if needed
  if (!fs.existsSync(rulesPath)) {
    const devPath = path.resolve(process.cwd(), 'src', 'achievements', 'rules.json');
    if (fs.existsSync(devPath)) return JSON.parse(fs.readFileSync(devPath, 'utf-8')).rules;
  }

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
async function evaluateAchievements(userId) {
  await connectMongo();
  const rules = loadRules();
  const stats = await DriverStats.find({ userId }).exec();

  for (const rule of rules) {
    switch (rule.type) {
      case 'trackMastery': {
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

module.exports = {
  evaluateAchievements
};

if (require.main === module) {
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

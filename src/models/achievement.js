// src/models/achievement.js
import mongoose from 'mongoose';

const achievementSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  achievementId: { type: String, required: true }, // ties to registry entry
  unlockedAt: { type: Date, default: Date.now },
  progress: { type: Number, default: 0 }, // for ladder/partial achievements
  context: { type: mongoose.Schema.Types.Mixed } // e.g., { sim: 'pmr', car: 'Ferrari', track: 'Nurburgring' }
});

export const Achievement = mongoose.model('Achievement', achievementSchema);
export default Achievement;

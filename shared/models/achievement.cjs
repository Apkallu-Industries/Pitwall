const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  achievementId: { type: String, required: true },
  unlockedAt: { type: Date, default: Date.now },
  progress: { type: Number, default: 0 },
  context: { type: mongoose.Schema.Types.Mixed }
});

const Achievement = mongoose.model('Achievement', achievementSchema);
module.exports = Achievement;

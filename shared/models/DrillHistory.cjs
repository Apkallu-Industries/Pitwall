// models/DrillHistory.cjs
// Records each completed drill for audit and analytics.

const mongoose = require('mongoose');

const DrillHistorySchema = new mongoose.Schema({
  driverId: { type: String, required: true, index: true },
  moduleId: { type: String, required: true },
  xpAwarded: { type: Number, required: true },
  levelAfter: { type: Number, required: true },
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('DrillHistory', DrillHistorySchema);

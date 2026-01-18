// models/AcademyXP.cjs
// Mongoose schema tracking XP per driver and module.

const mongoose = require('mongoose');

const AcademyXPSchema = new mongoose.Schema({
  driverId: { type: String, required: true, index: true },
  moduleId: { type: String, required: true },
  xp: { type: Number, default: 0 },
  // level is derived but stored for quick lookup
  level: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now }
});

// Keep the latest XP per driver/module
AcademyXPSchema.index({ driverId: 1, moduleId: 1 }, { unique: true });

module.exports = mongoose.model('AcademyXP', AcademyXPSchema);

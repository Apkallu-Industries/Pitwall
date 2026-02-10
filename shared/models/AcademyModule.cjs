// models/AcademyModule.cjs
// Mongoose schema for static training modules used by the Teaching Engine.

const mongoose = require('mongoose');

const AcademyModuleSchema = new mongoose.Schema({
  moduleId: { type: String, required: true, unique: true },
  axis: { type: String, enum: ['braking', 'steering', 'throttle', 'consistency', 'adaptability'], default: null },
  archetype: { type: String, default: null },
  universal: { type: Boolean, default: false }, // true for generic fundamentals
  title: { type: String, required: true },
  description: { type: String, required: true },
  baseXp: { type: Number, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
  icon: { type: String, default: 'star' }
});

module.exports = mongoose.model('AcademyModule', AcademyModuleSchema);

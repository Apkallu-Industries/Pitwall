// Narrative.cjs – stores one narrative per driver per session
const mongoose = require('mongoose');

const NarrativeSchema = new mongoose.Schema({
  driverId: { type: String, required: true, index: true },
  sessionId: { type: String, required: false }, // optional linking to a session record
  timestamp: { type: Date, default: Date.now },
  text: { type: String, required: true },
  tags: [{ type: String }]
});

NarrativeSchema.index({ driverId: 1, sessionId: 1 }, { unique: true });

module.exports = mongoose.model('Narrative', NarrativeSchema);

const mongoose = require('mongoose');

const driverStatsSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  sim: { type: String, required: true },
  car: { type: String, default: null },
  track: { type: String, default: null },
  type: { type: String, enum: ['sim', 'car', 'track'], required: true },
  cornerMasteryMap: { type: Map, of: Number, default: {} },
  trackMastered: { type: Boolean, default: false },
  bestLap: { type: Number, default: null },
  sessions: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now }
});

const DriverStats = mongoose.model('DriverStats', driverStatsSchema);
module.exports = DriverStats;

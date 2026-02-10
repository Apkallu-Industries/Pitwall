// src/models/driverStats.js
import mongoose from 'mongoose';

const driverStatsSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  sim: { type: String, required: true },
  car: { type: String, default: null },
  track: { type: String, default: null },
  type: { type: String, enum: ['sim', 'car', 'track'], required: true },
  cornerMasteryMap: { type: Map, of: Number, default: {} }, // cornerId -> mastery score (0-100)
  trackMastered: { type: Boolean, default: false },
  bestLap: { type: Number, default: null }, // milliseconds
  sessions: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now }
});

export const DriverStats = mongoose.model('DriverStats', driverStatsSchema);

export default DriverStats;

const mongoose = require('mongoose');

const driverProfileSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true }, // SteamID or iRacing CustomerID
  displayName: { type: String },
  
  // Handling DNA (Pivot vs Rotation traits)
  style: {
    archetype: { type: String, default: 'Neutral' },
    confidence: { type: Number, default: 0 },
    traits: [String],
    metrics: {
      avgBrakeRelease: { type: Number, default: 0 },
      avgYawSteerRatio: { type: Number, default: 0 },
      avgThrottleAggression: { type: Number, default: 0 },
      lapsAnalyzed: { type: Number, default: 0 }
    }
  },

  // Evolution tracking
  stats: {
    totalLaps: { type: Number, default: 0 },
    bestOverallScore: { type: Number, default: 0 },
    avgOverallScore: { type: Number, default: 0 },
    incidentRate: { type: Number, default: 0 }
  },

  updatedAt: { type: Date, default: Date.now }
});

const DriverProfile = mongoose.model('DriverProfile', driverProfileSchema);
module.exports = DriverProfile;

const mongoose = require('mongoose');

const driverSkillSnapshotSchema = new mongoose.Schema({
    driverId: { type: String, required: true, index: true },
    rigId: { type: String, required: true, index: true },
    timestamp: { type: Date, default: Date.now },

    // Core skill axes (0–100)
    brakingControl: { type: Number, default: 0 },
    steeringDiscipline: { type: Number, default: 0 },
    throttleDiscipline: { type: Number, default: 0 },
    consistency: { type: Number, default: 0 },
    adaptability: { type: Number, default: 0 },

    // Meta
    archetype: { type: String },
    secondaryArchetype: { type: String },
    confidence: { type: Number, default: 0 },

    // Context
    sessionLaps: { type: Number, default: 0 },
    gearTier: { type: Number },
    torqueNm: { type: Number },

    // Emotional Intelligence (Path B)
    avgStress: { type: Number, default: 0 },
    avgFocus: { type: Number, default: 0 },
    peakFlow: { type: Number, default: 0 }
});

module.exports = mongoose.model('DriverSkillSnapshot', driverSkillSnapshotSchema);

const { Schema } = require('mongoose');

const DriverProgressSchema = new Schema({
    steamId: { type: String, required: true, index: true, unique: true },
    experience: { type: Number, default: 0 },
    milestones: [{
        name: String,
        achievedAt: { type: Date, default: Date.now }
    }],
    skillScores: {
        braking: { type: Number, default: 0 },
        cornering: { type: Number, default: 0 },
        throttleControl: { type: Number, default: 0 },
        consistency: { type: Number, default: 0 },
    },
    updatedAt: { type: Date, default: Date.now },
});

module.exports = (mongoService) => {
    if (!mongoService || !mongoService.db) return null;
    return mongoService.db.model('driver_progress', DriverProgressSchema);
};

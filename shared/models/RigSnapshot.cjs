// backend/shared/models/RigSnapshot.cjs
const mongoose = require('mongoose');

/**
 * Authoritative constants for Hardware Tiers and Sources
 */
const RigRank = {
  BRONZE: 'BRONZE',
  SILVER: 'SILVER',
  GOLD: 'GOLD',
  PLATINUM: 'PLATINUM',
  SOVEREIGN: 'SOVEREIGN'
};

const SnapshotSource = {
  OS_REGISTRY: 'OS_REGISTRY',
  SIMHUB: 'SIMHUB',
  VENDOR_SDK: 'VENDOR_SDK'
};

const RigSnapshotSchema = new mongoose.Schema({
  rigId: { 
    type: String, 
    required: true, 
    index: true,
    comment: 'Deterministic SHA-256 hash of canonical hardware identity'
  },
  userId: { 
    type: String, 
    required: true, 
    index: true 
  },
  timestamp: { 
    type: Date, 
    default: Date.now,
    index: -1 
  },
  
  // Hardware Components - Using Mixed to allow flexible structure without validation errors
  wheelbase: { type: mongoose.Schema.Types.Mixed },
  pedals: { type: mongoose.Schema.Types.Mixed },
  shifter: { type: mongoose.Schema.Types.Mixed },
  handbrake: { type: mongoose.Schema.Types.Mixed },

  // PC Specifications
  pc: { type: mongoose.Schema.Types.Mixed },

  // Ranking & Fusion
  rigRank: { 
    type: String, 
    enum: Object.values(RigRank), 
    required: true 
  },
  pcTier: { type: Number, min: 1, max: 5 },
  gearTier: { type: Number, min: 1, max: 5 },
  rigRankConfidence: { type: Number, min: 0, max: 1.0 },
  
  // Achievements & Evolution
  changeReason: { type: String },
  achievements: [{
    id: String,
    title: String,
    description: String,
    icon: String
  }],
  
  // Metadata
  rigSignature: { type: String, select: false }, // Sensitive internal signature
  version: { type: Number, default: 2 }
}, {
  timestamps: true
});

// Compound index for fast lookup of a user's latest rig identify
RigSnapshotSchema.index({ userId: 1, timestamp: -1 });

module.exports = {
  RigSnapshot: mongoose.model('RigSnapshot', RigSnapshotSchema),
  RigRank,
  SnapshotSource
};

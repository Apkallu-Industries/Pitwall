// shared/services/HardwareTier.cjs
// Moved from backend/services/HardwareTier.cjs

const { getSystemInfo } = require('../../backend/services/SystemInfo.cjs'); // keep system info import as is

/**
 * Authoritative Rig Ranks
 */
const TIERS = {
  BRONZE: 'BRONZE',
  SILVER: 'SILVER',
  GOLD: 'GOLD',
  PLATINUM: 'PLATINUM',
  SOVEREIGN: 'SOVEREIGN',
};

/**
 * Hardware Thresholds (Configurable Constants)
 */
const THRESHOLDS = {
  PC: {
    SOVEREIGN: { vram: 12, threads: 20 },
    PLATINUM: { vram: 10, threads: 12 },
    GOLD: { vram: 8, threads: 8 },
    SILVER: { vram: 4, ram: 8 },
  },
  GEAR: {
    SOVEREIGN: 5, // Sovereign gear (Simucube 2, Moza R21)
    PLATINUM: 4, // Pro gear
    GOLD: 3, // High-performance gear (Moza R9)
    SILVER: 2, // Mid-range gear
  },
};

const TIER_CONFIG = {
  [TIERS.BRONZE]: {
    emoji: '🥉',
    description: 'Entry-level rig - forgiving physics expectations',
    maxContextLength: 4096,
    recommendedQuantization: 'Q4_K_S',
  },
  [TIERS.SILVER]: {
    emoji: '🥈',
    description: 'Mid-range rig - standard precision',
    maxContextLength: 8192,
    recommendedQuantization: 'Q4_K_M',
  },
  [TIERS.GOLD]: {
    emoji: '🥇',
    description: 'High-performance rig - increased fidelity',
    maxContextLength: 16384,
    recommendedQuantization: 'Q5_K_M',
  },
  [TIERS.PLATINUM]: {
    emoji: '💎',
    description: 'Professional rig - high torque & loadcell precision',
    maxContextLength: 32768,
    recommendedQuantization: 'Q6_K',
  },
  [TIERS.SOVEREIGN]: {
    emoji: '🔱',
    description: 'Sovereign class - ultimate simulation fidelity',
    maxContextLength: 32768,
    recommendedQuantization: 'Q8_0',
  },
};

/**
 * Calculate independent PC and Gear tiers (Strictly 1-5).
 */
function calculateTiers(info) {
  const vram = info.gpu?.vramGb || 0;
  const ram = info.ram?.totalGb || 0;
  const threads = info.cpu?.threads || 0;
  const gear = info.controllers?.allDevices || [];

  // Find the highest tier pedal or wheelbase
  const coreGear = gear.filter(d => ['wheelbase', 'pedals'].includes(d.type));
  const maxGearTier = coreGear.reduce((max, d) => Math.max(max, d.tier || 1), 1);

  // 1. Calculate PC Tier (1-5)
  let pcTier = 1;
  if (vram >= THRESHOLDS.PC.SOVEREIGN.vram && threads >= THRESHOLDS.PC.SOVEREIGN.threads) pcTier = 5;
  else if (vram >= THRESHOLDS.PC.PLATINUM.vram && threads >= THRESHOLDS.PC.PLATINUM.threads) pcTier = 4;
  else if (vram >= THRESHOLDS.PC.GOLD.vram && threads >= THRESHOLDS.PC.GOLD.threads) pcTier = 3;
  else if (vram >= THRESHOLDS.PC.SILVER.vram && ram >= THRESHOLDS.PC.SILVER.ram) pcTier = 2;

  // 2. Calculate Gear Tier (1-5)
  const gearTier = Math.max(1, Math.min(5, maxGearTier));

  return { pcTier, gearTier };
}

/**
 * Fuse PC and Gear tiers into final Rig Rank.
 */
function classifyTier(info) {
  const { pcTier, gearTier } = calculateTiers(info);

  // RigRankConfidence logic (User Feedback Refinement)
  const gear = info.controllers?.allDevices || [];
  const coreDevices = gear.filter(d => ['wheelbase', 'pedals'].includes(d.type));

  let confidence = 0.4; // Base: Generic HID

  if (coreDevices.length > 0) {
    const sdkVerifiedCount = coreDevices.filter(d => d.source === 'VENDOR_SDK').length;
    const registryMatchedCount = coreDevices.filter(d => d.registryMatched).length;

    if (sdkVerifiedCount === coreDevices.length && coreDevices.length > 0) {
      confidence = 1.0;
    } else if (sdkVerifiedCount > 0 || registryMatchedCount === coreDevices.length) {
      confidence = 0.8;
    } else if (registryMatchedCount > 0) {
      confidence = 0.6;
    }
  }

  let rank = TIERS.BRONZE;
  if (pcTier === 5 && gearTier === 5) rank = TIERS.SOVEREIGN;
  else if (pcTier >= 4 || gearTier >= 4) rank = TIERS.PLATINUM;
  else if (pcTier >= 3 || gearTier >= 3) rank = TIERS.GOLD;
  else if (pcTier >= 2 || gearTier >= 2) rank = TIERS.SILVER;

  return { rank, confidence, pcTier, gearTier };
}

/**
 * Get complete hardware profile with rank classification
 */
async function getHardwareProfile() {
  const info = await getSystemInfo();
  const { rank, confidence, pcTier, gearTier } = classifyTier(info);
  const config = TIER_CONFIG[rank] || TIER_CONFIG[TIERS.BRONZE];

  return {
    tier: rank,
    rank,
    confidence,
    pcTier,
    gearTier,
    tierConfig: config,
    info,
    summary: `${config.emoji} ${rank} (PC:T${pcTier} | Gear:T${gearTier})`,
  };
}

module.exports = {
  TIERS,
  THRESHOLDS,
  TIER_CONFIG,
  classifyTier,
  getHardwareProfile,
};

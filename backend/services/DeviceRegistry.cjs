// backend/services/DeviceRegistry.cjs
// DDRE Authoritative Device Registry
// Layer 1: VID/PID Mapping for Wheels, Pedals, Shifters

const DEVICE_REGISTRY = {
  // --- MOZA RACING (VID: 346E) ---
  "346E:0000": { vendor: "Moza", model: "Wheelbase (Config/Boot Mode)", type: "wheelbase", tier: 2 },
  "346E:0001": { vendor: "Moza", model: "R9 Wheelbase", type: "wheelbase", torqueNm: 9, tier: 3 },
  "346E:0002": { vendor: "Moza", model: "R5 Wheelbase", type: "wheelbase", torqueNm: 5.5, tier: 2 },
  "346E:0004": { vendor: "Moza", model: "R16 Wheelbase", type: "wheelbase", torqueNm: 16, tier: 4 },
  "346E:0005": { vendor: "Moza", model: "R21 Wheelbase", type: "wheelbase", torqueNm: 21, tier: 4 },
  "346E:0006": { vendor: "Moza", model: "CRP Pedals", type: "pedals", technology: "loadcell", tier: 4 },
  "346E:0007": { vendor: "Moza", model: "SR-P Pedals", type: "pedals", technology: "loadcell", tier: 3 },
  "346E:0008": { vendor: "Moza", model: "HBP Handbrake", type: "handbrake", tier: 3 },
  "346E:000B": { vendor: "Moza", model: "R12 Wheelbase", type: "wheelbase", torqueNm: 12, tier: 3 },
  "346E:0010": { vendor: "Moza", model: "R21 V2 Wheelbase", type: "wheelbase", torqueNm: 21, tier: 4 },

  // --- LOGITECH (VID: 046D) ---
  "046D:C24F": { vendor: "Logitech", model: "G29 Driving Force", type: "wheelbase", torqueNm: 2.2, tier: 1 },
  "046D:C262": { vendor: "Logitech", model: "G920 Driving Force", type: "wheelbase", torqueNm: 2.2, tier: 1 },
  "046D:C266": { vendor: "Logitech", model: "G923 Racing Wheel", type: "wheelbase", torqueNm: 2.3, tier: 1 },
  "046D:C26E": { vendor: "Logitech", model: "PRO Racing Wheel", type: "wheelbase", torqueNm: 11, tier: 3 },

  // --- FANATEC (VID: 0EB7) ---
  "0EB7:0001": { vendor: "Fanatec", model: "ClubSport Wheel Base V2.5", type: "wheelbase", torqueNm: 8, tier: 3 },
  "0EB7:0004": { vendor: "Fanatec", model: "Podium Wheel Base DD1", type: "wheelbase", torqueNm: 20, tier: 4 },
  "0EB7:0005": { vendor: "Fanatec", model: "Podium Wheel Base DD2", type: "wheelbase", torqueNm: 25, tier: 4 },
  "0EB7:0006": { vendor: "Fanatec", model: "CSL DD / GT DD Pro", type: "wheelbase", torqueNm: 5, tier: 2 },
  "0EB7:0020": { vendor: "Fanatec", model: "CSL Elite Pedals", type: "pedals", technology: "potentiometer", tier: 2 },

  // --- THRUSTMASTER (VID: 044F) ---
  "044F:B66E": { vendor: "Thrustmaster", model: "T300RS", type: "wheelbase", torqueNm: 3.9, tier: 1 },
  "044F:B66D": { vendor: "Thrustmaster", model: "TX Racing Wheel", type: "wheelbase", torqueNm: 3.9, tier: 1 },
  "044F:B696": { vendor: "Thrustmaster", model: "T-GT II", type: "wheelbase", torqueNm: 6, tier: 2 },
  "044F:B689": { vendor: "Thrustmaster", model: "TS-XW Racer", type: "wheelbase", torqueNm: 6.4, tier: 3 },
  "044F:B664": { vendor: "Thrustmaster", model: "T818 Direct Drive", type: "wheelbase", torqueNm: 10, tier: 3 },

  // --- SIMUCUBE (VID: 16D0) ---
  "16D0:0D5A": { vendor: "Simucube", model: "Simucube 2 Sport", type: "wheelbase", torqueNm: 17, tier: 4 },
  "16D0:0D5B": { vendor: "Simucube", model: "Simucube 2 Pro", type: "wheelbase", torqueNm: 25, tier: 4 },
  "16D0:0D5C": { vendor: "Simucube", model: "Simucube 2 Ultimate", type: "wheelbase", torqueNm: 32, tier: 5 },

  // --- PERIPHERALS & SCREENS ---
  "C872:1004": { vendor: "M-PRO", model: "M-PRO Screen", type: "display", tier: 3 },
  "0B05:19AF": { vendor: "ASUS", model: "AURA LED Controller", type: "accessory", tier: 2 },
};

/**
 * Match a raw USB/HID device to a registry entry
 * @param {string} vid - Hex Vendor ID
 * @param {string} pid - Hex Product ID
 * @returns {Object|null} Matching device data
 */
function matchDevice(vid, pid) {
  if (!vid || !pid) return null;
  
  // Normalize to UP-CASE:HEX format
  const key = `${vid.replace('0x', '').toUpperCase().padStart(4, '0')}:${pid.replace('0x', '').toUpperCase().padStart(4, '0')}`;
  
  // Exact match
  if (DEVICE_REGISTRY[key]) return DEVICE_REGISTRY[key];
  
  // Check lowercase version just in case
  if (DEVICE_REGISTRY[key.toLowerCase()]) return DEVICE_REGISTRY[key.toLowerCase()];

  return null;
}

/**
 * Get the classification rank for a device tier
 * @param {number} tier - 1 to 5
 * @returns {string} Human readable rank
 */
function getDeviceRank(tier) {
  const ranks = {
    1: "Entry",
    2: "Mid",
    3: "High",
    4: "Pro",
    5: "Sovereign"
  };
  return ranks[tier] || "Unknown";
}

module.exports = {
  DEVICE_REGISTRY,
  matchDevice,
  getDeviceRank
};

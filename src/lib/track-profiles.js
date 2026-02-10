/**
 * Track Profiles Utility
 * Metadata describing track characteristics for the Physics Model
 */

export const TRACK_PROFILES = {
  MONZA: {
    name: "Autodromo Nazionale Monza",
    avgSpeed: 240,
    technicality: 0.3,
    bumpiness: 0.2,
    ambientTemp: 28,
    type: "High Speed / Low Drag"
  },
  SPA: {
    name: "Circuit de Spa-Francorchamps",
    avgSpeed: 210,
    technicality: 0.5,
    bumpiness: 0.4,
    ambientTemp: 22,
    type: "High Speed / Compression"
  },
  HUNGARORING: {
    name: "Hungaroring",
    avgSpeed: 160,
    technicality: 0.9,
    bumpiness: 0.3,
    ambientTemp: 32,
    type: "Technical / High Downforce"
  },
  SEBRING: {
    name: "Sebring International Raceway",
    avgSpeed: 180,
    technicality: 0.6,
    bumpiness: 0.9,
    ambientTemp: 30,
    type: "Bumpy / Endurance"
  },
  NONE: {
    name: "Default Track",
    avgSpeed: 180,
    technicality: 0.5,
    bumpiness: 0.5,
    ambientTemp: 25,
    type: "Balanced"
  }
};

export function getTrackProfile(trackName) {
  if (!trackName) return TRACK_PROFILES.NONE;
  
  const upper = trackName.toUpperCase();
  if (upper.includes("MONZA")) return TRACK_PROFILES.MONZA;
  if (upper.includes("SPA")) return TRACK_PROFILES.SPA;
  if (upper.includes("HUNGARORING")) return TRACK_PROFILES.HUNGARORING;
  if (upper.includes("SEBRING")) return TRACK_PROFILES.SEBRING;
  
  return TRACK_PROFILES.NONE;
}

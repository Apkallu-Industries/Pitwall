/**
 * PMR Challenge Registry
 * Maps car/track combinations to baseline and target lap times.
 * These are used to provide precise "Speed" scoring in the Driver DNA profile.
 */

// Specific Challenges (Factory Driver & Endurance)
export const PMR_CHALLENGES = {
  // --- FACTORY DRIVER ---
  "lister_storm_gt|northampton_original_pits": {
    name: "Classic GT Masterclass",
    challengeTarget: 122.0, eliteTarget: 115.7
  },
  "lamborghini_sc63_lmdh|nurburgring_nordschleife_nordschleife": {
    name: "Cover Art Challenge",
    challengeTarget: 375.0, eliteTarget: 342.0
  },
  "cadillac_v_series_r|sebring_grand_prix": {
    name: "V-Series.R @ Sebring",
    challengeTarget: 108.0, eliteTarget: 102.2
  },
  "aston_martin_amr_vantage_gt3|canadian_tire_motorsport_park_grand_prix": {
    name: "AMR Vantage @ CTMP",
    challengeTarget: 78.0, eliteTarget: 73.8
  },
  "bmw_m4_gt4_evo|nurburgring_nordschleife_nordschleife": {
    name: "M4 GT4 @ Nordschleife",
    challengeTarget: 435.0, eliteTarget: 415.2
  },
  "saleen_s7r|derby_national": {
    name: "Saleen S7R @ Derby",
    challengeTarget: 88.0, eliteTarget: 62.2
  },
  "chevrolet_corvette_c5_r|daytona_road_course": {
    name: "Corvette C5.R @ Daytona",
    challengeTarget: 105.0, eliteTarget: 100.0
  },
  "maserati_mc12_gt1|circuit_de_spa_francorchamps_grand_prix": {
    name: "MC12 GT1 @ Spa",
    challengeTarget: 136.0, eliteTarget: 132.6
  },
  "bmw_m3_gtr_e46|nurburgring_nordschleife_nordschleife": {
    name: "M3 GTR @ Nordschleife",
    challengeTarget: 425.0, eliteTarget: 406.7
  },
  "porsche_911_gt3_cup_992|zolder_grand_prix": {
    name: "911 GT3 Cup @ Zolder",
    challengeTarget: 95.0, eliteTarget: 88.3
  },
  "mazda_mx_5_spec|lime_rock_park_road_course": {
    name: "MX-5 Cup @ Lime Rock",
    challengeTarget: 58.0, eliteTarget: 52.5
  },
  "audi_r8_lmp900|canadian_tire_motorsport_park_grand_prix": {
    name: "R8 (LMP900) @ CTMP",
    challengeTarget: 68.0, eliteTarget: 67.5
  },
  "porsche_962c|nurburgring_nordschleife_nordschleife": {
    name: "962C @ Nordschleife",
    challengeTarget: 390.0, eliteTarget: 363.9
  },
  "porsche_917k|nurburgring_nordschleife_nordschleife": {
    name: "917K @ Nordschleife",
    challengeTarget: 420.0, eliteTarget: 363.9
  },
  "lola_t70_mk3b_gt|canadian_tire_motorsport_park_grand_prix": {
    name: "T70 MK3B @ CTMP",
    challengeTarget: 80.0, eliteTarget: 79.4
  },
  "porsche_911_gt1_98|nurburgring_grand_prix": {
    name: "911 GT1-98 @ Nurburgring GP",
    challengeTarget: 110.0, eliteTarget: 106.5
  },
  "audi_90_imsa_gto|lime_rock_park_road_course": {
    name: "Audi 90 IMSA @ Lime Rock",
    challengeTarget: 53.0, eliteTarget: 49.2
  },

  // --- ENDURANCE HALL ---
  "lmdh_spa_300": {
    name: "[LMDh] Spa Francorchamps 300",
    track: "circuit_de_spa_francorchamps_grand_prix",
    laps: 43, challengeTarget: 125.5, eliteTarget: 123.4
  },
  "gt3_bathurst_250": {
    name: "[GT3] Bathurst 250",
    track: "mount_panorama_circuit_grand_prix",
    laps: 40, challengeTarget: 135.0, eliteTarget: 131.9
  },
  "gt3_nords_250": {
    name: "[GT3] Nordschleife 250",
    track: "nurburgring_nordschleife_24hrs_nordschleife_24hrs",
    laps: 10, challengeTarget: 505.0, eliteTarget: 493.8
  }
};

/**
 * Car Class Benchmarks
 * Extrapolated from Factory Driver challenges.
 * Provides fallback targets when a specific car/track challenge isn't found.
 */
export const CAR_CLASS_BENCHMARKS = {
  "lmdh": {
    "circuit_de_spa_francorchamps_grand_prix": { challengeTarget: 125.5, eliteTarget: 123.0 },
    "nurburgring_nordschleife_nordschleife": { challengeTarget: 375.0, eliteTarget: 342.0 },
    "sebring_grand_prix": { challengeTarget: 108.0, eliteTarget: 102.0 }
  },
  "gt3": {
    "canadian_tire_motorsport_park_grand_prix": { challengeTarget: 78.0, eliteTarget: 73.8 },
    "zolder_grand_prix": { challengeTarget: 95.0, eliteTarget: 88.0 },
    "mount_panorama_circuit_grand_prix": { challengeTarget: 135.0, eliteTarget: 131.0 },
    "nurburgring_nordschleife_24hrs_nordschleife_24hrs": { challengeTarget: 505.0, eliteTarget: 493.0 },
    "circuit_de_spa_francorchamps_grand_prix": { challengeTarget: 138.0, eliteTarget: 135.0 }
  },
  "gt1": {
    "northampton_original_pits": { challengeTarget: 122.0, eliteTarget: 115.0 },
    "derby_national": { challengeTarget: 88.0, eliteTarget: 62.0 },
    "daytona_road_course": { challengeTarget: 105.0, eliteTarget: 100.0 },
    "circuit_de_spa_francorchamps_grand_prix": { challengeTarget: 136.0, eliteTarget: 132.0 },
    "nurburgring_nordschleife_nordschleife": { challengeTarget: 425.0, eliteTarget: 406.0 },
    "nurburgring_grand_prix": { challengeTarget: 110.0, eliteTarget: 106.0 }
  },
  "gt4": {
    "nurburgring_nordschleife_nordschleife": { challengeTarget: 435.0, eliteTarget: 415.0 }
  },
  "groupc": {
    "nurburgring_nordschleife_nordschleife": { challengeTarget: 390.0, eliteTarget: 363.0 },
    "canadian_tire_motorsport_park_grand_prix": { challengeTarget: 80.0, eliteTarget: 79.0 }
  },
  "lmp900": {
    "canadian_tire_motorsport_park_grand_prix": { challengeTarget: 68.0, eliteTarget: 67.0 }
  },
  "mx5": {
    "lime_rock_park_road_course": { challengeTarget: 58.0, eliteTarget: 52.0 }
  },
  "gto": {
    "lime_rock_park_road_course": { challengeTarget: 53.0, eliteTarget: 49.0 }
  }
};

/**
 * Maps a car name to its most likely technical class
 */
export function getCarClass(carName) {
  if (!carName) return null;
  const name = carName.toLowerCase();
  
  if (name.includes("lmdh") || name.includes("9x8") || name.includes("963") || name.includes("v-series.r") || name.includes("sc63") || name.includes("alpine a424")) return "lmdh";
  if (name.includes("gt3") || name.includes("720s") || name.includes("296 gt3") || name.includes("amg gt3") || name.includes("r8 gt3") || name.includes("vantage gt3") || name.includes("corvette c8.r") || name.includes("m4 gt3") || name.includes("z06 gt3")) return "gt3";
  if (name.includes("gt1") || name.includes("s7r") || name.includes("mc12") || name.includes("storm") || name.includes("dbr9") || name.includes("c6.r") || name.includes("c5.r") || name.includes("911 gt1") || name.includes("f40 lm") || name.includes("gtr -1")) return "gt1";
  if (name.includes("gt4") || name.includes("m4 gt4") || name.includes("cayman gt4") || name.includes("artura gt4")) return "gt4";
  if (name.includes("gto") || name.includes("imsa")) return "gto";
  if (name.includes("962c") || name.includes("917k") || name.includes("group c") || name.includes("lola t70") || name.includes("sauber c9") || name.includes("787b")) return "groupc";
  if (name.includes("lmp900") || name.includes("r8 (lmp900)") || name.includes("v12 lmr") || name.includes("speed 8")) return "lmp900";
  if (name.includes("mx-5") || name.includes("mx 5")) return "mx5";
  if (name.includes("m3 gtr")) return "gt1"; // M3 GTR E46 is grouped with GT1 targets in challenges
  
  return null;
}

/**
 * Normalizes car and track names for consistent matching
 */
export function normalizeKey(name) {
  if (!name) return "";
  return name.toLowerCase()
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_{2,}/g, "_")
    .trim();
}

/**
 * Finds a challenge or class benchmark for a given session
 */
export function findChallenge(carName, trackName) {
  const normCar = normalizeKey(carName);
  const normTrack = normalizeKey(trackName);
  
  // 1. Try exact Car|Track challenge
  const exactKey = `${normCar}|${normTrack}`;
  if (PMR_CHALLENGES[exactKey]) return PMR_CHALLENGES[exactKey];
  
  // 2. Try partial track match for specific car
  for (const key in PMR_CHALLENGES) {
    const [c, t] = key.split('|');
    if (c === normCar && normTrack.includes(t.split('_')[0])) {
      return PMR_CHALLENGES[key];
    }
  }

  // 3. Fallback: Car Class Benchmark for Track
  const carClass = getCarClass(carName);
  if (carClass && CAR_CLASS_BENCHMARKS[carClass]) {
    const trackBenchmarks = CAR_CLASS_BENCHMARKS[carClass];
    // Try exact track first
    if (trackBenchmarks[normTrack]) return trackBenchmarks[normTrack];
    
    // Try fuzzy track match within class
    for (const tKey in trackBenchmarks) {
      if (normTrack.includes(tKey.split('_')[0]) || tKey.split('_')[0].includes(normTrack.split('_')[0])) {
        return trackBenchmarks[tKey];
      }
    }
  }
  
  return null;
}

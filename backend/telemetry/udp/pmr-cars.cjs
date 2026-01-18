// backend/telemetry/udp/pmr-cars.js
// Ported from Archive/config/pmrCars.ts to CommonJS

/**
 * Complete PMR car registry
 * Includes base game + all DLC packs
 */
const pmrCars = [
  // ============================================================================
  // 992 Cup (2024)
  // ============================================================================
  {
    id: "porsche_911_gt3_cup_992_2024",
    name: "Porsche 911 GT3 Cup (992) 2024",
    class: "992 Cup",
    year: 2024,
    defaults: {
      springs: { front: 85, rear: 82 },
      aero: { frontWing: 3.5, rearWing: 5.0 },
      brakeBias: 58,
      diffPreload: 45,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },

  // ============================================================================
  // 964 Cup (1990)
  // ============================================================================
  {
    id: "porsche_carrera_cup_964_1990",
    name: "Porsche Carrera Cup (964) 1990",
    class: "964 Cup",
    year: 1990,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 2.5, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 40,
      tirePressFront: 26.0,
      tirePressRear: 25.5
    }
  },

  // ============================================================================
  // Group C (1989-1991)
  // ============================================================================
  {
    id: "jaguar_xjr9_1990",
    name: "Jaguar XJR-9 1990",
    class: "Group C",
    year: 1990,
    defaults: {
      springs: { front: 95, rear: 92 },
      aero: { frontWing: 7.0, rearWing: 9.0 },
      brakeBias: 60,
      diffPreload: 55,
      tirePressFront: 29.0,
      tirePressRear: 28.5
    }
  },
  {
    id: "mazda_787b_1991",
    name: "Mazda 787B 1991",
    class: "Group C",
    year: 1991,
    defaults: {
      springs: { front: 95, rear: 92 },
      aero: { frontWing: 7.0, rearWing: 9.0 },
      brakeBias: 60,
      diffPreload: 55,
      tirePressFront: 29.0,
      tirePressRear: 28.5
    }
  },
  {
    id: "mercedes_benz_sauber_c9_1989",
    name: "Mercedes-Benz Sauber C9 1989",
    class: "Group C",
    year: 1989,
    defaults: {
      springs: { front: 95, rear: 92 },
      aero: { frontWing: 7.0, rearWing: 9.0 },
      brakeBias: 60,
      diffPreload: 55,
      tirePressFront: 29.0,
      tirePressRear: 28.5
    }
  },
  {
    id: "nissan_r89c_1989",
    name: "Nissan R89C 1989",
    class: "Group C",
    year: 1989,
    defaults: {
      springs: { front: 95, rear: 92 },
      aero: { frontWing: 7.0, rearWing: 9.0 },
      brakeBias: 60,
      diffPreload: 55,
      tirePressFront: 29.0,
      tirePressRear: 28.5
    }
  },
  {
    id: "porsche_962c",
    name: "Porsche 962C",
    class: "Group C",
    year: 1989,
    defaults: {
      springs: { front: 95, rear: 92 },
      aero: { frontWing: 7.0, rearWing: 9.0 },
      brakeBias: 60,
      diffPreload: 55,
      tirePressFront: 29.0,
      tirePressRear: 28.5
    }
  },

  // ============================================================================
  // GT (2000s GT1 era)
  // ============================================================================
  {
    id: "aston_martin_dbr9",
    name: "Aston Martin DBR9",
    class: "GT",
    year: 2005,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "chevrolet_corvette_c5r",
    name: "Chevrolet Corvette C5-R",
    class: "GT",
    year: 2002,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "chevrolet_corvette_c6r_2005",
    name: "Chevrolet Corvette C6.R 2005",
    class: "GT",
    year: 2005,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "chrysler_viper_gtsr_2003",
    name: "Chrysler Viper GTS-R 2003",
    class: "GT",
    year: 2003,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "lamborghini_murcielago_rgt",
    name: "Lamborghini Murciélago R-GT",
    class: "GT",
    year: 2004,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "lister_storm",
    name: "Lister Storm",
    class: "GT",
    year: 2002,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "maserati_mc12_gtr",
    name: "Maserati MC12 GT-R",
    class: "GT",
    year: 2004,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "saleen_s7r",
    name: "Saleen S7-R",
    class: "GT",
    year: 2003,
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.0, rearWing: 6.0 },
      brakeBias: 57,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },

  // ============================================================================
  // GT1 (1997-1999 era)
  // ============================================================================
  {
    id: "lotus_elise_gt1",
    name: "Lotus Elise GT1",
    class: "GT1",
    year: 1997,
    defaults: {
      springs: { front: 85, rear: 82 },
      aero: { frontWing: 5.0, rearWing: 7.0 },
      brakeBias: 58,
      diffPreload: 52,
      tirePressFront: 28.0,
      tirePressRear: 27.5
    }
  },
  {
    id: "mercedes_benz_clk_gtr",
    name: "Mercedes-Benz CLK GTR",
    class: "GT1",
    year: 1998,
    defaults: {
      springs: { front: 85, rear: 82 },
      aero: { frontWing: 5.0, rearWing: 7.0 },
      brakeBias: 58,
      diffPreload: 52,
      tirePressFront: 28.0,
      tirePressRear: 27.5
    }
  },
  {
    id: "nissan_r390_gt1",
    name: "Nissan R390 GT1",
    class: "GT1",
    year: 1998,
    defaults: {
      springs: { front: 85, rear: 82 },
      aero: { frontWing: 5.0, rearWing: 7.0 },
      brakeBias: 58,
      diffPreload: 52,
      tirePressFront: 28.0,
      tirePressRear: 27.5
    }
  },
  {
    id: "porsche_911_gt1_98",
    name: "Porsche 911 GT1-98",
    class: "GT1",
    year: 1998,
    defaults: {
      springs: { front: 85, rear: 82 },
      aero: { frontWing: 5.0, rearWing: 7.0 },
      brakeBias: 58,
      diffPreload: 52,
      tirePressFront: 28.0,
      tirePressRear: 27.5
    }
  },
  {
    id: "panoz_esperante_gtr1",
    name: "Panoz Esperante GTR-1",
    class: "GT1",
    year: 1998,
    defaults: {
      springs: { front: 85, rear: 82 },
      aero: { frontWing: 5.0, rearWing: 7.0 },
      brakeBias: 58,
      diffPreload: 52,
      tirePressFront: 28.0,
      tirePressRear: 27.5
    }
  },
  {
    id: "toyota_gt_one",
    name: "Toyota GT-One",
    class: "GT1",
    year: 1999,
    defaults: {
      springs: { front: 85, rear: 82 },
      aero: { frontWing: 5.0, rearWing: 7.0 },
      brakeBias: 58,
      diffPreload: 52,
      tirePressFront: 28.0,
      tirePressRear: 27.5
    }
  },

  // ============================================================================
  // GT3 (Modern)
  // ============================================================================
  {
    id: "acura_nsx_gt3_evo_2022",
    name: "Acura NSX GT3 Evo 2022",
    internalName: "Acura NSX GT3",
    aliases: ["Acura NSX GT3", "Honda NSX GT3", "NSX GT3", "Acura", "Honda"],
    class: "GT3",
    year: 2022,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "aston_martin_vantage_gt3_2022",
    name: "Aston Martin Vantage GT3 2022",
    class: "GT3",
    year: 2022,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "aston_martin_vantage_gt3_evo_2024",
    name: "Aston Martin Vantage GT3 Evo 2024",
    class: "GT3",
    year: 2024,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "audi_r8_lms_gt3_evo2_2022",
    name: "Audi R8 LMS GT3 Evo 2 2022",
    class: "GT3",
    year: 2022,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "bmw_m4_gt3_evo_2025",
    name: "BMW M4 GT3 Evo 2025",
    internalName: "BMW M4 GT3",
    aliases: ["BMW M4 GT3", "BMW M4GT3", "M4 GT3", "M4 GT3 EVO", "BMW M4"],
    class: "GT3",
    year: 2025,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "chevrolet_corvette_z06_gt3r_2023",
    name: "Chevrolet Corvette Z06 GT3.R 2023",
    class: "GT3",
    year: 2023,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "ford_mustang_gt3_2023",
    name: "Ford Mustang GT3 2023",
    class: "GT3",
    year: 2023,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "lamborghini_huracan_gt3_evo2_2022",
    name: "Lamborghini Huracán GT3 EVO2 2022",
    class: "GT3",
    year: 2022,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "mercedes_amg_gt3_2020",
    name: "Mercedes-AMG GT3 2020",
    class: "GT3",
    year: 2020,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "porsche_911_gt3_r_992_2023",
    name: "Porsche 911 GT3 R (992.1) 2023",
    class: "GT3",
    year: 2023,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.2, rearWing: 5.0 },
      brakeBias: 57,
      diffPreload: 48,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },

  // ============================================================================
  // GT4
  // ============================================================================
  {
    id: "alpine_a110_gt4_2020",
    name: "Alpine A110 GT4 2020",
    class: "GT4",
    year: 2020,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "aston_martin_vantage_gt4_2022",
    name: "Aston Martin Vantage GT4 2022",
    class: "GT4",
    year: 2022,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "audi_r8_gt4_2020",
    name: "Audi R8 GT4 2020",
    class: "GT4",
    year: 2020,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "bmw_m4_gt4_evo_2025",
    name: "BMW M4 GT4 Evo 2025",
    class: "GT4",
    year: 2025,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "chevrolet_camaro_zl1_gt4r_2017",
    name: "Chevrolet Camaro ZL-1 GT4 R 2017",
    class: "GT4",
    year: 2017,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "ford_mustang_gt4_2024",
    name: "Ford Mustang GT4 2024",
    class: "GT4",
    year: 2024,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "mercedes_amg_gt4_2020",
    name: "Mercedes-AMG GT4 2020",
    class: "GT4",
    year: 2020,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "nissan_z_gt4_2023",
    name: "Nissan Z GT4 2023",
    class: "GT4",
    year: 2023,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "porsche_719_cayman_gt4_clubsport_2020",
    name: "Porsche 719 Cayman GT4 Clubsport 2020",
    class: "GT4",
    year: 2020,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },
  {
    id: "toyota_gr_supra_gt4_evo_2023",
    name: "Toyota GR Supra GT4 Evo 2023",
    class: "GT4",
    year: 2023,
    defaults: {
      springs: { front: 75, rear: 72 },
      aero: { frontWing: 3.0, rearWing: 4.0 },
      brakeBias: 56,
      diffPreload: 42,
      tirePressFront: 26.5,
      tirePressRear: 26.0
    }
  },

  // ============================================================================
  // DLC: GTE Decade Pack
  // ============================================================================
  {
    id: "aston_martin_vantage_gte_2020",
    name: "Aston Martin Vantage GTE 2020",
    class: "GTE",
    year: 2020,
    dlc: "GTE Decade Pack",
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.5, rearWing: 6.0 },
      brakeBias: 58,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "bmw_m8_gte_2020",
    name: "BMW M8 GTE 2020",
    class: "GTE",
    year: 2020,
    dlc: "GTE Decade Pack",
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.5, rearWing: 6.0 },
      brakeBias: 58,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "porsche_911_rsr_gte_2020",
    name: "Porsche 911 RSR GTE 2020",
    class: "GTE",
    year: 2020,
    dlc: "GTE Decade Pack",
    defaults: {
      springs: { front: 80, rear: 78 },
      aero: { frontWing: 4.5, rearWing: 6.0 },
      brakeBias: 58,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  },
  {
    id: "ford_gt40_gte",
    name: "Ford GT40 GTE",
    class: "GTE",
    year: 2024,
    defaults: {
      springs: { front: 82, rear: 80 },
      aero: { frontWing: 4.5, rearWing: 6.0 },
      brakeBias: 58,
      diffPreload: 50,
      tirePressFront: 27.5,
      tirePressRear: 27.0
    }
  }
];

/**
 * Helper: Find car by ID
 */
function findPmrCar(carId) {
  return pmrCars.find(c => c.id === carId);
}

/**
 * Helper: Normalize car name from telemetry to ID
 */
function normalizePmrCarName(telemetryName) {
  return telemetryName
    .toLowerCase()
    .replace(/[^\w\s-]/g, '') // Remove special chars except dash/space
    .replace(/\s+/g, '_')     // Replace spaces with underscore
    .replace(/-+/g, '_')      // Replace dashes with underscore
    .replace(/_+/g, '_');     // Collapse multiple underscores
}

/**
 * Helper: Find car by telemetry name (fuzzy match)
 */
function findPmrCarByTelemetryName(telemetryName) {
  if (!telemetryName) return undefined;
  const normalized = normalizePmrCarName(telemetryName);
  const lowerName = telemetryName.toLowerCase();
  
  // 1. Try internalName exact match (strongest, case-insensitive)
  let match = pmrCars.find(c => c.internalName && c.internalName.toLowerCase() === lowerName);
  if (match) return match;

  // 2. Try aliases check (exact string in alias list, case-insensitive)
  match = pmrCars.find(c => c.aliases && c.aliases.some(a => a.toLowerCase() === lowerName));
  if (match) return match;

  // 3. Try normalized internalName match
  match = pmrCars.find(c => c.internalName && normalizePmrCarName(c.internalName) === normalized);
  if (match) return match;

  // 4. Try normalized aliases match
  match = pmrCars.find(c => {
    if (!c.aliases) return false;
    return c.aliases.some(alias => normalizePmrCarName(alias) === normalized);
  });
  if (match) return match;

  // 5. Try exact ID match
  match = pmrCars.find(c => c.id === normalized);
  if (match) return match;
  
  // 6. Try partial ID match
  match = pmrCars.find(c => {
    return normalized.includes(c.id) || c.id.includes(normalized);
  });
  if (match) return match;
  
  // 7. Try fuzzy match on display name
  match = pmrCars.find(c => {
    const normalizedDisplayName = normalizePmrCarName(c.name);
    return normalizedDisplayName.includes(normalized) || normalized.includes(normalizedDisplayName);
  });
  
  return match;
}

module.exports = {
  pmrCars,
  findPmrCar,
  normalizePmrCarName,
  findPmrCarByTelemetryName
};

// acevo-mapping-dictionary.js – maps Protobuf tag paths to Cathedral JSON keys
// ---------------------------------------------------------------
// The keys are dot‑notation paths within the final Cathedral‑V1 setup object.
// Each entry defines the Protobuf "path" (as seen in decoded_full.json) and an
// optional conversion function to transform the raw numeric value into the
// appropriate Cathedral unit string.

export const acevoFieldMap = {
  // -------------------------------------------------------------------
  // Tires & Alignment (example – actual tag paths may vary per car)
  // ---------------------------------------------------------------
  // Tire pressures (PSI)
  "tires.pressures.fl": { path: "4.1", convert: v => `${v.toFixed(1)} PSI` },
  "tires.pressures.fr": { path: "4[1].1", convert: v => `${v.toFixed(1)} PSI` },
  "tires.pressures.rl": { path: "4[2].1", convert: v => `${v.toFixed(1)} PSI` },
  "tires.pressures.rr": { path: "4[3].1", convert: v => `${v.toFixed(1)} PSI` },

  // Camber (degrees)
  "suspension.camber.fl": { path: "4.2", convert: v => `${v.toFixed(2)}°` },
  "suspension.camber.fr": { path: "4[1].2", convert: v => `${v.toFixed(2)}°` },
  "suspension.camber.rl": { path: "4[2].2", convert: v => `${v.toFixed(2)}°` },
  "suspension.camber.rr": { path: "4[3].2", convert: v => `${v.toFixed(2)}°` },

  // Toe (degrees)
  "suspension.toe.fl": { path: "4.3", convert: v => `${v.toFixed(2)}°` },
  "suspension.toe.fr": { path: "4[1].3", convert: v => `${v.toFixed(2)}°` },
  "suspension.toe.rl": { path: "4[2].3", convert: v => `${v.toFixed(2)}°` },
  "suspension.toe.rr": { path: "4[3].3", convert: v => `${v.toFixed(2)}°` },

  // -------------------------------------------------------------------
  // Chassis & Suspension – Spring rates (N/mm)
  // ---------------------------------------------------------------
  "suspension.springRate.fl": { path: "2.1", convert: v => `${(v/1000).toFixed(3)} N/mm` },
  "suspension.springRate.fr": { path: "2[1].1", convert: v => `${(v/1000).toFixed(3)} N/mm` },
  "suspension.springRate.rl": { path: "2[2].1", convert: v => `${(v/1000).toFixed(3)} N/mm` },
  "suspension.springRate.rr": { path: "2[3].1", convert: v => `${(v/1000).toFixed(3)} N/mm` },

  // Dampers
  "dampers.slowBump.fl": { path: "3.1", convert: v => `${v}` },
  "dampers.fastBump.fl": { path: "3.2", convert: v => `${v}` },
  "dampers.slowRebound.fl": { path: "3.3", convert: v => `${v}` },
  "dampers.fastRebound.fl": { path: "3.4", convert: v => `${v}` },

  "dampers.slowBump.fr": { path: "3[1].1", convert: v => `${v}` },
  "dampers.fastBump.fr": { path: "3[1].2", convert: v => `${v}` },
  "dampers.slowRebound.fr": { path: "3[1].3", convert: v => `${v}` },
  "dampers.fastRebound.fr": { path: "3[1].4", convert: v => `${v}` },

  "dampers.slowBump.rl": { path: "3[2].1", convert: v => `${v}` },
  "dampers.fastBump.rl": { path: "3[2].2", convert: v => `${v}` },
  "dampers.slowRebound.rl": { path: "3[2].3", convert: v => `${v}` },
  "dampers.fastRebound.rl": { path: "3[2].4", convert: v => `${v}` },

  "dampers.slowBump.rr": { path: "3[3].1", convert: v => `${v}` },
  "dampers.fastBump.rr": { path: "3[3].2", convert: v => `${v}` },
  "dampers.slowRebound.rr": { path: "3[3].3", convert: v => `${v}` },
  "dampers.fastRebound.rr": { path: "3[3].4", convert: v => `${v}` },

  // -------------------------------------------------------------------
  // Electronics – Brake bias, Traction control, ABS
  // ---------------------------------------------------------------
  "electronics.brakeBias": { path: "1.3.1", convert: v => `${v.toFixed(1)}%` },
  "electronics.tc1": { path: "6.4", convert: v => `${v}` }, // raw integer index
  "electronics.tc2": { path: "6.5", convert: v => `${v}` },
  "electronics.abs": { path: "6.2", convert: v => `${v}` }, // placeholder

  // -------------------------------------------------------------------
  // Logistics – Fuel load (liters) and steering lock (degrees)
  // ---------------------------------------------------------------
  "logistics.fuel": { path: "1.2", convert: v => `${v.toFixed(1)} L` },
  "controls.steeringLock": { path: "1.1", convert: v => `${v.toFixed(1)}°` },
};

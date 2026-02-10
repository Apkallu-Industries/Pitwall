// Static LapDistPct windows for Monza (modern GP layout, FIA T1–T11)
// Windows are coarse; refine with live traces as needed.
//
// BENCHMARK DATA SOURCE: Track Titan Coaching Lap (Porsche 911 GT3 R 992)
// The Track Titan coaching lap (~1:47-1:48) represents INTERMEDIATE tier.
// Elite benchmarks are calculated by dividing by 0.90 to reverse the tier scaling.
// This ensures intermediate drivers score ~100 when matching Track Titan coaching pace.
//
// RALLY CO-PILOT SYSTEM:
// - `complex`: Group ID for corners that must be called together
// - `approachPct`: Where to trigger the pacenote (before braking)
// - `pacenote`: Rally-style call for this corner
// - `callOrder`: Order in the pacenote sequence (1 = first called)

const corners = [
  // === RETTIFILO CHICANE (T1-T2) - Call together before T1 braking ===
  { 
    id: 'T1', name: 'Variante del Rettifilo (R)', type: 'chicane', 
    startPct: 0.98, endPct: 0.02, wrap: true, 
    notes: 'Heavy braking, right entry over the line', 
    // Track Titan: 58 kph apex, 1st gear → Elite = 58/0.90 = 64 kph
    benchmark: { minSpeed: 64, exitSpeed: 72, gear: 1 },
    complex: 'rettifilo', callOrder: 1,
    approachPct: 0.95, // Call ~150m before braking
    pacenote: 'Right tight, first'
  },
  { 
    id: 'T2', name: 'Variante del Rettifilo (L)', type: 'chicane', 
    startPct: 0.02, endPct: 0.06, wrap: false, 
    notes: 'Left exit of Rettifilo', 
    // Track Titan: 57 kph apex, 1st gear → Elite = 57/0.90 = 63 kph
    benchmark: { minSpeed: 63, exitSpeed: 125, gear: 1 },
    complex: 'rettifilo', callOrder: 2,
    pacenote: 'then left, keep it tight, opens'
  },

  // === CURVA GRANDE (T3) - Single corner, call on approach ===
  { 
    id: 'T3', name: 'Curva Grande', type: 'sweeper', 
    startPct: 0.06, endPct: 0.16, wrap: false, 
    notes: 'Fast right, Biassono', 
    // Track Titan: 217 kph apex, 4th gear → Elite = 217/0.90 = 241 kph
    benchmark: { minSpeed: 241, exitSpeed: 255, gear: 4 },
    complex: null, callOrder: 1,
    approachPct: 0.055,
    pacenote: 'Flat right, fourth, use the kerb'
  },

  // === ROGGIA CHICANE (T4-T5) - Call together ===
  { 
    id: 'T4', name: 'Variante della Roggia (R)', type: 'chicane', 
    startPct: 0.16, endPct: 0.19, wrap: false, 
    notes: 'Right into Roggia', 
    // Track Titan: 75 kph apex, 1st gear → Elite = 75/0.90 = 83 kph
    benchmark: { minSpeed: 83, exitSpeed: 95, gear: 1 },
    complex: 'roggia', callOrder: 1,
    approachPct: 0.14,
    pacenote: 'Brake, right, first'
  },
  { 
    id: 'T5', name: 'Variante della Roggia (L)', type: 'chicane', 
    startPct: 0.19, endPct: 0.22, wrap: false, 
    notes: 'Left exit of Roggia', 
    // Track Titan: 90 kph apex, 2nd gear → Elite = 90/0.90 = 100 kph
    benchmark: { minSpeed: 100, exitSpeed: 140, gear: 2 },
    complex: 'roggia', callOrder: 2,
    pacenote: 'then left, second on exit'
  },

  // === LESMOS (T6-T7) - Two connected rights, call together ===
  { 
    id: 'T6', name: 'Lesmo 1', type: 'medium', 
    startPct: 0.22, endPct: 0.28, wrap: false, 
    notes: 'Right-hander, early throttle', 
    // Track Titan: 115 kph apex, 3rd gear → Elite = 115/0.90 = 128 kph
    benchmark: { minSpeed: 128, exitSpeed: 145, gear: 3 },
    complex: 'lesmos', callOrder: 1,
    approachPct: 0.21,
    pacenote: 'Right, third, early power'
  },
  { 
    id: 'T7', name: 'Lesmo 2', type: 'medium', 
    startPct: 0.28, endPct: 0.34, wrap: false, 
    notes: 'Critical exit to Serraglio', 
    // Track Titan: 101 kph apex, 2nd gear → Elite = 101/0.90 = 112 kph
    benchmark: { minSpeed: 112, exitSpeed: 155, gear: 2, straightLength: 650 },
    complex: 'lesmos', callOrder: 2,
    pacenote: 'then tighter right, second, nail the exit'
  },

  // === ASCARI (T8-T9-T10) - Triple complex, critical sequence ===
  { 
    id: 'T8', name: 'Variante Ascari (L)', type: 'complex', 
    startPct: 0.36, endPct: 0.44, wrap: false, 
    notes: 'Left entry to Ascari', 
    // Track Titan: 99 kph apex, 2nd gear → Elite = 99/0.90 = 110 kph
    benchmark: { minSpeed: 110, exitSpeed: 125, gear: 2 },
    complex: 'ascari', callOrder: 1,
    approachPct: 0.34,
    pacenote: 'Left entry, second'
  },
  { 
    id: 'T9', name: 'Variante Ascari (R)', type: 'complex', 
    startPct: 0.44, endPct: 0.50, wrap: false, 
    notes: 'Right mid Ascari', 
    // Track Titan: 118 kph apex, 2nd gear → Elite = 118/0.90 = 131 kph
    benchmark: { minSpeed: 131, exitSpeed: 145, gear: 2 },
    complex: 'ascari', callOrder: 2,
    pacenote: 'right, carry the speed'
  },
  { 
    id: 'T10', name: 'Variante Ascari (L exit)', type: 'complex', 
    startPct: 0.50, endPct: 0.58, wrap: false, 
    notes: 'Left exit onto back straight', 
    // Track Titan: 137 kph apex, 3rd gear → Elite = 137/0.90 = 152 kph
    benchmark: { minSpeed: 152, exitSpeed: 185, gear: 3, straightLength: 850 },
    complex: 'ascari', callOrder: 3,
    pacenote: 'left exit, full power, use all the road'
  },

  // === PARABOLICA (T11) - Single long corner ===
  { 
    id: 'T11', name: 'Curva Alboreto (Parabolica)', type: 'long-corner', 
    startPct: 0.58, endPct: 0.82, wrap: false, 
    notes: 'Long right, formerly Parabolica', 
    // Track Titan: 104 kph apex, 3rd gear → Elite = 104/0.90 = 116 kph
    benchmark: { minSpeed: 116, exitSpeed: 210, gear: 3, straightLength: 1100 },
    complex: null, callOrder: 1,
    approachPct: 0.56,
    pacenote: 'Long right, third, patient on the throttle'
  }
];

// Build complex lookup for rally co-pilot
const complexes = {};
corners.forEach(c => {
  if (c.complex) {
    if (!complexes[c.complex]) {
      complexes[c.complex] = {
        id: c.complex,
        corners: [],
        approachPct: c.approachPct // First corner sets the approach
      };
    }
    complexes[c.complex].corners.push(c);
  }
});

// Sort corners in each complex by callOrder
Object.values(complexes).forEach(cx => {
  cx.corners.sort((a, b) => a.callOrder - b.callOrder);
  // Build full pacenote for the complex
  cx.fullPacenote = cx.corners.map(c => c.pacenote).join(', ');
});

module.exports = corners;
module.exports.corners = corners;
module.exports.complexes = complexes;

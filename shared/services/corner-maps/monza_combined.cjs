// Static LapDistPct windows for Monza Combined (GP + Oval)
// SCALED from standard GP map based on length ratio (~0.58)

const corners = [
  // === RETTIFILO CHICANE (T1-T2) ===
  { 
    id: 'T1', name: 'Variante del Rettifilo (R)', type: 'chicane', 
    startPct: 0.988, endPct: 0.012, wrap: true, 
    notes: 'Heavy braking, right entry over the line', 
    benchmark: { minSpeed: 64, exitSpeed: 72, gear: 1 },
    complex: 'rettifilo', callOrder: 1,
    approachPct: 0.97,
    pacenote: 'Right tight, first'
  },
  { 
    id: 'T2', name: 'Variante del Rettifilo (L)', type: 'chicane', 
    startPct: 0.012, endPct: 0.035, wrap: false, 
    notes: 'Left exit of Rettifilo', 
    benchmark: { minSpeed: 63, exitSpeed: 125, gear: 1 },
    complex: 'rettifilo', callOrder: 2,
    pacenote: 'then left, keep it tight'
  },

  // === CURVA GRANDE (T3) ===
  { 
    id: 'T3', name: 'Curva Grande', type: 'sweeper', 
    startPct: 0.035, endPct: 0.093, wrap: false, 
    notes: 'Fast right', 
    benchmark: { minSpeed: 241, exitSpeed: 255, gear: 4 },
    complex: null, callOrder: 1,
    approachPct: 0.032,
    pacenote: 'Flat right, fourth'
  },

  // === ROGGIA CHICANE (T4-T5) ===
  { 
    id: 'T4', name: 'Variante della Roggia (R)', type: 'chicane', 
    startPct: 0.093, endPct: 0.110, wrap: false, 
    notes: 'Right into Roggia', 
    benchmark: { minSpeed: 83, exitSpeed: 95, gear: 1 },
    complex: 'roggia', callOrder: 1,
    approachPct: 0.081,
    pacenote: 'Brake, right, first'
  },
  { 
    id: 'T5', name: 'Variante della Roggia (L)', type: 'chicane', 
    startPct: 0.110, endPct: 0.128, wrap: false, 
    notes: 'Left exit', 
    benchmark: { minSpeed: 100, exitSpeed: 140, gear: 2 },
    complex: 'roggia', callOrder: 2,
    pacenote: 'then left'
  },

  // === LESMOS (T6-T7) ===
  { 
    id: 'T6', name: 'Lesmo 1', type: 'medium', 
    startPct: 0.128, endPct: 0.162, wrap: false, 
    notes: 'Right-hander', 
    benchmark: { minSpeed: 128, exitSpeed: 145, gear: 3 },
    complex: 'lesmos', callOrder: 1,
    approachPct: 0.122,
    pacenote: 'Right, third'
  },
  { 
    id: 'T7', name: 'Lesmo 2', type: 'medium', 
    startPct: 0.162, endPct: 0.197, wrap: false, 
    notes: 'Right-hander', 
    benchmark: { minSpeed: 112, exitSpeed: 155, gear: 2 },
    complex: 'lesmos', callOrder: 2,
    pacenote: 'then tighter right'
  },

  // === ASCARI (T8-T9-T10) ===
  { 
    id: 'T8', name: 'Variante Ascari (L)', type: 'complex', 
    startPct: 0.209, endPct: 0.255, wrap: false, 
    notes: 'Left entry', 
    benchmark: { minSpeed: 110, exitSpeed: 125, gear: 2 },
    complex: 'ascari', callOrder: 1,
    approachPct: 0.197,
    pacenote: 'Left entry'
  },
  { 
    id: 'T9', name: 'Variante Ascari (R)', type: 'complex', 
    startPct: 0.255, endPct: 0.290, wrap: false, 
    notes: 'Right mid', 
    benchmark: { minSpeed: 131, exitSpeed: 145, gear: 2 },
    complex: 'ascari', callOrder: 2,
    pacenote: 'right'
  },
  { 
    id: 'T10', name: 'Variante Ascari (L exit)', type: 'complex', 
    startPct: 0.290, endPct: 0.336, wrap: false, 
    notes: 'Left exit', 
    benchmark: { minSpeed: 152, exitSpeed: 185, gear: 3 },
    complex: 'ascari', callOrder: 3,
    pacenote: 'left exit'
  },

  // === PARABOLICA (T11) ===
  { 
    id: 'T11', name: 'Curva Alboreto (Parabolica)', type: 'long-corner', 
    startPct: 0.336, endPct: 0.476, wrap: false, 
    notes: 'Long right, leads to Oval', 
    benchmark: { minSpeed: 116, exitSpeed: 210, gear: 3 },
    complex: null, callOrder: 1,
    approachPct: 0.325,
    pacenote: 'Long right to Oval'
  },

  // === OVAL SECTION ===
  // Rough Estimates: Oval starts ~47.6%. 
  // Oval T1 (Banked R) ~55% to 65%?
  // Oval T2 (Banked R) ~80% to 90%?
  
  { 
    id: 'T12', name: 'Curva Sopraelevata Nord (Oval T1)', type: 'banked', 
    startPct: 0.55, endPct: 0.65, wrap: false, 
    notes: 'Steep banking right', 
    benchmark: { minSpeed: 250, exitSpeed: 280, gear: 5 },
    complex: null, callOrder: 1,
    approachPct: 0.50,
    pacenote: 'Banked Right, High Speed'
  },
  
  { 
    id: 'T13', name: 'Curva Sopraelevata Sud (Oval T2)', type: 'banked', 
    startPct: 0.75, endPct: 0.85, wrap: false, 
    notes: 'Steep banking right, leads to S/F', 
    benchmark: { minSpeed: 260, exitSpeed: 290, gear: 5 },
    complex: null, callOrder: 1,
    approachPct: 0.70,
    pacenote: 'Banked Right, to Finish'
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
  cx.fullPacenote = cx.corners.map(c => c.pacenote).join(', ');
});

module.exports = corners;
module.exports.corners = corners;
module.exports.complexes = complexes;

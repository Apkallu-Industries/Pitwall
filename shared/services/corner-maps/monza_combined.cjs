// Static LapDistPct windows for Monza Combined (Oval start → GP)
// Rotated so the lap starts on the Oval. T1/T2 are Oval banks; T3 is GP T1.

const corners = [
  // === OVAL START (T1-T2) ===
  {
    id: 'T1', name: 'Curva Sopraelevata Nord (Oval T1)', type: 'banked',
    startPct: 0.00, endPct: 0.10, wrap: false,
    notes: 'Steep banking right — lap start',
    benchmark: { minSpeed: 250, exitSpeed: 280, gear: 5 },
    complex: null, callOrder: 1,
    approachPct: 0.95,
    pacenote: 'Banked right, high speed'
  },

  {
    id: 'T2', name: 'Curva Sopraelevata Sud (Oval T2)', type: 'banked',
    startPct: 0.20, endPct: 0.30, wrap: false,
    notes: 'Second banked right, leads toward GP link',
    benchmark: { minSpeed: 260, exitSpeed: 290, gear: 5 },
    complex: null, callOrder: 1,
    approachPct: 0.14,
    pacenote: 'Banked right, stay high'
  },

  // === RETTIFILO CHICANE (T3-T4) ===
  {
    id: 'T3', name: 'Variante del Rettifilo (R)', type: 'chicane',
    startPct: 0.438, endPct: 0.462, wrap: false,
    notes: 'Heavy braking after Oval, right entry',
    benchmark: { minSpeed: 64, exitSpeed: 72, gear: 1 },
    complex: 'rettifilo', callOrder: 1,
    approachPct: 0.42,
    pacenote: 'Right tight, first'
  },
  {
    id: 'T4', name: 'Variante del Rettifilo (L)', type: 'chicane',
    startPct: 0.462, endPct: 0.485, wrap: false,
    notes: 'Left exit of Rettifilo',
    benchmark: { minSpeed: 63, exitSpeed: 125, gear: 1 },
    complex: 'rettifilo', callOrder: 2,
    pacenote: 'then left, keep it tight'
  },

  // === CURVA GRANDE (T5) ===
  {
    id: 'T5', name: 'Curva Grande', type: 'sweeper',
    startPct: 0.485, endPct: 0.543, wrap: false,
    notes: 'Fast right',
    benchmark: { minSpeed: 241, exitSpeed: 255, gear: 4 },
    complex: null, callOrder: 1,
    approachPct: 0.48,
    pacenote: 'Flat right, fourth'
  },

  // === ROGGIA CHICANE (T6-T7) ===
  {
    id: 'T6', name: 'Variante della Roggia (R)', type: 'chicane',
    startPct: 0.543, endPct: 0.560, wrap: false,
    notes: 'Right into Roggia',
    benchmark: { minSpeed: 83, exitSpeed: 95, gear: 1 },
    complex: 'roggia', callOrder: 1,
    approachPct: 0.53,
    pacenote: 'Brake, right, first'
  },
  {
    id: 'T7', name: 'Variante della Roggia (L)', type: 'chicane',
    startPct: 0.560, endPct: 0.578, wrap: false,
    notes: 'Left exit',
    benchmark: { minSpeed: 100, exitSpeed: 140, gear: 2 },
    complex: 'roggia', callOrder: 2,
    pacenote: 'then left'
  },

  // === LESMOS (T8-T9) ===
  {
    id: 'T8', name: 'Lesmo 1', type: 'medium',
    startPct: 0.578, endPct: 0.612, wrap: false,
    notes: 'Right-hander',
    benchmark: { minSpeed: 128, exitSpeed: 145, gear: 3 },
    complex: 'lesmos', callOrder: 1,
    approachPct: 0.57,
    pacenote: 'Right, third'
  },
  {
    id: 'T9', name: 'Lesmo 2', type: 'medium',
    startPct: 0.612, endPct: 0.647, wrap: false,
    notes: 'Right-hander',
    benchmark: { minSpeed: 112, exitSpeed: 155, gear: 2 },
    complex: 'lesmos', callOrder: 2,
    pacenote: 'then tighter right'
  },

  // === ASCARI (T10-T11-T12) ===
  {
    id: 'T10', name: 'Variante Ascari (L)', type: 'complex',
    startPct: 0.659, endPct: 0.705, wrap: false,
    notes: 'Left entry',
    benchmark: { minSpeed: 110, exitSpeed: 125, gear: 2 },
    complex: 'ascari', callOrder: 1,
    approachPct: 0.65,
    pacenote: 'Left entry'
  },
  {
    id: 'T11', name: 'Variante Ascari (R)', type: 'complex',
    startPct: 0.705, endPct: 0.740, wrap: false,
    notes: 'Right mid',
    benchmark: { minSpeed: 131, exitSpeed: 145, gear: 2 },
    complex: 'ascari', callOrder: 2,
    pacenote: 'right'
  },
  {
    id: 'T12', name: 'Variante Ascari (L exit)', type: 'complex',
    startPct: 0.740, endPct: 0.786, wrap: false,
    notes: 'Left exit',
    benchmark: { minSpeed: 152, exitSpeed: 185, gear: 3 },
    complex: 'ascari', callOrder: 3,
    pacenote: 'left exit'
  },

  // === PARABOLICA (T13) ===
  {
    id: 'T13', name: 'Curva Alboreto (Parabolica)', type: 'long-corner',
    startPct: 0.786, endPct: 0.926, wrap: false,
    notes: 'Long right back to Oval start',
    benchmark: { minSpeed: 116, exitSpeed: 210, gear: 3 },
    complex: null, callOrder: 1,
    approachPct: 0.77,
    pacenote: 'Long right to banking'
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

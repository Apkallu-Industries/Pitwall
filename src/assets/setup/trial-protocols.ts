/**
 * THE GAUNTLET: RITUAL TRIAL PROTOCOLS
 * Formal high-stakes performance tests required for Academy ascension.
 */

export const RITUAL_TRIALS = {
  ADEPT_INITIATION: {
    id: 'ADEPT_INITIATION',
    name: 'The Trial of the First Apex',
    targetRank: 'ADEPT',
    proctor: 'MASTER_COACH',
    objectives: [
      { id: 'consistency', description: 'Complete 5 consecutive laps within 0.5s variance.', target: 0.5 },
      { id: 'pace', description: 'Achieve a sector 1 split within 2% of benchmark.', target: 0.02 },
      { id: 'purity', description: 'Zero "Digital Input" faults detected.', target: 0 }
    ],
    ritualLore: 'To see the line, one must first feel the weight. Silence your feet; let the car speak.'
  },
  SPECIALIST_INITIATION: {
    id: 'SPECIALIST_INITIATION',
    name: 'The Rite of Spatial Flow',
    targetRank: 'SPECIALIST',
    proctor: 'TRACK_HISTORIAN',
    objectives: [
      { id: 'geometry', description: 'Achieve "Perfect Apex" status in 10 consecutive corners.', target: 10 },
      { id: 'reference', description: 'Brake within 5m of historical markers in all trial zones.', target: 5 },
      { id: 'purity', description: 'Zero "Early Apex" faults detected.', target: 0 }
    ],
    ritualLore: 'The track is not pavement; it is a living graph. Map it with your will.'
  },
  ARCHITECT_INITIATION: {
    id: 'ARCHITECT_INITIATION',
    name: 'The Communion of Steel',
    targetRank: 'ARCHITECT',
    proctor: 'RACE_ENGINEER',
    objectives: [
      { id: 'pace', description: 'Achieve a full lap within 0.5s of the canonical benchmark.', target: 0.5 },
      { id: 'mechanical', description: 'Maintain tire pressures within 0.2 PSI of target across 10 laps.', target: 0.2 },
      { id: 'purity', description: 'Zero technique faults detected across the entire trial.', target: 0 }
    ],
    ritualLore: 'The machine is your mirror. To tune the steel, you must first tune yourself.'
  }
};

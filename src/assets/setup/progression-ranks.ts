/**
 * ACADEMY RANKS
 * Defines the hierarchical status of a driver within the Cathedral.
 */

export const ACADEMY_RANKS = {
  INITIATE: {
    id: 'INITIATE',
    title: 'Initiate of the First Order',
    symbol: '⚪',
    governanceTier: 'FUNDAMENTALS',
    description: 'A truth-seeker focused on the fundamental physics of the track.',
    ritualGreeting: 'Initiate, welcome back to the foundations. Focus on your inputs.'
  },
  ADEPT: {
    id: 'ADEPT',
    title: 'Adept of Spatial Intelligence',
    symbol: '🔵',
    governanceTier: 'AWARENESS',
    description: 'Demonstrated competence in line selection and corner geometry.',
    ritualGreeting: 'Adept, the Cathedral recognizes your spatial awareness. Analysis is standing by.'
  },
  SPECIALIST: {
    id: 'SPECIALIST',
    title: 'Specialist of the Living Graph',
    symbol: '🟣',
    governanceTier: 'AWARENESS',
    description: 'Mastery over specific track sectors and archetype protocols.',
    ritualGreeting: 'Specialist, the Track Historian yields to your memory. Let us refine the sector.'
  },
  ARCHITECT: {
    id: 'ARCHITECT',
    title: 'Architect of Mechanical Grace',
    symbol: '👑',
    governanceTier: 'MASTERY',
    description: 'Elite driver capable of optimizing the machine itself.',
    ritualGreeting: 'Architect, the Race Engineer awaits your command. The machine is yours.'
  }
};

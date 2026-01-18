/**
 * ARCHETYPE ENGINE LOGIC
 * Categorizes corner patterns from telemetry signatures to provide contextual coaching.
 */

export const CORNER_ARCHETYPES = {
  HAIRPIN: {
    id: 'HAIRPIN',
    name: 'Hairpin',
    signature: {
      minSpeedMax: 70, // km/h
      latGMax: 2.2,
      durationMin: 4000, // ms
      rotationRequired: 'High'
    },
    protocol: 'Focus on trail braking deep into the apex to rotate the car. Patience on throttle until the car is pointed at the exit.'
  },
  SLOW_90: {
    id: 'SLOW_90',
    name: 'Slow 90°',
    signature: {
      minSpeedRange: [70, 110],
      latGMax: 2.0,
      durationRange: [2000, 4000]
    },
    protocol: 'Prioritize a "V-shaped" line. Brake hard, rotate quickly at the apex, and get the car straight for early power.'
  },
  SWEEPER: {
    id: 'SWEEPER',
    name: 'Medium/Fast Sweeper',
    signature: {
      minSpeedMin: 130,
      latGMin: 1.8,
      durationMin: 3000
    },
    protocol: 'Maintain platform stability. Smooth steering inputs are critical to avoid scrubbing speed. Trust the aero.'
  },
  CHICANE: {
    id: 'CHICANE',
    name: 'Chicane',
    signature: {
      latGReversal: true, // Requires rapid G-switch detection
      durationMax: 5000
    },
    protocol: 'Focus on weight transfer timing. Use the first apex to set up the second. Mind the curbs.'
  },
  KINK: {
    id: 'KINK',
    name: 'High-Speed Kink',
    signature: {
      minSpeedMin: 200,
      latGMin: 1.5,
      speedDropMax: 20
    },
    protocol: 'Precision over aggression. Minimal steering input to keep drag low. Look far ahead.'
  },
  DOUBLE_APEX: {
    id: 'DOUBLE_APEX',
    name: 'Double-Apex',
    signature: {
      latGPeaks: 2,
      sustainedLoad: true
    },
    protocol: 'Patience through the first apex. Treat as one long corner. The second apex is where the lap time is made.'
  }
};

/**
 * Detects the corner archetype based on session statistics.
 */
export function detectArchetype(stats) {
  if (!stats || !stats.channels) return null;

  const speed = stats.channels.speed || {};
  const latG = stats.channels.gforcelat || {};
  
  const minSpeed = speed.min || 0;
  const maxLatG = Math.max(Math.abs(latG.min || 0), Math.abs(latG.max || 0));
  const speedDrop = (speed.max || 0) - minSpeed;

  // Basic Heuristics
  if (minSpeed < 75 && speedDrop > 100) return CORNER_ARCHETYPES.HAIRPIN;
  if (minSpeed > 180 && maxLatG > 1.2 && speedDrop < 30) return CORNER_ARCHETYPES.KINK;
  if (minSpeed > 130 && maxLatG > 1.8) return CORNER_ARCHETYPES.SWEEPER;
  if (minSpeed < 110 && speedDrop > 60) return CORNER_ARCHETYPES.SLOW_90;

  return null; // Default to generic Principle Coaching
}

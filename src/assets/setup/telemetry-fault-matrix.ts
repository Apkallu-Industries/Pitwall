import { CORNER_ARCHETYPES } from './archetype-engine-logic';

export const TELEMETRY_FAULT_MATRIX = {
  OVER_SLOWING: {
    id: 'OVER_SLOWING',
    name: 'Over-Slowing',
    principle: 'Weight Transfer',
    detection: (stats, archetype) => {
      const minSpeed = stats.channels.speed?.min || 0;
      const benchmark = archetype?.signature?.minSpeedRange?.[0] || archetype?.signature?.minSpeedMax || 0;
      return minSpeed < benchmark * 0.9; // 10% below benchmark
    },
    message: "You're carrying too little speed into the apex. Release the brake earlier to keep the car balanced and exploit the mechanical grip foundation."
  },
  EARLY_APEX: {
    id: 'EARLY_APEX',
    name: 'Early Apex / Turn-In',
    principle: 'Vision & Reference Points',
    detection: (stats) => {
      // Simplistic check for now: peak lateral G occurs too early in the duration
      const latG = stats.channels.gforcelat || {};
      return false; // Requires more complex time-series analysis
    },
    message: "You're turning in too early. This 'squares off' the corner but kills your momentum. Delay your turn-in point by 5-10 meters."
  },
  DIGITAL_INPUTS: {
    id: 'DIGITAL_INPUTS',
    name: 'Digital Inputs (Abruptness)',
    principle: 'Smoothness & Discipline',
    detection: (stats) => {
      // Could look at throttleDelta if available
      return false;
    },
    message: "Stop 'stabbing' the pedals. Your inputs are too abrupt, which shocks the tires and breaks the contact patch. Focus on smooth bleed-off and progressive application."
  },
  UNDER_ROTATION: {
    id: 'UNDER_ROTATION',
    name: 'Under-Rotation',
    principle: 'Trail Braking',
    detection: (stats) => {
      const avgBrakeWhileSteering = stats.trailBraking?.intensity || 0;
      return avgBrakeWhileSteering < 10;
    },
    message: "The car isn't rotating because you're releasing the brake too fast. Maintain 5-8% brake pressure until the apex to keep the nose pinned."
  }
};

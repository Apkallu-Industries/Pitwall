/**
 * Driver Archetype Mapping Engine (Professional Standard)
 * Translates telemetry-driven Skill Scores into engineering profiles.
 */

import { Activity, Zap, BarChart2, Target, Cpu, AlertTriangle } from 'lucide-react';

export const ARCHETYPES = [
  {
    id: 'precision',
    name: 'Precision Operator',
    description: 'High scores in braking and steering discipline. Demonstrates surgical control inputs.',
    icon: Target,
    color: 'text-emerald-400',
    check: (dna) => dna.brakingControl >= 75 && dna.steeringDiscipline >= 75
  },
  {
    id: 'smooth',
    name: 'Smooth Operator',
    description: 'Balanced input application with excellent throttle modulation.',
    icon: Activity,
    color: 'text-blue-400',
    check: (dna) => dna.throttleDiscipline >= 75 && dna.steeringDiscipline >= 70
  },
  {
    id: 'late_braker',
    name: 'Late Braking Specialist',
    description: 'Exceptional braking control allowing for deeper entry phases.',
    icon: Zap,
    color: 'text-rose-400',
    check: (dna) => dna.brakingControl >= 85
  },
  {
    id: 'aggressor',
    name: 'Aggressive Finisher',
    description: 'High adaptability and commitment, prioritizing pace over smoothness.',
    icon: Zap,
    color: 'text-amber-400',
    check: (dna) => dna.adaptability >= 70 && dna.throttleDiscipline <= 60
  },
  {
    id: 'metronome',
    name: 'Consistency Specialist',
    description: 'Low variance in lap times and inputs. The benchmark for reliability.',
    icon: BarChart2,
    color: 'text-indigo-400',
    check: (dna) => dna.consistency >= 80
  },
  {
    id: 'unrefined',
    name: 'Unrefined Output',
    description: 'Raw pace exists but lacks the discipline required for higher tiers.',
    icon: AlertTriangle,
    color: 'text-white/60',
    check: (dna) => (dna.steeringDiscipline <= 50 || dna.throttleDiscipline <= 50)
  },
  {
    id: 'developing',
    name: 'Developing Driver',
    description: 'Baseline profile establishment in progress.',
    icon: Cpu,
    color: 'text-white/40',
    check: () => true // Fallback
  }
];

export function determineArchetype(dna) {
  if (!dna || Object.keys(dna).length === 0) return ARCHETYPES[ARCHETYPES.length - 1];
  
  // Find the first archetype that matches (ordered by priority in list)
  return ARCHETYPES.find(archetype => archetype.check(dna)) || ARCHETYPES[ARCHETYPES.length - 1];
}

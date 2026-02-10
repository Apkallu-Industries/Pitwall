import { TrackGraph } from './track-graph-schema';

export const SPA_FRANCORCHAMPS_GRAPH: TrackGraph = {
  id: 'spa_francorchamps',
  name: 'Spa-Francorchamps',
  location: 'Stavelot, Belgium',
  difficulty: 'Hard',
  benchmarkLapTime: 137.5, // 2:17.5 benchmark for GT3
  trackQuirks: [
    "High elevation sensitivity - platform stability is key.",
    "Variable weather patterns (Micro-climates).",
    "Extreme high-speed compression at Eau Rouge."
  ],
  corners: [
    {
      id: 'T1',
      name: 'La Source',
      mythicName: 'La Garette',
      archetype: 'HAIRPIN',
      referencePoints: [
        { type: 'brake', description: '50m board / Start of pit wall' },
        { type: 'apex', description: 'Tight inside curb, avoid the baguettes' }
      ],
      benchmark: {
        minSpeed: 65,
        gear: 1,
        brakePressure: 100
      },
      quirks: ["Very tight exit, easy to incur traction loss on the curb."]
    },
    {
      id: 'T2-T4',
      name: 'Eau Rouge / Raidillon',
      mythicName: 'Eau Brute',
      archetype: 'KINK',
      referencePoints: [
        { type: 'turn-in', description: 'Bottom of the hill, aim for the internal curb' },
        { type: 'exit', description: 'Keep it straight over the crest' }
      ],
      benchmark: {
        minSpeed: 240,
        gear: 6
      },
      quirks: ["Massive compression - car will bottom out if setup/line is wrong.", "DANGER: Early lift will unbalance the car at the crest."]
    },
    {
      id: 'T10-T11',
      name: 'Pouhon',
      mythicName: 'The Descent',
      archetype: 'SWEEPER',
      referencePoints: [
        { type: 'turn-in', description: 'End of the external green curb' },
        { type: 'apex', description: 'Double apex - stay tight on the first, carry speed to the second' }
      ],
      benchmark: {
        minSpeed: 185,
        gear: 4
      },
      quirks: ["High commitment required. Trust the aero platform."]
    },
    {
      id: 'T18-T19',
      name: 'Bus Stop Chicane',
      mythicName: 'Bus Stop',
      archetype: 'CHICANE',
      referencePoints: [
        { type: 'brake', description: '200m board' },
        { type: 'apex', description: 'Aggressive curbs allowed on entry' }
      ],
      benchmark: {
        minSpeed: 75,
        gear: 1
      },
      quirks: ["DANGER: Late braking here often leads to missed apex and lost position."]
    }
  ]
};

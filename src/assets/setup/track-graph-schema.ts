export interface TrackCorner {
  id: string;
  name: string;
  mythicName?: string;
  archetype: 'HAIRPIN' | 'SLOW_90' | 'SWEEPER' | 'CHICANE' | 'KINK' | 'DOUBLE_APEX';
  referencePoints: {
    type: 'brake' | 'turn-in' | 'apex' | 'exit';
    description: string;
  }[];
  benchmark: {
    minSpeed: number; // km/h
    gear: number;
    brakePressure?: number; // 0-100
    throttlePickup?: number; // 0-100
  };
  quirks?: string[];
}

export interface TrackGraph {
  id: string;
  name: string;
  location: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Extreme';
  benchmarkLapTime?: number; // In seconds (e.g. 137.5)
  corners: TrackCorner[];
  trackQuirks: string[];
}

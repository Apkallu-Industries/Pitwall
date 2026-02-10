import { describe, it, expect } from 'vitest';
import { getLapTimeTier } from '../src/utils/scoreCalculation.js';

// Helper to build tier cases around a benchmark
const platinumMs = 90_000; // 1:30.000
const bronzeMs = 100_000;  // 1:40.000
const gap = bronzeMs - platinumMs; // 10s total gap
const goldThreshold = platinumMs + gap / 3; // ~93.333s

describe('getLapTimeTier', () => {
  it('returns Platinum when at or below platinum time', () => {
    const tier = getLapTimeTier(platinumMs - 250, platinumMs, bronzeMs);
    expect(tier.name).toBe('Platinum');
    expect(tier.delta).toBeLessThanOrEqual(0);
  });

  it('returns Gold when within top third of the gap', () => {
    const sample = goldThreshold - 100; // slightly better than gold threshold
    const tier = getLapTimeTier(sample, platinumMs, bronzeMs);
    expect(tier.name).toBe('Gold');
  });

  it('returns Silver when between gold threshold and bronze', () => {
    const sample = goldThreshold + 500; // slower than gold threshold but faster than bronze cutoff
    const tier = getLapTimeTier(sample, platinumMs, bronzeMs);
    expect(tier.name).toBe('Silver');
  });

  it('returns Bronze when slower than bronze baseline', () => {
    const sample = bronzeMs + 500; // slower than bronze cutoff
    const tier = getLapTimeTier(sample, platinumMs, bronzeMs);
    expect(tier.name).toBe('Bronze');
  });
});

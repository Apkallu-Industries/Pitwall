# DDRE Lap Time Benchmark System

## Overview

DDRE uses a tier-based lap time achievement system inspired by **Track Titan**, providing drivers with clear performance targets across all track/car combinations.

## Tier System

| Tier | Icon | Description |
|------|------|-------------|

| **Platinum** 🏆 | Chalice (Platinum) | World-class pace - you're among the fastest |
| **Gold** 🥇 | Chalice (Gold) | Excellent pace - top third of the skill gap |
| **Silver** 🥈 | Chalice (Silver) | Solid pace - competitive but room to improve |
| **Bronze** 🥉 | Chalice (Bronze) | Baseline achievement - you completed the challenge |
| **None** | — | Below bronze threshold |

## How Tiers Are Calculated

Given a **Platinum Time** (P) and **Bronze Time** (B):

```text

### Example: Monza GT3 R

| Tier | Time | Calculation |
|------|------|-------------|
| Platinum | ≤ 1:45.298 | Track Titan target |
| Gold | ≤ 1:46.866 | 1:45.298 + (4.702s × 0.333) |
| Silver | ≤ 1:48.434 | 1:45.298 + (4.702s × 0.667) |
| Bronze | ≤ 1:50.000 | Track Titan baseline |

## Data Source: Track Titan

All benchmark times are sourced from [Track Titan](https://tracktitan.io/):

1. **Platinum Time** - Directly from Track Titan's target lap time for each track/car combo
2. **Bronze Time** - Estimated at ~4.5% slower than platinum (approximates Track Titan's baseline)

### Why Track Titan?

- Industry-standard benchmarks used by the sim racing community
- Car-specific targets (not generic "fast laps")
- Regularly updated with new content
- Trusted by competitive drivers worldwide

## File Structure

```text
src/data/iracingBenchmarks.js    # Track/car benchmark database
src/utils/scoreCalculation.js    # Tier calculation functions
```

## Adding New Benchmarks

When adding times from Track Titan:

```javascript
"track_name_normalized": {
  "car_name_normalized": {
    platinumTimeMs: 105298,           // Track Titan target in ms
    bronzeTimeMs: calcBronze(105298), // Auto-calculated at 4.5% slower
    source: 'track_titan'
  }
}
```

### Naming Convention

- Track: lowercase, underscores, include layout (e.g., `road_atlanta_full`)
- Car: lowercase, underscores (e.g., `porsche_911_gt3_r_992`)

## API Usage

```javascript
import { getLapTimeTier, getTierThresholds } from '@/utils/scoreCalculation';
import { IRACING_BENCHMARKS } from '@/data/iracingBenchmarks';

// Get tier for a lap time
const tier = getLapTimeTier(105500, 'autodromo_nazionale_monza_grand_prix', 'porsche_911_gt3_r_992');
// Returns: 'gold'

// Get all thresholds for display
const thresholds = getTierThresholds('autodromo_nazionale_monza_grand_prix', 'porsche_911_gt3_r_992');
// Returns: { platinum: 105298, gold: 106866, silver: 108434, bronze: 110000 }
```

## Current Coverage

As of January 2026:

- **103 benchmarks** across **52 tracks**
- Classes: GT3, GTP, Cup, NASCAR, Formula, Dirt, Rallycross
- Primary focus: iRacing content

## Roadmap

- [ ] Wire tier display into SovereignInsights UI
- [ ] Add tier chalice icons to lap time lists
- [ ] Personal best tracking with tier progression
- [ ] Session summary showing best tier achieved
- [ ] Expand to ACC, LMU, and other sims

---

*Data accuracy depends on Track Titan. Report discrepancies to update benchmarks.*

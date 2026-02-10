# Corner Detection v1.0.0-sprint1 — Release Note

**Date**: 2025-02-09  
**Branch**: `feature/sovereign-nervous-system`  
**Detector Version**: `1.0.0-sprint1`

---

## Summary

First production-ready corner detection engine for iRacing OLAP telemetry data.
Detects major turning events from position-spaced binary lap files and outputs
fully validated Corner Timeline Contract objects.

## Validated Results (VIR Full Course — Porsche 992R GT3)

| Metric | Target | Actual | Status |
|--------|--------|--------|--------|
| Corners detected | 7-10 | **10** | ✅ |
| Contract validation | 100% | **10/10** | ✅ |
| Validation warnings | 0 | **0** | ✅ |
| Latency | <150ms | **8.3ms** | ✅ |
| Deterministic | yes | **yes** | ✅ |

## Key Components

- **corner-detector.cjs** — Peak-based detection engine with ±2 sample expansion
- **signal-processing.cjs** — Distance-based curvature derivation (|dHeading/dDistance|)
- **corner-timeline-validator.cjs** — Strict 24-metric + 20-fingerprint schema validator
- **test-corner-detection-minimal.cjs** — End-to-end OLAP test harness

## Algorithm

1. Compute distance-based curvature from heading delta / position delta
2. Find curvature peaks (local maxima above 0.00008 rad/m threshold)
3. Expand peaks ±2 samples at 50% half-threshold
4. Process strongest peaks first with used-set for overlap prevention
5. Merge nearby corners (<30m gap)
6. Build 6-phase windows (approach→braking→turnIn→apex→exit→departure)
   with strictly ascending sample indices
7. Populate 24 behavioral metrics + 20-dimension fingerprint vector

## Known Limitations

1. **OLAP resolution**: ~48m/sample limits detection to 7-10 major turning
   events per 5km circuit. 17-20 corners requires BLAP or 60Hz live telemetry.
2. **Practice aggregates only**: OLAP stores best-of-session data, not
   individual lap variation. Multi-lap comparison requires live ingest.
3. **Sparse speed encoding**: OLAP packed speed is only populated at braking
   zones. Speed fallback uses dPosition/dTime derivation.
4. **No labeled baseline**: F1 score not yet calculated — no hand-labeled
   ground truth exists for automated regression.
5. **Single track validated**: Only VIR Full Course tested with real data.
   Monza, Bathurst, Nürburgring GP presets are stubs.
6. **Phase boundaries approximate**: At 3-8 samples per corner, splitting
   into 6 phases is geometrically constrained.

## Files

```
src/telemetry/corner-detection/
  corner-detector.cjs          — Main detection engine
  corner-detection-core.cjs    — Reference helper functions
  signal-processing.cjs        — Signal derivation utilities
validation/
  corner-timeline-validator.cjs — Contract schema validator
configs/
  corner-detection-tuning.json  — Track presets & tuning knobs
tests/
  corner-detection-test-plan.md — Test strategy document
  corner-detection/unit-tests.test.js
  fixtures/corner-timeline-examples.json
test-corner-detection-minimal.cjs — E2E test harness
docs/
  Corner_Timeline_Contract.md
  iRacing_OLAP_BLAP_Analysis.md
  corner-detection-tuning-schema.json
```

## Sprint 2 Roadmap

- Implement `lapType` taxonomy (outlap / hotlap / inlap / cooldown)
- Persist `lapBlocks[]` for Pit Chief consumption
- Build Corner Timeline consumers: normalization, resampling, fingerprint extraction
- Nightly regression job across the OLAP corpus
- Coaching hooks: brake point, apex offset, exit speed

# Canary Rollout Checklist — Corner Detection v1.0.0-sprint1

## Pre-Canary Gates (must ALL pass before rollout)

### 1. Regression Gate
- [ ] `node tests/corner-detection/regression-corpus.cjs` passes on full 62-file corpus
- [ ] Median latency ≤ 50ms
- [ ] P95 latency ≤ 150ms
- [ ] 100% validation pass rate (all corners pass schema)
- [ ] 100% determinism (identical JSON across repeated runs)

### 2. F1 Baseline Gate
- [ ] `node tests/corner-detection/f1-baseline-test.cjs` passes
- [ ] F1 ≥ 0.92 on VIR labeled baseline
- [ ] Precision ≥ 0.90
- [ ] Recall ≥ 0.85

### 3. Manual Verification
- [ ] Reviewed top-5 corners on VIR against onboard video (if available)
- [ ] Confirmed no corners detected in known straight zones
- [ ] Verified phase windows are sensible (braking → apex → exit order)

---

## Canary Configuration

```json
{
  "canary": {
    "enabled": true,
    "rolloutPercent": 5,
    "detectorVersion": "1.0.0-sprint1",
    "mode": "read-only",
    "targets": ["olap-ingest"],
    "excludeSimTypes": ["lmu", "acc"],
    "metrics": {
      "collectCornerTimelines": true,
      "collectLatency": true,
      "collectValidation": true,
      "sampleRate": 1.0
    }
  }
}
```

**Mode: read-only** — detector runs on ingested OLAP but results are logged,
not consumed by Pit Chief or coaching. No user-facing impact on failure.

---

## Canary Monitoring Metrics

Track these continuously during canary period (minimum 48 hours):

| Metric | Source | Threshold | Action on breach |
|--------|--------|-----------|------------------|
| F1 score (vs baseline) | nightly CI | ≥ 0.92 | Auto-rollback |
| False positive rate | regression report | ≤ baseline + 2% | Alert + manual review |
| False positive rate | regression report | ≤ baseline + 5% | Auto-rollback |
| Validation pass rate | live metrics | = 100% | Auto-rollback |
| Median latency | live metrics | ≤ 50ms | Alert |
| P95 latency | live metrics | ≤ 150ms | Auto-rollback |
| Determinism | nightly CI | = 100% | Auto-rollback |
| Corner count per file | live metrics | 1–50 range | Alert if outside |
| Hot-lap selection accuracy | manual spot-check | ≥ 90% | Manual review |

---

## Telemetry Dashboard Schema

Log the following for every OLAP processed during canary:

```json
{
  "event": "corner_detection_canary",
  "timestamp": "ISO-8601",
  "detectorVersion": "1.0.0-sprint1",
  "olapFile": "filename.olap",
  "track": "track_name",
  "car": "car_model",
  "olapSamples": 398,
  "olapResolutionM": 47.2,
  "selectedBlock": 1,
  "blockScore": 556.2,
  "isHotLap": true,
  "cornersDetected": 10,
  "cornersValid": 10,
  "validationWarnings": 0,
  "latencyMs": 6.0,
  "deterministic": true,
  "cornerPositions": [0.14, 0.73, 2.22, 2.89, 5.47, 7.29, 7.69, 8.53, 10.54, 12.91],
  "peakCurvatures": [0.000126, 0.000277, 0.000557, 0.000511, 0.000463, 0.000353, 0.000360, 0.000418, 0.000206, 0.000183]
}
```

---

## Auto-Rollback Rules

**Rollback is triggered if ANY of these conditions are met within the canary window:**

1. **F1 drop > 5%** vs the frozen baseline measurement
2. **False positive increase > 5%** compared to pre-canary regression run
3. **P95 latency > 150ms** sustained for > 10 minutes
4. **Any contract validation failure** (even one) in production outputs
5. **Non-deterministic output** detected (same OLAP → different JSON)
6. **Exception rate > 1%** (detector crashes on valid OLAP files)

**Rollback procedure:**
1. Set `canary.enabled = false` in config
2. Clear any cached corner timelines from the canary period
3. File an incident report with the failing metrics
4. Do NOT re-enable until root cause is identified and regression passes

---

## Canary Phased Rollout Plan

| Phase | % Traffic | Duration | Exit Criteria |
|-------|-----------|----------|---------------|
| 1 | 5% | 48 hours | All metrics green |
| 2 | 25% | 72 hours | All metrics green, no manual issues |
| 3 | 50% | 1 week | Stable metrics, coaching hooks tested |
| 4 | 100% | Permanent | Full rollout |

---

## Post-Canary Actions

After successful canary (all phases complete):

- [ ] Remove read-only flag — connect to Pit Chief queries
- [ ] Enable coaching hooks (brake point, apex offset, exit speed)
- [ ] Add corner timelines to session summary exports
- [ ] Schedule labeled baseline expansion (Monza, Spa, Bathurst)
- [ ] Announce in release notes: "Corner detection now active for iRacing OLAP"

---

## Known Limitations (document to users)

1. **OLAP resolution (~48m/sample)**: Detects 7-10 major turns per circuit, not every apex
2. **Practice sessions only**: OLAP captures best-of-session, not individual lap variation
3. **Sparse speed data**: Speed is only encoded at braking zones in OLAP format
4. **Single sim**: iRacing only (ACC, LMU, rFactor support planned for Sprint 3+)
5. **No live telemetry yet**: Corner detection runs on post-session OLAP files only

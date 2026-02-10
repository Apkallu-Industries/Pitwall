# Corner Detection Release Checklist

> Compact CI/CD runbook — paste into your release pipeline or run manually before each deploy.
> Covers: regression, F1, canary, coaching, and ship gates.

---

## Pre-Release Gates

### 1. Code Quality
- [ ] All changes committed on `feature/sovereign-nervous-system`
- [ ] No lint errors: `npx eslint src/telemetry/corner-detection/`
- [ ] No console.log leaks in production paths (verbose logging gated by `CORNER_DETECTION_CONFIG.verbose`)
- [ ] `detectorVersion` in corner-detector.cjs matches release tag

### 2. F1 Baseline
```bash
node tests/corner-detection/f1-baseline-test.cjs
```
- [ ] Exit code 0
- [ ] F1 ≥ 0.95 on all labeled tracks
- [ ] No new FP (false positives) vs previous report
- [ ] No new FN (false negatives) vs previous report
- [ ] Report saved to `tests/reports/f1-report.json`

### 3. Corpus Regression
```bash
node tests/corner-detection/regression-corpus.cjs
```
- [ ] Exit code 0
- [ ] Validation pass rate ≥ 95%
- [ ] Determinism rate = 100% (on valid files)
- [ ] P95 latency ≤ 150ms
- [ ] Corner count within ±10% of baseline (currently ~1066)
- [ ] No new errored files vs previous run
- [ ] Report saved to `tests/reports/regression-report.json`

### 4. Contract Validation
- [ ] Every CornerTimeline has `detectorVersion` field
- [ ] Every CornerTimeline has `resolutionKmPerSample` field
- [ ] All required fields present per `validation/corner-timeline-validator.cjs`
- [ ] Phase positions: `phases.entry.startKm < phases.apex.trackPositionKm < phases.exit.endKm`

### 5. Coaching Hooks
```bash
# Manual smoke test on VIR data
node -e "
  const {loadOLAPFile} = require('./test-corner-detection-minimal.cjs');
  const {detectCorners} = require('./src/telemetry/corner-detection/corner-detector.cjs');
  const {extractCoachingHooks, generateCoachingSummary} = require('./src/telemetry/corner-detection/coaching-hooks.cjs');
  const d = loadOLAPFile('./iRacing/telemetry/virginia international raceway full_porsche 911 gt3 r.olap');
  const r = detectCorners(d);
  const h = extractCoachingHooks(r.corners, {topN: 3});
  const s = generateCoachingSummary(r.corners);
  console.log('hooks:', h.length, 'summary:', JSON.stringify(s.summary));
"
```
- [ ] Hooks return ≥ 1 coaching hook with brakePoint/apex/exit/quickTip
- [ ] Summary has `cornersAnalyzed`, `cornersCoachable`, `avgLineOptimality`, `avgTimeOptimality`
- [ ] quickTip is a complete English sentence (TTS-ready)

---

## Canary Deployment

### Phase 1: Shadow (5% traffic)
- [ ] Deploy to canary environment
- [ ] Run detector in read-only mode (log output, don't serve to UI)
- [ ] Monitor for 48 hours
- [ ] Check canary dashboard: all metrics GREEN
- [ ] No error rate increase in application logs

### Phase 2: Limited (25% traffic)
- [ ] Promote canary to 25%
- [ ] Run F1 baseline on canary output (sample 50 files)
- [ ] P95 latency still ≤ 50ms
- [ ] No user-reported anomalies
- [ ] Monitor 24 hours

### Phase 3: General (50% → 100%)
- [ ] Promote to 50%, monitor 12 hours
- [ ] Final regression run on production corpus
- [ ] Promote to 100%
- [ ] Archive previous detector version as rollback target

---

## Post-Release

### Verification
- [ ] Nightly CI passing (`.github/workflows/corner-detection-nightly.yml`)
- [ ] F1 report and regression report uploaded as CI artifacts
- [ ] Release notes published (`docs/RELEASE_v<version>.md`)

### Rollback Trigger
If ANY of these occur within 72 hours of release:
- F1 drops > 5% from pre-release baseline
- P95 latency > 150ms sustained for > 30 minutes
- Determinism rate < 98%
- New crash/error in detector path

**Rollback procedure:**
1. Revert to previous `detectorVersion` tag
2. Re-run regression to confirm rollback is clean
3. Post incident report to `#ddre-alerts`

---

## Quick Copy: CI Pipeline Script

```yaml
# Paste into GitHub Actions or any CI
- name: F1 Baseline
  run: node tests/corner-detection/f1-baseline-test.cjs

- name: Corpus Regression
  run: node tests/corner-detection/regression-corpus.cjs

- name: Upload Reports
  uses: actions/upload-artifact@v4
  with:
    name: corner-detection-reports
    path: |
      tests/reports/f1-report.json
      tests/reports/regression-report.json
```

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | Sprint 1 | Initial checklist — F1 + regression + canary |

*Checklist version: 1.0 — aligned with corner-detector v1.0.0-sprint1*

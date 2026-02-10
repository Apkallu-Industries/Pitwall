# Canary Dashboard Schema

> One-page reference for the corner-detection canary monitoring system.
> Paste into Grafana JSON model, Datadog dashboard, or any metrics UI.

---

## 1. Metric Fields

| Field | Type | Source | Description |
|-------|------|--------|-------------|
| `f1_score` | float [0,1] | F1 baseline test | Harmonic mean of precision & recall vs labeled ground truth |
| `precision` | float [0,1] | F1 baseline test | TP / (TP + FP) — false-positive control |
| `recall` | float [0,1] | F1 baseline test | TP / (TP + FN) — miss rate control |
| `corner_count` | int | Regression corpus | Total corners detected across corpus |
| `validation_pass_rate` | float [0,1] | Regression corpus | % of corners passing contract validator |
| `determinism_rate` | float [0,1] | Regression corpus | % of files producing identical output on re-run |
| `p95_latency_ms` | float | Regression corpus | 95th-percentile detection time per file |
| `median_latency_ms` | float | Regression corpus | Median detection time per file |
| `corpus_error_count` | int | Regression corpus | Files that threw errors (corrupt OLAP, etc.) |
| `corpus_file_count` | int | Regression corpus | Total OLAP files in corpus |
| `detector_version` | string | CornerTimeline output | Semantic version tag on every emitted timeline |
| `resolution_km_per_sample` | float | CornerTimeline output | Telemetry fidelity — lower = better |

---

## 2. Thresholds & Alert Rules

| Metric | Green | Yellow | Red (Block Deploy) |
|--------|-------|--------|--------------------|
| `f1_score` | ≥ 0.95 | 0.85 – 0.94 | < 0.85 |
| `precision` | ≥ 0.90 | 0.80 – 0.89 | < 0.80 |
| `recall` | ≥ 0.90 | 0.80 – 0.89 | < 0.80 |
| `validation_pass_rate` | ≥ 0.95 | 0.90 – 0.94 | < 0.90 |
| `determinism_rate` | = 1.00 | 0.98 – 0.99 | < 0.98 |
| `p95_latency_ms` | ≤ 50 | 50 – 150 | > 150 |
| `corner_count` delta | ≤ ±5% vs baseline | ±5–10% | > ±10% |
| `corpus_error_count` | 0 new errors | 1 new error | ≥ 2 new errors |

---

## 3. Alert Definitions

### Critical — Auto-Rollback
```yaml
- name: F1 Score Regression
  condition: f1_score < 0.85 OR f1_score drops > 5% from previous run
  action: Block deploy, page on-call, rollback canary
  channel: #ddre-alerts (critical)

- name: Determinism Failure
  condition: determinism_rate < 0.98
  action: Block deploy, page on-call
  channel: #ddre-alerts (critical)

- name: Latency Spike
  condition: p95_latency_ms > 150
  action: Block deploy, investigate memory/CPU
  channel: #ddre-alerts (critical)
```

### Warning — Review Required
```yaml
- name: Precision Drift
  condition: precision < 0.90
  action: Flag for manual review, hold canary expansion
  channel: #ddre-alerts (warning)

- name: Validation Erosion
  condition: validation_pass_rate < 0.95
  action: Review failing corners, update tuning config if needed
  channel: #ddre-alerts (warning)

- name: Corner Count Shift
  condition: abs(corner_count - baseline_corner_count) / baseline_corner_count > 0.05
  action: Diff corner lists, check for new FPs or missing corners
  channel: #ddre-alerts (warning)
```

### Info — Log Only
```yaml
- name: New Corpus Error
  condition: corpus_error_count > previous_corpus_error_count
  action: Log corrupt file path, add to known-bad list
  channel: #ddre-telemetry (info)

- name: Resolution Anomaly
  condition: resolution_km_per_sample > 0.1
  action: Log — may indicate low-fidelity OLAP file
  channel: #ddre-telemetry (info)
```

---

## 4. Dashboard Layout (Suggested Panels)

```
┌─────────────────────────────────────────────────────┐
│  F1 Score (gauge)  │  Precision (gauge)  │ Recall   │
│  [0 ── 0.85 ── 1] │  [0 ── 0.90 ── 1]  │ (gauge)  │
├────────────────────┼─────────────────────┼──────────┤
│  P95 Latency (ts)  │  Corner Count (ts)  │ Errors   │
│  [line chart]      │  [bar chart]        │ (stat)   │
├────────────────────┴─────────────────────┴──────────┤
│  Validation Pass Rate (time series, 7-day window)   │
├─────────────────────────────────────────────────────┤
│  Determinism Rate (stat, binary green/red)          │
├─────────────────────────────────────────────────────┤
│  Recent Runs Table (last 14 nightly runs)           │
│  Columns: date, version, f1, P, R, corners, p95,   │
│           validation%, determinism%, errors, status  │
└─────────────────────────────────────────────────────┘
```

---

## 5. Data Source

All metrics are emitted by:
- **F1 baseline test**: `tests/corner-detection/f1-baseline-test.cjs` → `tests/reports/f1-report.json`
- **Regression corpus**: `tests/corner-detection/regression-corpus.cjs` → `tests/reports/regression-report.json`
- **Nightly CI**: `.github/workflows/corner-detection-nightly.yml` uploads both as artifacts

### JSON Ingestion Example
```json
{
  "timestamp": "2025-01-15T03:15:00Z",
  "detector_version": "1.0.0-sprint1",
  "f1_score": 1.000,
  "precision": 1.000,
  "recall": 1.000,
  "corner_count": 1066,
  "validation_pass_rate": 0.9878,
  "determinism_rate": 1.000,
  "p95_latency_ms": 1.6,
  "median_latency_ms": 0.4,
  "corpus_error_count": 2,
  "corpus_file_count": 62
}
```

---

*Schema version: 1.0 — aligned with corner-detector v1.0.0-sprint1*

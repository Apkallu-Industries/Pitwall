# Corner Labeling Checklist & UI Spec

> Ground truth creation guide for corner-detection F1 scoring.
> Goal: build a labeled dataset of 50+ corners across 3+ tracks within Sprint 2.

---

## Part 1: Labeling Checklist

### Pre-Labeling Setup
- [ ] Select OLAP file from corpus (prefer clean files — avoid known corrupt: nurburgring gpshort, nurburgring nordschleife)
- [ ] Run detector on the file to get candidate corners: `node test-corner-detection-minimal.cjs <file>`
- [ ] Open track map reference (iRacing track guide, Google Maps satellite, or RacingCircuits.info)
- [ ] Note track distance from session metadata (used to convert km ↔ position%)

### Per-Corner Labeling Steps
1. **Identify the corner** — Match detector output `trackPositionKm` to track map. Name it (e.g., "T1", "Oak Tree", "Bus Stop").
2. **Mark entry position** — km where braking begins or steering initiates turn-in.
3. **Mark apex position** — km of minimum speed or tightest radius.
4. **Mark exit position** — km where car is fully unwound and accelerating.
5. **Classify corner type** — One of: `HAIRPIN`, `CHICANE`, `FAST_SWEEP`, `MEDIUM`, `SLOW`, `COMPLEX`, `KINK`.
6. **Assess difficulty** — `easy` (obvious, high confidence), `medium` (clear but requires judgment), `hard` (ambiguous, debatable).
7. **Flag any detector disagreement** — If detector missed this corner (FN) or produced a false positive (FP) nearby.

### Quality Checks
- [ ] Every labeled corner has entry/apex/exit positions within track distance bounds
- [ ] No two labeled corners overlap (entry of N+1 > exit of N)
- [ ] Corner names are consistent with track's official naming
- [ ] At least 2 labelers agree on each corner for tracks in the validation set
- [ ] FP exclusion zones are marked for known non-corners (pit lane, pace lap artifacts)

### Label File Format
Save as `tests/fixtures/<track>-labeled-baseline.json`:
```json
{
  "track": "virginia international raceway full",
  "trackDistanceKm": 5.262,
  "olapFile": "virginia international raceway full_porsche 911 gt3 r_2025-01-10.olap",
  "labeledBy": "dany",
  "labeledAt": "2025-01-15T12:00:00Z",
  "labelVersion": "1.0",
  "corners": [
    {
      "name": "T1 - Oak Tree",
      "cornerNumber": 1,
      "trackPositionKm": 0.42,
      "entryKm": 0.38,
      "apexKm": 0.42,
      "exitKm": 0.48,
      "cornerType": "MEDIUM",
      "difficulty": "easy",
      "notes": ""
    }
  ],
  "falsePositiveZones": [
    {
      "name": "Pit lane entry",
      "startKm": 4.90,
      "endKm": 5.10,
      "reason": "Pit lane decel sometimes triggers false corner"
    }
  ],
  "matchToleranceKm": 0.25
}
```

### Labeling Priority Queue
| Priority | Track | File Count | Why |
|----------|-------|-----------|-----|
| 1 | VIR Full | 1 | Existing baseline — validate & extend |
| 2 | Spa-Francorchamps | 3 | Long track, many corner types |
| 3 | Suzuka | 2 | Mix of fast sweeps + chicane (S-curves) |
| 4 | Charlotte Oval | 1 | Edge case — oval, minimal corners |
| 5 | Nürburgring GP | 2 | Medium-length, known validation edge cases |

---

## Part 2: Tiny Labeling UI Spec

### Purpose
A minimal web UI for reviewing detector output against a track map and marking ground truth. **NOT** a full annotation platform — just enough to speed up the labeling sprint.

### Architecture
- **Single HTML page** — no framework, inline JS + CSS
- **Input**: Load OLAP file → run detector → display results
- **Output**: Export labeled JSON in the format above

### Components

```
┌─────────────────────────────────────────────────────────┐
│  [Load OLAP]  [Run Detector]  [Export Labels]           │
├───────────────────────────┬─────────────────────────────┤
│                           │  Corner List (scrollable)   │
│   Track Position Strip    │  ┌─────────────────────┐   │
│   (horizontal bar,        │  │ ☑ T1 @ 0.42km  MED  │   │
│    0 → trackDistanceKm)   │  │ ☑ T2 @ 0.89km  SLOW │   │
│                           │  │ ☐ T3 @ 1.23km  FAST │   │
│   ● = detected corner     │  │ ★ [Add Manual]      │   │
│   ▲ = labeled corner      │  └─────────────────────┘   │
│   ✕ = FP exclusion zone   │                             │
│                           │  Selected Corner Editor     │
├───────────────────────────┤  ┌─────────────────────┐   │
│  Speed Trace (sparkline)  │  │ Name: [T1 - Oak Tr] │   │
│  Brake Trace (sparkline)  │  │ Entry: [0.38] km    │   │
│  Curvature (sparkline)    │  │ Apex:  [0.42] km    │   │
│                           │  │ Exit:  [0.48] km    │   │
│                           │  │ Type: [MEDIUM ▼]    │   │
│                           │  │ Diff: [easy ▼]      │   │
│                           │  │ Notes: [________]   │   │
│                           │  │ [✓ Confirm] [✕ FP]  │   │
│                           │  └─────────────────────┘   │
└───────────────────────────┴─────────────────────────────┘
```

### Interactions
| Action | Behavior |
|--------|----------|
| Click on track strip | Select nearest corner or add manual corner |
| Check/uncheck corner | Toggle corner as TP (confirmed) or FP |
| [Add Manual] | Create new labeled corner not found by detector |
| [✓ Confirm] | Mark corner as labeled ground truth |
| [✕ FP] | Move corner to falsePositiveZones |
| [Export Labels] | Download JSON in label file format |
| Hover corner | Highlight on track strip + show speed/brake/curvature at that position |

### Data Flow
```
OLAP File → loadOLAPFile() → detectCorners() → Corner Timelines
                                                      ↓
                                              Display in UI
                                                      ↓
                                         Human review & edits
                                                      ↓
                                         Export labeled JSON
                                                      ↓
                                    tests/fixtures/<track>-labeled-baseline.json
```

### Implementation Notes
- Sprint 2 deliverable — not blocking Sprint 1 ship
- Can be served via `npx serve` or embedded in Electron dev tools
- Telemetry traces from loadOLAPFile provide speed, brake, heading arrays
- Curvature derived from heading differences (already computed in detector)
- Track strip is a simple SVG or Canvas bar — no actual map geometry needed
- Keep under 500 lines total (HTML + JS + CSS)

---

*Checklist version: 1.0 — aligned with F1 baseline test format*

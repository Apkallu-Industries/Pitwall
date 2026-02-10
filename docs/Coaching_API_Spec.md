# Coaching API Specification — Corner Detection Hooks

**Version**: 1.0.0  
**Status**: Draft — Sprint 1 companion  
**Consumers**: Pit Chief Agent, Voice Coach, CornerAnalyticsPanel

---

## Overview

The Coaching Hooks API extracts actionable driving insights from Corner Timeline
Contract objects and exposes them as simple JSON structures that voice coach and
UI components can consume without understanding the full timeline schema.

```
Corner Timeline (24 metrics + 20-dim fingerprint)
         │
         ▼
   coaching-hooks.cjs
         │
         ├── brakePoint { trackPos, distance, entrySpeed, targetSpeed, style }
         ├── apex       { trackPos, speed, offset, lineOptimality, type }
         ├── exit       { trackPos, exitSpeed, recovery, priority, style }
         └── quickTip   "Corner 3: Try trail braking deeper into the turn."
```

---

## API Functions

### `extractCoachingHooks(corners, options)`

Primary entry point. Returns top-N coaching hooks sorted by coaching value.

```javascript
const { extractCoachingHooks } = require('./coaching-hooks.cjs');

const hooks = extractCoachingHooks(cornerTimelines, {
  topN: 5,            // Return top 5 most coachable corners
  minImportance: 1.0, // Skip corners with importance < 1.0
  minConfidence: 0.5  // Skip corners with phase confidence < 0.5
});
```

### `generateCoachingSummary(corners, sessionInfo)`

Full coaching payload for a session — includes top corners, focus areas,
strengths, and aggregate statistics.

```javascript
const { generateCoachingSummary } = require('./coaching-hooks.cjs');

const summary = generateCoachingSummary(corners, {
  track: 'virginia 2022 full',
  car: 'porsche992rgt3',
  sessionType: 'practice'
});
```

---

## Response Schema

### CoachingHook

```json
{
  "cornerNumber": 3,
  "cornerType": "HAIRPIN",
  "importance": 199.1,
  "coachingValue": 508.7,
  "confidenceScore": 0.85,

  "brakePoint": {
    "trackPositionKm": 2.069,
    "distanceM": 137,
    "entrySpeedKph": 400,
    "targetSpeedKph": 0,
    "speedReductionKph": 400,
    "brakingForce": 0.80,
    "brakingStyle": "moderate",
    "trailBrakingDepth": 0.10,
    "hasTrailBraking": false,
    "efficiency": 1.00
  },

  "apex": {
    "trackPositionKm": 2.186,
    "speedKph": 0,
    "minSpeedKph": 0,
    "lateralOffsetM": 0.05,
    "lineOptimality": 0.99,
    "apexType": "late_apex",
    "offsetDirection": "on_line",
    "confidence": 0.85
  },

  "exit": {
    "trackPositionKm": 8.358,
    "exitSpeedKph": 0,
    "speedRecoveryKph": 0,
    "speedRecoveryPct": 0.0,
    "exitPriority": 0.00,
    "exitStyle": "entry_focused",
    "energyLossKJ": 6.2,
    "timeOptimality": 0.82
  },

  "quickTip": "Corner 3: Try trail braking deeper into the turn. Currently releasing brakes too early."
}
```

### CoachingSummary

```json
{
  "version": "1.0.0",
  "detectorVersion": "1.0.0-sprint1",
  "timestamp": "2026-02-09T22:00:00.000Z",
  "session": {
    "track": "virginia 2022 full",
    "car": "porsche992rgt3",
    "type": "practice"
  },
  "topCorners": [ /* Array of CoachingHook objects */ ],
  "focusAreas": [
    {
      "cornerNumber": 3,
      "issue": "Corner 3: Try trail braking deeper into the turn.",
      "priority": "high"
    }
  ],
  "strengths": [
    {
      "cornerNumber": 1,
      "note": "Good execution at corner 1 — geometric apex, balanced exit."
    }
  ],
  "summary": {
    "cornersAnalyzed": 10,
    "cornersCoachable": 5,
    "avgLineOptimality": 0.85,
    "avgTimeOptimality": 0.82
  }
}
```

---

## Voice Coach Integration

The `quickTip` field is designed for direct text-to-speech delivery:

```javascript
// In voice-coach.cjs
const hooks = extractCoachingHooks(corners, { topN: 3 });
for (const hook of hooks) {
  await tts.speak(hook.quickTip);
  await tts.pause(2000); // 2s between tips
}
```

**Tip generation rules:**
- One sentence maximum
- Uses corner number (not name — names vary by source)
- Prioritizes actionable advice (brake point, line, exit speed)
- Falls back to descriptive if no clear improvement path

---

## UI Integration (CornerAnalyticsPanel)

```jsx
// In CornerAnalyticsPanel.jsx
const summary = generateCoachingSummary(corners, sessionInfo);

return (
  <div>
    <h3>Focus Areas</h3>
    {summary.focusAreas.map(f => (
      <FocusCard key={f.cornerNumber} priority={f.priority}>
        {f.issue}
      </FocusCard>
    ))}
    <h3>Top Corners</h3>
    {summary.topCorners.map(h => (
      <CornerCard
        key={h.cornerNumber}
        brakePoint={h.brakePoint}
        apex={h.apex}
        exit={h.exit}
      />
    ))}
  </div>
);
```

---

## Sprint 2 Extensions

| Feature | Field | Description |
|---------|-------|-------------|
| Trail braking depth | `brakePoint.trailBrakingProfile` | Per-sample brake pressure through corner |
| Racing line delta | `apex.lineVsReference` | Offset from computed ideal line |
| Consistency score | `exit.consistencyAcrossLaps` | Std dev of exit speed over N laps |
| Improvement estimate | `coaching.estimatedTimeSaveMs` | How much time a correction would save |
| Reference comparison | `coaching.referenceLap` | Compare to best lap or alien lap |

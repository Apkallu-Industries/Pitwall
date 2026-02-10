# Living Pitwall - Event Matrix Architecture

> ⚠️ **DEPRECATED** - This document has been superseded by [Pit_Chief_Architecture.md](Pit_Chief_Architecture.md)

---

> **"When I have a problem, I don't want to talk to the monkey. I want to talk to the organ grinder."**

This document describes the v2 architecture for the **Pit Chief** system (formerly "Radio Engineer"), built from the comprehensive event → intent matrix.

## Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────┐
│                          TELEMETRY FEED                             │
│    (gaps, tyres, fuel, pace, weather, incidents, driver state)      │
└─────────────────────────────────┬───────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     PIT CHIEF MATRIX ENGINE                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                 │
│  │ 10 Event    │  │  Silence    │  │   Intent    │                 │
│  │ Categories  │──│   Rules     │──│   Styles    │                 │
│  └─────────────┘  └─────────────┘  └─────────────┘                 │
│         │                │                │                         │
│         ▼                ▼                ▼                         │
│   [Events]        [Speak/Silent]   [Tone/Cadence]                   │
└─────────────────────────────────┬───────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     LLM (1-4B Model)                                │
│              Style-aware prompt → Natural phrasing                  │
└─────────────────────────────────┬───────────────────────────────────┘
                                  │
                                  ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      11Labs TTS                                     │
│              Adrian Newey Voice (The Organ Grinder)                 │
└─────────────────────────────────────────────────────────────────────┘
```

## Files

| File | Purpose |
|------|---------|

| `shared/config/pit-chief-matrix.json` | The complete event taxonomy (60+ events, 10 categories, silence rules, intent styles) |
| `backend/services/EventMatrixEngine.cjs` | Event detection, silence rules, and prompt generation |
| `backend/services/PitChiefAgent.cjs` | The Organ Grinder brain - Matrix-driven event handling |

## Event Categories (10)

### 1. Driver State Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `calm` | stable laps, no spikes | `maintain_rhythm` |
| `focused` | improving deltas | `reinforce_focus` |
| `overdriving` | lockups, slides, big deltas | `calm_down` |
| `tilt` | swearing, tone shift | `emotional_reset` |
| `fatigue` | long stint, rising mistakes | `mental_refresh` |
| `lost_concentration` | no cars in sight | `re_engage` |

### 2. Tyre Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `cold_tyres` | temps < 70°C | `warm_them` |
| `hot_tyres` | temps > 110°C | `protect_them` |
| `uneven_temps` | big O/M/I spread | `balance_inputs` |
| `rear_overheating` | rears > fronts | `smooth_exits` |
| `front_overheating` | fronts > rears | `brake_earlier` |
| `wear_spike` | sudden drop | `tyre_management` |
| `optimal_window` | temps stable | `push_now` |

### 3. Fuel & Strategy Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `fuel_safe` | estLaps > lapsToGo + margin | `push` |
| `fuel_tight` | estLaps < lapsToGo | `lift_and_coast` |
| `fuel_critical` | estLaps < lapsToGo - 1 | `emergency_save` |
| `pit_window_open` | strategy model | `pit_soon` |
| `undercut_opportunity` | car ahead pits | `push_hard` |
| `overcut_opportunity` | you stay out | `maintain_pace` |
| `safety_car` | yellow flag | `pit_decision` |

### 4. Gap & Traffic Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `closing_on_ahead` | delta decreasing | `attack` |
| `being_closed_on` | delta decreasing behind | `defend` |
| `stable_gaps` | no change | `maintain` |
| `traffic_ahead` | slower car | `prepare_overtake` |
| `traffic_behind` | faster car | `let_by_or_defend` |
| `blue_flag` | faster class | `yield_safely` |
| `lapped_car_ahead` | slower class | `overtake_clean` |
| `pack_forming` | multiple cars | `situational_awareness` |

### 5. Lap Time & Pace Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `personal_best` | new PB | `praise` |
| `improving` | deltas trending down | `encourage` |
| `dropping_pace` | deltas trending up | `diagnose` |
| `inconsistent` | high variance | `stabilise` |
| `sector_weakness` | repeated slow sector | `focus_sector` |
| `sector_strength` | repeated fast sector | `reinforce_strength` |

### 6. Track & Weather Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `clear_day` | high grip | `early_push` |
| `cloudy` | slow warmup | `build_gradually` |
| `hot_track` | high temps | `protect_tyres` |
| `wet_track` | wetness > 0.2 | `caution` |
| `drying_track` | wetness decreasing | `push_when_ready` |
| `rubbered_in` | grip increasing | `maximise_exits` |
| `green_track` | low grip | `caution_first_laps` |

### 7. Session Type Events

| Session | Intent |
|---------|--------|

| `practice` | `experiment` |
| `qualifying` | `maximise_single_lap` |
| `race` | `long_game` |
| `out_lap` | `warmup` |
| `in_lap` | `cool_down` |
| `formation_lap` | `prep_start` |
| `restart` | `defend_or_attack` |

### 8. Car Condition Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `damage` | aero/steering issues | `adapt_driving` |
| `brake_fade` | temp spikes | `brake_management` |
| `lockups` | repeated | `brake_modulation` |
| `oversteer` | telemetry | `stabilise_rear` |
| `understeer` | telemetry | `stabilise_front` |

### 9. Critical Events

| Event | Trigger | Intent |
|-------|---------|--------|

| `spin` | yaw spike | `recover` |
| `off_track` | incident | `reset` |
| `crash` | contact | `assess_damage` |
| `penalty` | black flag | `serve_penalty` |
| `unsafe_rejoin` | traffic | `caution` |

## Silence Rules

The pitwall **should NOT speak** when:

| Rule | Reason |
|------|--------|

| Nothing happening | Silence is part of immersion |
| In braking zone | Driver needs full concentration |
| Mid-battle (gap < 1s) | Combat requires focus |
| Driver ranting | Let driver vent, then reset |
| Mid-overtake | Maximum concentration required |
| Cooldown active | Prevent spam (15s minimum) |

## Intent → Radio Style Mapping

Each intent maps to a specific style that controls the LLM's tone:

| Intent | Tone | Cadence | Mood | Max Words |
|--------|------|---------|------|-----------|

| `calm_down` | soft | steady | grounding | 15 |
| `attack` | sharp | quick | motivating | 12 |
| `defend` | alert | concise | focused | 10 |
| `push` | confident | energising | encouraging | 12 |
| `tyre_management` | technical | measured | analytical | 18 |
| `emotional_reset` | calm | slow | reassuring | 15 |
| `praise` | warm | brief | positive | 8 |
| `diagnose` | analytical | measured | neutral | 20 |

## Engineer Persona

**Style**: Adrian Newey meets calm British racing engineer

**Traits**:

- Never repeats exact phrasing
- Technical but accessible
- Calm under pressure
- Concise - every word matters
- Supportive without being patronising
- Strategic thinker
- Adapts tone to situation

**Forbidden Phrases**:

- "As your race engineer"
- "I recommend"
- "Please"
- "You should"
- "Consider"
- "Perhaps"
- "Maybe"

## Usage

The system automatically:

1. **Collects telemetry** → Updates internal state
2. **Runs event detection** → Checks all 10 categories
3. **Applies silence rules** → Determines if we should speak
4. **Selects highest priority event** → One message per lap (unless critical)
5. **Generates style-aware prompt** → Tone/cadence from intent mapping
6. **Calls LLM** → Gets natural phrasing (1-4B model)
7. **Delivers via TTS** → 11Labs Adrian Newey voice

## What This Achieves

- ✅ **Zero repetition** - LLM generates fresh phrasing
- ✅ **Zero scripts** - Event-driven, not pre-written
- ✅ **Zero canned lines** - Every response is contextual
- ✅ **Infinite variation** - Same intent, different words
- ✅ **Perfect immersion** - Silence when needed, speech when relevant
- ✅ **Structured chaos** - Predictable types, unpredictable delivery

---

***"You don't want AI overlays. You want a race engineer in your ear."***

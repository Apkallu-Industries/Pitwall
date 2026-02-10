# PMR Complete Setup Parameters Reference

## Overview
PMR (Project Motor Racing) supports **150+ adjustable parameters** for race car setup. This document provides the complete schema for AI setup generation.

## Adjustable Parameters by Category

### 🛞 Tires (Per Corner: FL, FR, RL, RR)
- `{corner}-tire-pressure` - Tire pressure in Pascals (convert from PSI: PSI × 6894.76)
- `{corner}-tire-choice` - Tire compound selection (-1 = default)

### 🔧 Suspension (Per Corner: FL, FR, RL, RR)

#### Geometry
- `{corner}-camber` - Camber angle in degrees (negative = top tilted in)
- `{corner}-toe` - Toe angle in degrees (positive = toe out for front, toe in for rear)
- `{corner}-caster` - Caster angle (front only: FL, FR)
- `{corner}-caster-adjuster` - Caster adjustment offset
- `{corner}-kpi-adjuster` - KPI (King Pin Inclination) adjuster

#### Springs
- `{corner}-spring-rate` - Spring rate in N/m (convert from kgf/mm: kgf/mm × 9806.65)
- `{corner}-spring-platform` - Spring platform height in meters

#### Dampers (Shocks)
- `{corner}-slow-bump` - Low-speed compression damping in N/m/s
- `{corner}-fast-bump` - High-speed compression damping in N/m/s
- `{corner}-slow-rebound` - Low-speed rebound damping in N/m/s
- `{corner}-fast-rebound` - High-speed rebound damping in N/m/s

#### Bumpstops
- `{corner}-bumpstop-size` - Bumpstop size/gap in meters
- `{corner}-bumpstop-stiffness` - Bumpstop stiffness in N/m

### 🎚️ Anti-Roll Bars (ARBs)
- `F-antirollbar` - Front ARB stiffness in N/m
- `R-antirollbar` - Rear ARB stiffness in N/m

### ✈️ Aerodynamics
- `R-wing-angle` - Rear wing angle (higher = more downforce)
- `FW-downforce-scale` - Front wing downforce multiplier (0.0-2.0)
- `RW-downforce-scale` - Rear wing downforce multiplier (0.0-2.0)
- `aero-front-stream-x` - Front aero stream X position
- `aero-front-stream-y` - Front aero stream Y position
- `aero-front-stream-z` - Front aero stream Z position

### ⚙️ Differential
- `diff-preload` - Preload torque in Nm
- `diff-ramp-power` - Power ramp angle (percentage 0-100)
- `diff-ramp-coast` - Coast ramp angle (percentage 0-100)
- `diff-clutches` - Number of clutch plates

### 🛑 Brakes
- `brake-bias` - Brake balance front/rear (0.0-1.0, where 0.61 = 61% front)
- `brake-pressure` - Brake pressure multiplier (0.0-1.0)
- `brake` - Brake input (0.0-1.0)

#### Per-Corner Brake Input
- `input-FL:brake` - Front-left brake input override
- `input-FR:brake` - Front-right brake input override
- `input-RL:brake` - Rear-left brake input override
- `input-RR:brake` - Rear-right brake input override

### 🔄 Transmission
- `final-drive` - Final drive ratio (integer gear number)
- `gear-install-gearbox-1` - 1st gear ratio
- `gear-install-gearbox-2` - 2nd gear ratio
- `gear-install-gearbox-3` - 3rd gear ratio
- `gear-install-gearbox-4` - 4th gear ratio
- `gear-install-gearbox-5` - 5th gear ratio
- `gear-install-gearbox-6` - 6th gear ratio
- `gear-install-gearbox-R` - Reverse gear ratio
- `gear-install-gearbox-N` - Neutral position

### 🎮 Electronics
- `tractionControl` - Traction control level (0 = off)
- `abs` - ABS level (0 = off)

### ⛽ Fuel
- `fuelLevel` - Current fuel load in liters
- `ice-fuel-capacity` - Total fuel tank capacity in liters
- `ice-fuel-remaining` - Remaining fuel in liters

### 🎛️ Force Feedback (FFB) - Preserved from template
- `ffb-rack-stiffness` - Steering rack stiffness
- `ffb-tierod-stiffness` - Tie rod stiffness
- `ffb-tierod-damping` - Tie rod damping
- `ffb-base-rack` - Base rack force
- `ffb-smoothing` - FFB smoothing factor
- `ffb-brake-boost` - Brake force feedback boost
- `ffb-deep-gain` - Deep force gain
- `ffb-eq-level-md` - EQ level medium
- `ffb-eq-level-hi` - EQ level high
- `ffb-eq-level-lo` - EQ level low
- `ffb-eq-freq-md_hi` - EQ frequency medium-high
- `ffb-eq-freq-lo_md` - EQ frequency low-medium
- `ffb-eq-hi-d` - EQ high damping
- `ffb-eq-hi-k` - EQ high stiffness
- `ffb-friction-boost` - Friction boost
- `ffb-load-boost` - Load boost
- `ffb-low-force-boost` - Low force boost
- `ffb-Mz-boost` - Self-aligning torque boost
- `ffb-detail-boost` - Detail boost
- `ffb-safety-smoothing` - Safety smoothing
- `ffb-bbw-F:d:rps` - Brake-by-wire force

### 🎮 Input & Control
- `steering` - Steering input (-1.0 to 1.0)
- `input-gear` - Gear input
- `input-raw-throttle` - Raw throttle input
- `rack-steering-rate` - Steering rack rate
- `tweak-rack-stop` - Rack stop adjustment
- `legacy-throttle` - Legacy throttle mode
- `legacy-clutch` - Legacy clutch mode

### 🌡️ Game State (Read-only, preserved from session)
- `game-{corner}-air-temperature` - Ambient air temp in Kelvin
- `game-{corner}-tread-temperature` - Tire tread temp in Kelvin
- `game-{corner}-carcass-temperature` - Tire carcass temp in Kelvin
- `game-{corner}-tread-wear` - Tire tread wear (0-1)
- `game-{corner}-tread-L-wear` - Left tread wear
- `game-{corner}-tread-C-wear` - Center tread wear
- `game-{corner}-tread-R-wear` - Right tread wear

### 🏁 Session State
- `scoring-lap-proportion` - Current lap progress (0-1)
- `starter-floor-rpm` - Starter minimum RPM
- `starter-idle` - Idle RPM
- `starter-torque` - Starter motor torque
- `restitution-base` - Collision restitution base
- `restitution-angular` - Angular restitution
- `tweaker-brake-drag-speed` - Brake drag speed tweak

## AI Setup Generation Guidelines

### What to Include in Recommendations

**ALWAYS recommend adjustments for:**
1. ✅ **All 4 corners of dampers** (slow-bump, fast-bump, slow-rebound, fast-rebound)
2. ✅ **All 4 corners of springs** (spring-rate)
3. ✅ **All 4 corners of geometry** (camber, toe)
4. ✅ **All 4 corners of tire pressure**
5. ✅ **Both ARBs** (front and rear)
6. ✅ **Differential** (preload, power, coast)
7. ✅ **Brakes** (bias, pressure)
8. ✅ **Aero** (wing angles, downforce scales)
9. ✅ **Bumpstops** (size and stiffness per corner)

**DO NOT say "null" or "not available" for:**
- Dampers (all 4 corners have full adjustment)
- Springs (all 4 corners)
- Bumpstops (all 4 corners)
- Any standard race car parameter

### Example AI Output Format

```json
{
  "variant": "balanced",
  "suspension": {
    "springs": {
      "front": "135 kgf/mm",
      "rear": "155 kgf/mm"
    },
    "arbs": {
      "front": "-2 clicks",
      "rear": "+1 click"
    },
    "camber": {
      "front": "-1.2°",
      "rear": "-1.3°"
    },
    "toe": {
      "front": "0.10° out",
      "rear": "-0.04° in"
    }
  },
  "dampers": {
    "slowBump": {
      "front": "16000 N/m/s",
      "rear": "16000 N/m/s"
    },
    "fastBump": {
      "front": "7500 N/m/s",
      "rear": "7000 N/m/s"
    },
    "slowRebound": {
      "front": "16000 N/m/s",
      "rear": "15000 N/m/s"
    },
    "fastRebound": {
      "front": "8000 N/m/s",
      "rear": "8000 N/m/s"
    }
  },
  "bumpstops": {
    "size": {
      "frontLeft": "0.010 m",
      "frontRight": "0.010 m",
      "rearLeft": "0.015 m",
      "rearRight": "0.015 m"
    },
    "stiffness": {
      "front": "300000 N/m",
      "rear": "200000 N/m"
    }
  }
}
```

## Common Mistakes to Avoid

❌ **DON'T** say "only rear shocks adjustable" - ALL 4 corners have full damper adjustment
❌ **DON'T** return null for standard parameters - PMR is a full race sim
❌ **DON'T** skip bumpstop recommendations - they're critical for ride height control
❌ **DON'T** forget per-corner adjustments - each corner is independently adjustable

✅ **DO** provide comprehensive recommendations for all adjustable parameters
✅ **DO** explain the reasoning for each change
✅ **DO** consider the interaction between springs, dampers, and ARBs
✅ **DO** account for track characteristics (high-speed vs technical)

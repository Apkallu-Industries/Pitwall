# AXIS Contract (AC Evo) — DDRE ↔ MoTeC i2 Workspace

This document defines the **minimum viable telemetry contract** required to load DDRE-exported sessions into the bundled MoTeC i2 workspace at `AC_Evo/AXIS_Workspace/` ("AXIS").

It is written from *evidence in this repo*, not guesswork:

- `AC_Evo/AXIS_Workspace/Channels/Mappings.xml` (currently empty placeholder)
- `AC_Evo/AXIS_Workspace/Channels/Details.xml` (custom session details)
- `AC_Evo/AXIS_Workspace/Channels/Aliases.xml` (alias layer)
- `AC_Evo/AXIS_Workspace/Internal Maths.xml` (MoTeC plugins and their inputs/outputs)
- `AC_Evo/AXIS_Workspace/Maths/*.xml` (Manic + MoTeC + User maths)

If a channel is in the **Required** list below, the exporter must provide it (directly or via explicit derivation rules described here). If a channel is **Optional**, the exporter may omit it and AXIS must degrade gracefully.

---

## 📦 A → B → C: where this contract sits

- **A: i2-loadable artifact**
  - A single session export that MoTeC i2 can open.
  - Must include channels/units below and enough metadata to resolve laps and track distance.
- **B: DDRE session bundle**
  - DDRE’s canonical on-disk session format (raw + normalized + metadata).
  - Must be able to reproduce A deterministically.
- **C: UI integration**
  - DDRE UI reads B, renders summaries, deep links into A/AXIS.

This contract is primarily the contract for **A**, and secondarily defines what B must contain to build A.

---

## 1) Timebase & laps (required)

AXIS maths make heavy use of `range_change("Outings:Laps")` and `range_change("Outings:Laps:Track Sections:Default")` and expect a coherent notion of laps + lap distance.

### Required signals

| Channel | Unit | Notes |
| --- | ---: | --- |
| `Calc Outing Time` | `s` | Used widely in Manic maths (variance, suspension zeroing, section time). Must be monotonic within an outing. |
| `Calc Lap Time` | `s` | Used by variance maths. Must reset (or range-change) per lap. |
| `Corr Lap Dist` | `m` | Used in multiple maths (corner exit logic, lap distance constants, range-based stats). |
| `Corr Dist` | `m` | Used by `Manic Rake.xml` for section distance. |
| `Lap Distance` | (plugin output) | Produced by `MoTeC.CircuitMaths.1.3`. If you don’t run the plugin, you must provide an equivalent channel. |

### Contract rules

- `Calc Outing Time [s]` **must exist** even if raw capture has only session time; derive it as a monotonic timebase anchored at outing start.
- Laps must be representable to i2. If the exporter can’t emit native i2 lap markers, it must provide channels such that i2 can compute them (typically via `CircuitMaths`).
- `Corr Lap Dist [m]` and `Corr Dist [m]` are treated as canonical track-distance measures for this workspace.

---

## 2) Core dynamics (required)

### Required signals (core dynamics)

| Channel | Unit | Evidence |
| --- | ---: | --- |
| `Corr Speed` | `km/h` and/or `m/s` | Referenced throughout Manic maths, and aliased as `SPEED` in `Aliases.xml`. Also output of `CircuitMaths`. |
| `G Force Lat` | `m/s2` (normalized) | Used by Manic + MoTeC maths. Seen as both `m/s2` and `m/s/s` in scripts. |
| `G Force Long` | `m/s2` (normalized) | Used by grip, braking, and CircuitMaths params list. |

### Notes

- `MoTeC.CircuitMaths.1.3` is configured to compute `Corr Speed` and `Lap Distance` using wheel speeds and/or `GPS Speed`, and references `G Force Long`.
- If you provide `Corr Speed` directly, you may still run CircuitMaths for lap distance; but then your `Corr Speed` must match or you need to disable/adjust dependent maths.

---

## 3) Driver inputs (required)

### Required signals (driver inputs)

| Channel | Unit | Evidence |
| --- | ---: | --- |
| `Throttle Pos` | `%` | Aliased as `THROTTLE` and used widely (sections, smoothness, full throttle). |
| `Brake Pos` | `%` | Aliased as `BRAKE` and used widely (brake distance, phases, KPI). |
| `STEERANGLE` | `deg` | Required by `Manic.xml` and `Manic Oversteer And Understeer.xml`. |

### Optional but useful

| Channel | Unit | Notes |
| --- | ---: | --- |
| `Steered Angle` | `rad` | Referenced by `Maths/MoTeC.xml` for oversteer logic. If absent, keep that math inactive. |

---

## 4) Wheel & tyre (required)

### Required signals (wheel & tyre)

| Channel | Unit | Evidence |
| --- | ---: | --- |
| `Wheel Rot Speed FL` | `km/h` (also sometimes `m/s`) | Used in `Manic Tires.xml`. CircuitMaths speed candidates include wheel speeds. |
| `Wheel Rot Speed FR` | `km/h` (also sometimes `m/s`) | — |
| `Wheel Rot Speed RL` | `km/h` (also sometimes `m/s`) | — |
| `Wheel Rot Speed RR` | `km/h` (also sometimes `m/s`) | — |
| `Tyre Pressure FL` | `kPa` | Used throughout `Manic Tires.xml`. |
| `Tyre Pressure FR` | `kPa` | — |
| `Tyre Pressure RL` | `kPa` | — |
| `Tyre Pressure RR` | `kPa` | — |
| `Tyre Carcass Temp FL` | `C` | Used throughout `Manic Tires.xml`. |
| `Tyre Carcass Temp FR` | `C` | — |
| `Tyre Carcass Temp RL` | `C` | — |
| `Tyre Carcass Temp RR` | `C` | — |

### Contract rules (wheel & tyre)

- Wheel rotation speeds must be consistent in sign and scale.
- If wheel speeds are provided in `m/s`, exporter should also provide `km/h` or document a conversion layer.

---

## 5) Suspension (required for Manic Suspension + SuspensionMaths)

### Required signals (suspension)

| Channel | Unit | Evidence |
| --- | ---: | --- |
| `Susp Pos FL` | `mm` | Required by `MoTeC.SuspensionMaths.1.3` and Manic suspension maths. |
| `Susp Pos FR` | `mm` | — |
| `Susp Pos RL` | `mm` | — |
| `Susp Pos RR` | `mm` | — |
| `Damper Vel FL` | `mm/s` | Used by suspension-zeroing and damping bins. |
| `Damper Vel FR` | `mm/s` | — |
| `Damper Vel RL` | `mm/s` | — |
| `Damper Vel RR` | `mm/s` | — |

### Required details (session constants)

From `Channels/Details.xml`:

| Detail ID | Qty in Details.xml | Required by maths | Contract expectation |
| --- | ---: | ---: | --- |
| `Static Front Ride` | `m` | `mm` | Exporter must provide this detail, and **unit-normalize** to `mm` for AXIS maths. |
| `Static Rear Ride` | `m` | `mm` | Same. |
| `Front Ride Offset` | `m` | (not directly referenced in current maths reads) | Keep for completeness; normalize to `mm` if used. |
| `Rear Ride Offset` | `m` | (not directly referenced in current maths reads) | Same. |

### Required geometry channels

Manic suspension maths assume these exist as channels (not constants):

| Channel | Unit | Evidence |
| --- | ---: | --- |
| `Vehicle Wheelbase` | `mm` | Used by `Manic Suspension.xml` (pitch angle calculation). |
| `Front Track` | `mm` | Used by roll angle calculations. |
| `Rear Track` | `mm` | Used by roll angle calculations. |
| `Radian To Deg` | `deg` | Used as multiplier; may be a constant channel. |

> Note: Some Manic files also declare these as **MathConstants** in meters (e.g., `Vehicle Wheelbase = 2.645 m`). AXIS contract standardizes these as channels in **mm** because the suspension maths explicitly reference `[mm]`.

### Optional suspension-related status channels

These appear in `Manic Suspension.xml`:

- `BUMPSTOPUP_RIDE_LF` `[..]`
- `BUMPSTOPUP_RIDE_RF` `[..]`
- `BUMPSTOPUP_RIDE_LR` `[..]`
- `BUMPSTOPUP_RIDE_RR` `[..]`
- `BUMPSTOPDN_RIDE_LF` `[..]`
- `BUMPSTOP_FORCE_LF` `[..]`
- `BUMPSTOP_DAMP_LF` `[..]`
- `SUS_TRAVEL_LR` `[mm]`
- `SUS_TRAVEL_RR` `[mm]`

If absent, the bumpstop-related maths will yield invalid/empty outputs; suspension core still works.

---

## 6) Assists / status (recommended)

### Strongly recommended signals

| Channel | Unit | Evidence |
| --- | ---: | --- |
| `TC` | `[..]` | Used in `Manic.xml` and `Manic Tires.xml` (gating TC variants). |
| `ABS` | `[..]` | Used in `Manic.xml` (ABS gating, percentage calc). |

### Recommended drivetrain / engine

From `Manic.xml`:

| Channel | Unit | Notes |
| --- | ---: | --- |
| `Engine RPM` | `1/min` | Used for `RPMs TC`. |
| `GEAR` | `no` | Used for gear-change counting. |

### Recommended yaw / rotation

From `Manic.xml` / Manic oversteer files:

| Channel | Unit | Notes |
| --- | ---: | --- |
| `ROTY` | `deg/s` | Used for yaw-rate smoothness and attitude velocity. |

---

## 7) GPS (optional, explicitly modeled)

GPS is **optional** in the contract.

### GPS policy

- If the sim provides real GPS channels, pass them through.
- If GPS channels are absent, **do not synthesize fake latitude/longitude** to satisfy plugins.
- If GPS is absent, the exporter must note this state, and any workbooks/maths relying on GPS will be partially or fully inactive.

### Optional signals (if available)

These are referenced by `MoTeC.GPSMaths.1.0` plugin params:

| Channel | Unit | Notes |
| --- | ---: | --- |
| `GPS Latitude` | (deg) | Unit handling is i2/plugin-defined; keep as provided by sim. |
| `GPS Longitude` | (deg) | — |
| `GPS Speed` | (speed) | May feed CircuitMaths as candidate. |
| `GPS Heading` | (deg) | Referenced in params list. |
| `GPS Time` | (time) | Referenced in params list. |
| `GPS Date` | (date) | Referenced in params list. |
| `GPS Sats Used` | (count) | Referenced in params list. |

### Optional detail

- `Has GPS` (boolean detail). If present, the UI and/or analysis can reliably communicate capability.

### Future extension (explicitly non-baseline)

A future extension may provide a **track-relative XY coordinate system** derived from lap distance and a racing line / track map and map it into plugin substitutes.

This is **not** part of the baseline contract.

---

## 8) Aliases & naming conventions

From `Channels/Aliases.xml`:

- `SPEED` → `Corr Speed`
- `THROTTLE` → `Throttle Pos`
- `BRAKE` → `Brake Pos`

Exporters should emit canonical channel IDs (`Corr Speed`, `Throttle Pos`, `Brake Pos`) and allow aliases to remain a pure i2-side compatibility layer.

---

## 9) Mapping layer (required concept; currently missing file)

`Channels/Mappings.xml` exists but is empty in this repo snapshot.

### Contract position

- The contract **expects** a mapping layer from raw capture channel names → AXIS canonical names.
- That mapping may be:
  - generated at export time,
  - stored inside the DDRE session bundle,
  - or applied during i2 export.

### Non-negotiable behavior

- Mapping must be deterministic.
- Mapping must be recorded (provenance): you must be able to reconstruct *how* a raw channel became an AXIS channel.

---

## 10) Unit normalization rules

AXIS maths in this workspace contain mixed unit spellings and expectations.

### Canonical units (DDRE → AXIS)

Use these canonical units when exporting:

- Accelerations: `m/s2` (normalize any `m/s/s` occurrences to `m/s2`)
- Speed: provide `km/h` for `Corr Speed` (and optionally `m/s`)
- Distance: `m`
- Suspension travel: `mm`
- Damper velocity: `mm/s`
- Steering angle (raw input): `deg` (`STEERANGLE`)
- Throttle / brake: `%`
- Tyre pressure: `kPa`
- Tyre carcass temp: `C`

### Known unit hazards (must be handled)

- **Details.xml vs maths mismatch**: `Static Front Ride` and `Static Rear Ride` are declared as `Qty="m"` but referenced in maths as `[mm]`. Exporter must convert.
- **Mixed acceleration spellings**: `m/s2` and `m/s/s` appear. Exporter must normalize.

---

## 11) Failure modes & validation checks

### Required checks (export-time)

- **Missing required channels**: fail export (or produce an explicit “partial export” artifact).
- **Unit mismatch**: fail export unless an explicit conversion rule is applied.
- **Non-monotonic timebase** (`Calc Outing Time`): fail export.
- **Lap distance discontinuities**: warn/fail depending on severity.

### Expected degradations (allowed)

- Missing GPS → GPSMaths-derived outputs absent; GPS-dependent workbook visuals absent.
- Missing bumpstop channels → bumpstop-specific maths outputs invalid/empty.
- Missing `Steered Angle [rad]` → MoTeC oversteer math inactive.

---

## Appendix A: Evidence pointers (by file)

- `Internal Maths.xml`
  - `MoTeC.CircuitMaths.1.3` outputs: `Corr Speed`, `Lap Distance`
  - `MoTeC.SuspensionMaths.1.3` inputs: `Susp Pos FL/FR/RL/RR`
  - `MoTeC.GPSMaths.1.0` optional GPS channels list
- `Maths/Manic.xml`
  - `Calc Outing Time`, `Calc Lap Time`, `Corr Lap Dist`, `Corr Speed`, `Throttle Pos`, `Brake Pos`, `STEERANGLE`, `TC`, `ABS`, `GEAR`, `Engine RPM`, `ROTY`
- `Maths/Manic Tires.xml`
  - wheel rot speeds, tyre pressure/temp, TC gating
- `Maths/Manic Suspension.xml`
  - suspension positions/velocities, static ride details, wheelbase/track geometry channels, bumpstop channels

# Flag Mapping Schema

Flags are normalized into a **Cathedral flag schema** so Racecraft + Coaching can treat all sims the same.

## 1. Canonical Flag Schema

At `TelemetryFrame` level:

```javascript
flags: {
  onTrack: boolean,
  inPits: boolean,
  isReplay: boolean,

  greenFlag: boolean,
  yellowFlag: boolean,
  blueFlag: boolean,
  blackFlag: boolean,
  whiteFlag?: boolean,
  checkeredFlag?: boolean,
  meatballFlag?: boolean // mechanical issue
}
```

---

## 2. Mapping Contract

Each sim's raw flags/bitmasks must be mapped to these booleans in the **Normalizer**.

### 2.1 iRacing
- Straight mapping from their flag enum

### 2.2 PMR
- Bitmask → discrete booleans

### 2.3 Unknown Flags
If a sim doesn't support a flag, leave it `false`/`undefined` — **do not fake**.

---

## 3. Downstream Behavior

### 3.1 Racecraft
- Uses `yellow`/`blue` to adjust pressure and context

### 3.2 Coaching
- Uses flags to avoid giving "push" advice under yellow, etc.

### 3.3 Achievements
- May require "clean race under green"

**The key**: Once mapped, the rest of the Cathedral must not know or care which sim produced the flags.

---

## Consequences of Incorrect Mapping

Mapping PMR bitmasks incorrectly will break:
- Racecraft
- Session state
- Pit logic
- Achievement triggers
- Coaching warnings

**Flags are not cosmetic.**

# 🏛️ The Sovereign UI Contract

This contract defines the interface between raw simulator data and the Cathedral's high-fidelity UI widgets. Compliance ensures that each island functions autonomously while sharing a predictable data language for its own internal components.

## 1. The Sovereign UI Object (`widgetFrame`)

Each island's `Transformer` MUST output an object with the following top-level keys:

### `tyres`
A dictionary of 4 wheel objects (`LF`, `RF`, `LR`, `RR`).
```javascript
{
  temp: number (Celsius),
  pressure: number (PSI/Bar/Kpa - Sim Native),
  wear: number (0.0-1.0),
  slip: number (Sim Native),
  brakeTemp: number (Celsius),
  surfaceTemp: number (Celsius)
}
```

### `carState`
General vehicle dynamics and engine data.
```javascript
{
  speedKph: number,
  rpm: number,
  gear: number,
  maxRpm: number,
  fuel: number,
  tc: number/string,
  abs: number/string,
  map: number/string,
  bias: number/string
}
```

### `signals`
Driver inputs and control signals.
```javascript
{
  throttle: { pedal: number (0-100) },
  brake: { pedal: number (0-100) },
  clutch: { pedal: number (0-100) },
  steering: { angle: number (degrees) }
}
```

## 2. The Sovereign Session Object (`session` / `state`)

Provided by the native telemetry hook (`use*Telemetry`).

### `session`
Metadata about the current activity.
```javascript
{
  trackName: string,
  carName: string,
  sessionType: string,
  lapCount: number,
  bestLap: string
}
```

### `state`
The connection and lifecycle state.
```javascript
{
  isLoading: boolean,
  isConnected: boolean,
  sessionId: string|null
}
```

## 3. Implementation Rules

1. **Sim-Native Units**: While `speedKph` is standard for consistency, other values (pressure, slip) SHOULD remain sim-native to avoid precision loss.
2. **No Global Normalizers**: Never use `src/telemetry/telemetryMapper.cjs` within an island. Every transformation must be localized.
3. **Prop-Only Widgets**: UI widgets MUST NOT use hooks to fetch data. They MUST consume the `SovereignUIObject` via props.

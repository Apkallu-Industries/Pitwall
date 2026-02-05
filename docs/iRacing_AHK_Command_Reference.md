# iRacing AHK Automation Command Reference

> **Cathedral Law**: This document defines the structured command interface for AI-assisted pit strategy and in-car adjustments. Commands flow from LLM suggestion → Backend validation → AHK execution.

## Architecture Overview

```text
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   AI/LLM        │ ──► │   Backend       │ ──► │   AHK Sidecar   │
│   Suggestion    │     │   Validation    │     │   Execution     │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                               │
                               ▼
                        ┌─────────────────┐
                        │   iRacing       │
                        │   Black Box     │
                        └─────────────────┘
```

## Command Dispatch Format

All commands are dispatched via `window.electronAPI.automation.dispatch(command, params)`:

```javascript
const result = await window.electronAPI.automation.dispatch('SET_PIT_FUEL', { liters: 45 });
// Returns: { ok: true, source: 'AHK_SIDECAR' } or { ok: false, error: 'AHK_DISABLED' }
```

---

## Black Box Navigation Commands

### OPEN_BLACK_BOX

Open a specific black box page in iRacing.

| Parameter | Type             | Required | Description     |
|-----------|------------------|----------|-----------------|
| `page`    | string \| number | Yes      | Page identifier |

**Valid page values:**

| Value                 | Key | Description                 |
|-----------------------|-----|-----------------------------|
| `"tireinfo"` or `1`   | F1  | Tire temps, wear, pressures |
| `"tires"` or `2`      | F2  | Tire change settings        |
| `"fuel"` or `3`       | F3  | Fuel settings               |
| `"pitstop"` or `4`    | F4  | Pit-stop adjustments        |
| `"incar"` or `5`      | F5  | In-car adjustments          |
| `"graphics"` or `6`   | F6  | Graphics settings           |
| `"radio"` or `7`      | F7  | Radio channels              |
| `"weather"` or `8`    | F8  | Weather forecast            |
| `"timing"` or `9`     | F9  | Lap timing                  |
| `"standings"` or `10` | F10 | Race standings              |
| `"relative"` or `11`  | F11 | Relative positions          |

```javascript
await electronAPI.automation.dispatch('OPEN_BLACK_BOX', { page: 'fuel' });
await electronAPI.automation.dispatch('OPEN_BLACK_BOX', { page: 3 });
```

### CLOSE_BLACK_BOX

Close the currently open black box (sends Escape).

```javascript
await electronAPI.automation.dispatch('CLOSE_BLACK_BOX', {});
```

### BB_NAVIGATE

Navigate within the black box using arrow keys.

| Parameter   | Type   | Required | Description                            |
|-------------|--------|----------|----------------------------------------|
| `direction` | string | Yes      | `"up"`, `"down"`, `"left"`, `"right"`  |
| `steps`     | number | No       | Number of times to press (default: 1)  |

```javascript
await electronAPI.automation.dispatch('BB_NAVIGATE', { direction: 'down', steps: 3 });
```

### BB_ADJUST

Adjust a value in the black box (+ / - keys).

| Parameter   | Type   | Required | Description                            |
|-------------|--------|----------|----------------------------------------|
| `direction` | string | Yes      | `"up"` or `"+"` or `"down"` or `"-"`   |
| `steps`     | number | No       | Number of adjustments (default: 1)     |

```javascript
await electronAPI.automation.dispatch('BB_ADJUST', { direction: '+', steps: 2 });
```

### BB_SELECT

Select/confirm the current option (Enter key).

```javascript
await electronAPI.automation.dispatch('BB_SELECT', {});
```

### BB_TOGGLE

Toggle a checkbox or option (Space key).

```javascript
await electronAPI.automation.dispatch('BB_TOGGLE', {});
```

---

## Fuel Commands (F3 / Chat Macros)

### SET_PIT_FUEL

Set pit fuel amount via chat macro.

| Parameter | Type   | Required | Description           |
|-----------|--------|----------|-----------------------|
| `liters`  | number | Yes      | Fuel amount in liters |

```javascript
await electronAPI.automation.dispatch('SET_PIT_FUEL', { liters: 45 });
// Executes: #fuel 45
```

### SET_AUTO_FUEL

Toggle automatic fuel calculation.

| Parameter | Type    | Required | Description              |
|-----------|---------|----------|--------------------------|
| `enabled` | boolean | No       | Enable/disable auto-fuel |

```javascript
await electronAPI.automation.dispatch('SET_AUTO_FUEL', { enabled: true });
```

### CLEAR_PIT_COMMANDS

Clear all pit service requests.

```javascript
await electronAPI.automation.dispatch('CLEAR_PIT_COMMANDS', {});
// Executes: #clear all
```

---

## Tire Commands (F2 / Chat Macros)

### SET_PIT_TIRES

Set tire changes via chat macros.

| Parameter  | Type   | Required | Description                                        |
|------------|--------|----------|----------------------------------------------------|
| `location` | string | Yes      | `"all"`, `"none"`, `"lf"`, `"rf"`, `"lr"`, `"rr"`  |

```javascript
await electronAPI.automation.dispatch('SET_PIT_TIRES', { location: 'all' });
// Executes: #lf #rf #lr #rr (all four corners)
```

### CLEAR_TIRES

Clear all tire change requests.

```javascript
await electronAPI.automation.dispatch('CLEAR_TIRES', {});
// Executes: #clear tires
```

### SET_TIRE_PRESSURE

Set tire pressure for a specific corner.

| Parameter | Type   | Required | Description                     |
|-----------|--------|----------|---------------------------------|
| `corner`  | string | Yes      | `"lf"`, `"rf"`, `"lr"`, `"rr"`  |
| `psi`     | number | Yes      | Pressure in PSI                 |

```javascript
await electronAPI.automation.dispatch('SET_TIRE_PRESSURE', { corner: 'lf', psi: 26.5 });
```

### SET_COMPOUND

Set tire compound.

| Parameter  | Type   | Required | Description                                 |
|------------|--------|----------|---------------------------------------------|
| `compound` | string | Yes      | `"soft"`, `"medium"`, `"hard"`, `"wet"`     |

```javascript
await electronAPI.automation.dispatch('SET_COMPOUND', { compound: 'soft' });
```

---

## Pit-Stop Adjustments (F4)

These adjust settings that take effect at the next pit stop.

### SET_FRONT_ARB

Adjust front anti-roll bar.

| Parameter | Type   | Required | Description                        |
|-----------|--------|----------|------------------------------------|
| `setting` | number | Yes      | Target ARB setting (1-10 typically)|

```javascript
await electronAPI.automation.dispatch('SET_FRONT_ARB', { setting: 5 });
```

### SET_REAR_ARB

Adjust rear anti-roll bar.

| Parameter | Type   | Required | Description                        |
|-----------|--------|----------|------------------------------------|
| `setting` | number | Yes      | Target ARB setting (1-10 typically)|

```javascript
await electronAPI.automation.dispatch('SET_REAR_ARB', { setting: 6 });
```

### SET_REAR_WING

Adjust rear wing angle.

| Parameter | Type   | Required | Description       |
|-----------|--------|----------|-------------------|
| `angle`   | number | Yes      | Target wing angle |

```javascript
await electronAPI.automation.dispatch('SET_REAR_WING', { angle: 42 });
```

---

## In-Car Adjustments (F5)

These adjustments take effect immediately in the car.

### SET_BRAKE_BIAS

Adjust brake bias percentage.

| Parameter | Type   | Required | Description                |
|-----------|--------|----------|----------------------------|
| `percent` | number | Yes      | Brake bias % (e.g., 54.5)  |

```javascript
await electronAPI.automation.dispatch('SET_BRAKE_BIAS', { percent: 54.5 });
```

### SET_TC

Adjust traction control level.

| Parameter | Type   | Required | Description               |
|-----------|--------|----------|---------------------------|
| `level`   | number | Yes      | TC level (0-10 typically) |

```javascript
await electronAPI.automation.dispatch('SET_TC', { level: 3 });
```

### SET_THROTTLE_MAP

Adjust throttle map.

| Parameter | Type   | Required | Description         |
|-----------|--------|----------|---------------------|
| `map`     | number | Yes      | Throttle map number |

```javascript
await electronAPI.automation.dispatch('SET_THROTTLE_MAP', { map: 2 });
```

### SET_ABS

Adjust ABS level.

| Parameter | Type   | Required | Description                |
|-----------|--------|----------|----------------------------|
| `level`   | number | Yes      | ABS level (0-10 typically) |

```javascript
await electronAPI.automation.dispatch('SET_ABS', { level: 5 });
```

### SET_DISPLAY_PAGE

Change steering wheel display page.

| Parameter | Type   | Required | Description         |
|-----------|--------|----------|---------------------|
| `page`    | number | Yes      | Display page number |

```javascript
await electronAPI.automation.dispatch('SET_DISPLAY_PAGE', { page: 2 });
```

---

## Extra Commands

### SET_WINDSHIELD

Request windshield tearoff at pit stop.

| Parameter | Type    | Required | Description                     |
|-----------|---------|----------|---------------------------------|
| `tearoff` | boolean | No       | Request tearoff (default: true) |

```javascript
await electronAPI.automation.dispatch('SET_WINDSHIELD', { tearoff: true });
// Executes: #ws
```

### SET_FAST_REPAIR

Toggle fast repair request.

| Parameter | Type    | Required | Description         |
|-----------|---------|----------|---------------------|
| `enabled` | boolean | No       | Request fast repair |

```javascript
await electronAPI.automation.dispatch('SET_FAST_REPAIR', { enabled: true });
// Executes: #fr
```

### SET_RADIO_CHANNEL

Change radio channel.

| Parameter | Type   | Required | Description                                |
|-----------|--------|----------|--------------------------------------------|
| `channel` | string | Yes      | `"all"`, `"team"`, `"club"`, `"private"`   |

```javascript
await electronAPI.automation.dispatch('SET_RADIO_CHANNEL', { channel: 'team' });
```

---

## LLM Integration Pattern

For AI-assisted race engineering, the LLM should:

1. **Analyze telemetry** - Tire wear, fuel consumption, lap times, weather
2. **Generate structured suggestion** - JSON with command and params
3. **Present to user** - Human confirms or rejects
4. **Execute via backend** - Only after user approval

### Example LLM Response Format

```json
{
  "suggestion": "Based on your tire wear rate and the forecast rain in 15 minutes, I recommend pitting at the end of this lap for full wet tires and extra fuel.",
  "commands": [
    { "command": "SET_PIT_FUEL", "params": { "liters": 60 } },
    { "command": "SET_PIT_TIRES", "params": { "location": "all" } },
    { "command": "SET_COMPOUND", "params": { "compound": "wet" } },
    { "command": "SET_FAST_REPAIR", "params": { "enabled": true } }
  ],
  "confidence": 0.85,
  "reasoning": "Current stint is 18 laps, rear tires at 62% wear. Rain probability increases to 80% in 15 minutes."
}
```

---

## Safety Notes

1. **AHK Toggle**: Users can disable AHK automation via the toggle in the UI
2. **Window Focus**: iRacing must be the active window for AHK commands to work
3. **Timing**: Allow ~200ms between sequential commands for stability
4. **Validation**: Backend validates all commands before execution
5. **Audit Trail**: All commands are logged for post-session review

---

## Testing Commands

To test the AHK integration, use the Ritual Console or browser console:

```javascript
// Open fuel black box
await window.electronAPI.automation.dispatch('OPEN_BLACK_BOX', { page: 'fuel' });

// Set 50 liters of fuel
await window.electronAPI.automation.dispatch('SET_PIT_FUEL', { liters: 50 });

// Enable all tire changes
await window.electronAPI.automation.dispatch('SET_PIT_TIRES', { location: 'all' });

// Check automation status
await window.electronAPI.invoke('automation:get-status');
```

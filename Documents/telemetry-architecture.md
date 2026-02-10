# Telemetry Adapter Architecture

## Overview

This document outlines the architecture for integrating racing game telemetry adapters into DDRE Desktop. The adapters capture real-time telemetry data from racing simulators and feed it into the MongoDB database for analysis and display.

## Architecture Flow

```
Racing Game → Telemetry Adapter → IPC → Main Process → MongoDB → Renderer (UI)
```

### Components

1. **Racing Game**: Sim racing game (ACC, LMU, PMR, etc.)
2. **Telemetry Adapter**: Game-specific adapter that reads telemetry data
3. **IPC**: Inter-Process Communication bridge
4. **Main Process**: Electron main process handles database writes
5. **MongoDB**: Persistent storage
6. **Renderer**: React UI displays data

## Reference Implementations

The `Archive` folder contains working telemetry adapters for:

- **ACC** (Assetto Corsa Competizione): `Archive/acc-plugin/`
- **LMU** (Le Mans Ultimate): `Archive/lmu-plugin/`
- **PMR** (Project Motor Racing): `Archive/adapters/pmr/`

### Key Files to Reference

#### ACC Adapter
- `Archive/acc-plugin/telemetry-server.js` - Main adapter server
- `Archive/acc-plugin/telemetryDbMongo.js` - MongoDB integration
- Telemetry fields: Speed, RPM, Gear, Throttle, Brake, Steering, G-forces, Tire data

#### LMU Adapter
- `Archive/lmu-plugin/` - Shared memory reader
- Uses rFactor 2 shared memory format
- Telemetry fields: Similar to ACC plus additional rF2-specific data

#### PMR Adapter
- `Archive/adapters/pmr/` - UDP packet reader
- Custom PMR telemetry format
- Telemetry fields: Full physics data, car state, track position

## Integration Steps

### 1. Copy Adapter Files

Copy the relevant adapter from Archive to the project:

```bash
# Example for ACC
cp -r Archive/acc-plugin electron/adapters/acc
```

### 2. Update Adapter to Use New Database Service

Modify the adapter to use our MongoDB service:

```javascript
const mongoService = require('../database/mongoService.js');
const sessionRepository = require('../database/repositories/sessionRepository.js');
const lapRepository = require('../database/repositories/lapRepository.js');
const telemetryRepository = require('../database/repositories/telemetryRepository.js');
```

### 3. Launch Adapter from Main Process

Add adapter launcher to `electron/main.js`:

```javascript
let accAdapter = null;

async function launchAccAdapter() {
  const { fork } = require('child_process');
  accAdapter = fork(path.join(__dirname, 'adapters/acc/server.js'));
  
  accAdapter.on('message', (msg) => {
    // Handle adapter messages
  });
}
```

### 4. Stream Telemetry to Renderer

Broadcast telemetry updates to UI:

```javascript
// In adapter or main process
mainWindow.webContents.send('telemetry:update', telemetryData);
```

### 5. Subscribe in Renderer

Listen for telemetry in React components:

```javascript
useEffect(() => {
  const unsubscribe = electronAPI.subscribeTelemetry((data) => {
    setTelemetryData(data);
  });
  
  return unsubscribe;
}, []);
```

## Telemetry Field Mappings

### Common Fields (All Games)

| Field | Type | Description |
|-------|------|-------------|
| `speed` | Number | Speed in km/h |
| `rpm` | Number | Engine RPM |
| `gear` | Number | Current gear (-1 = R, 0 = N, 1+ = forward gears) |
| `throttle` | Number | Throttle position (0.0 - 1.0) |
| `brake` | Number | Brake position (0.0 - 1.0) |
| `steering` | Number | Steering angle (-1.0 to 1.0) |
| `gForceLat` | Number | Lateral G-force |
| `gForceLong` | Number | Longitudinal G-force |

### Game-Specific Fields

#### ACC
- `abs` - ABS activation level
- `tc` - Traction control level
- `fuelLevel` - Current fuel in liters
- `waterTemp` - Water temperature (°C)
- `brakeTemp[FL/FR/RL/RR]` - Brake temperatures

#### LMU/PMR
- `downforce` - Aerodynamic downforce
- `rideHeight[Front/Rear]` - Ride height
- `damperTravel[FL/FR/RL/RR]` - Suspension travel

## Best Practices

1. **Batch Telemetry Inserts**: Use the telemetry repository's buffering (100 samples per batch)
2. **Index by Session and Lap**: Queries are optimized for session/lap lookups
3. **Data Retention**: Implement cleanup for old telemetry data
4. **Error Handling**: Adapters should gracefully handle game disconnections
5. **Performance**: Telemetry runs at 30-60Hz, ensure non-blocking operations

## Future Enhancements

- Real-time telemetry visualization
- Telemetry comparison between laps
- Automated coaching based on telemetry analysis
- Cloud sync for telemetry data
- Multi-player session support

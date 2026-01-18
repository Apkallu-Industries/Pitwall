# Track Recorder

Real-time circuit layout capture system for LMU telemetry.

## Features

- ✅ Records 3D car positions (x, y, z) during lap
- ✅ Automatic deduplication (5m minimum spacing)
- ✅ Calculates track bounds for SVG scaling
- ✅ Generates SVG paths for visualization
- ✅ Exports to MongoDB for persistent storage

## Usage

### JavaScript API

```javascript
const TrackRecorder = require('./track-recorder.js');
const recorder = new TrackRecorder();

// Start recording
recorder.startRecording('Lusail International Circuit');

// Record samples (called from telemetry loop)
recorder.recordSample({
  x: 452.78,
  y: 13.39,
  z: 334.10,
  lapDistance: 2761.8,
  velocity: 50.84
});

// Stop and get layout
const layout = recorder.stopRecording();
console.log(layout);
// {
//   trackName: 'Lusail International Circuit',
//   samples: [...],
//   bounds: { minX, maxX, minZ, maxZ },
//   svgPath: 'M 0 0 L 10 5...',
//   viewBox: '0 0 1000 800'
// }
```

### HTTP API

**Start Recording**:

```bash
curl -X POST http://localhost:3012/api/lmu/track/record/start \
  -H "Content-Type: application/json" \
  -d '{"trackName":"Lusail International Circuit"}'
```

**Stop Recording**:

```bash
curl -X POST http://localhost:3012/api/lmu/track/record/stop
```

### WebSocket API

**Start Recording**:

```json
{
  "type": "recordTrackStart",
  "trackName": "Lusail International Circuit"
}
```

**Stop Recording**:

```json
{
  "type": "recordTrackStop"
}
```

## Configuration

| Parameter | Default | Description |
|-----------|---------|-------------|
| `minDistance` | 5.0 | Minimum distance (meters) between points |
| `coordinateScale` | 1000 | SVG coordinate scale (0-1000 range) |

## Data Structure

### Sample Point

```typescript
{
  x: number,      // World X coordinate
  y: number,      // World Y coordinate (elevation)
  z: number,      // World Z coordinate
  lapDistance: number,  // Distance around lap (meters)
  velocity: number      // Speed (m/s)
}
```

### Layout Output

```typescript
{
  trackName: string,
  samples: SamplePoint[],
  bounds: {
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number
  },
  svgPath: string,    // SVG path string
  viewBox: string     // SVG viewBox dimensions
}
```

## Integration

Used by:

- **telemetry-server.js** - Automatic recording during telemetry polling
- **LiveTrackMap.tsx** - Real-time visualization component
- **MongoDB** - Persistent storage in `track_layouts` collection

## Testing

```bash
node scripts/test-track-recorder.mjs
```

## Notes

- Deduplication prevents redundant points when stationary
- SVG coordinates normalized to 0-1000 range for scalability
- Y-axis (elevation) recorded but not used in 2D visualization
- Closed path automatically generated for circuit layouts

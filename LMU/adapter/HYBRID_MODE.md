# LMU Telemetry Hybrid Mode

## Architecture

The LMU telemetry adapter now operates in **HYBRID MODE**, combining two data sources:

### 1. REST API (LMUTools)

- **Endpoint**: `http://localhost:6397/rest/watch/standings`
- **Frequency**: 500ms polling interval
- **Coverage**: All 25 cars in session
- **Data**: Position, speed, lap distance, sectors, pit state, flags
- **Limitation**: ❌ No driver inputs (throttle, brake, steering, RPM, gear)

### 2. UDP Plugin (Native DLL)

- **Protocol**: UDP JSON packets to `localhost:3012`
- **Source**: `LMU_DDRE_Plugin.dll` running inside LMU process
- **Coverage**: Player car only
- **Data**: Throttle, brake, clutch, steering, RPM, gear, fuel, lap time
- **Advantage**: ✅ Direct access to InternalsPlugin API

## Data Merging Strategy

1. REST API provides **field-wide context** (all 25 cars)
2. UDP plugin provides **player detail** (inputs/gauges)
3. Player car telemetry is **enriched** with UDP data when available
4. AI cars use REST data only (no UDP enrichment)
5. Stale UDP data (>2 seconds old) is ignored

## MongoDB Persistence

### Collections

#### `lmu_sessions`

- Session metadata (track, driver, car, timestamps)
- Created when session info arrives or auto-created on first telemetry

#### `lmu_telemetry` (NEW)

- High-frequency telemetry samples (500ms intervals)
- Stores enriched player data (REST + UDP merged)
- Indexed by `session_id`, `timestamp`, `lap_number`
- Enables telemetry playback in UI

#### `lmu_laps`

- Completed lap records (all 25 drivers)
- Sector times, personal bests, validity flags
- Telemetry point arrays for lap replay

#### `track_layouts`

- SVG path data for live map visualization
- Auto-generated from position samples

## Telemetry Fields

### REST-Only Fields (All Cars)

- `speed`, `position`, `lap_number`, `lap_distance_pct`
- `sector`, `in_pits`, `flag`, `fuel_fraction`
- `car_position`, `car_velocity`

### UDP-Enriched Fields (Player Only)

- `rpm`, `gear`, `throttle`, `brake`, `clutch`, `steering`
- Marked with `udp_enriched: true` flag

## Setup

### 1. Compile UDP Plugin

```powershell
cd lmu-plugin
..\scripts\Build-LMUPlugin.ps1
```

### 2. Install Plugin

Copy `build\x64\Release\LMU_DDRE_Plugin.dll` to:

[LMU Install]\Bin64\Plugins\

### 3. Configure Environment

```env
LMU_TOOLS_URL=http://[::1]:6397
LMU_UDP_PORT=3012
LMU_UDP_HOST=127.0.0.1
MONGODB_ENABLED=true
MONGODB_URI=mongodb://localhost:27017
```

**Note**: LMUTools REST API binds to IPv6 by default, so use `http://[::1]:6397` instead of `localhost:6397`.

### 4. Start Adapter

```bash
node adapters/lmu/telemetry-server.js
```

## Verification

### Check REST Connection

```bash
curl http://localhost:6397/rest/watch/standings
```

### Check UDP Reception

- Watch console for: `📡 UDP receiver listening on 127.0.0.1:3012`
- In LMU, telemetry should log UDP sends
- Console should show `_udpEnriched: true` in telemetry frames

### Query Enriched Telemetry

```javascript
db.lmu_telemetry.find({
  session_id: "Lusail International Circuit-1762692645999",
  udp_enriched: true
}).limit(10)
```

## UI Integration

The enriched telemetry enables:

1. **Live Dials**: RPM, speed, gear, fuel gauges
2. **Pedal Inputs**: Throttle, brake, clutch bars
3. **Steering Wheel**: Steering angle visualization
4. **Telemetry Playback**: Scrub through session with full detail
5. **Multi-Driver Comparison**: Compare player vs AI lap traces

## Troubleshooting

### No UDP Data

- ✅ Check plugin DLL is in `Bin64\Plugins\`
- ✅ Verify LMU launched AFTER plugin installation
- ✅ Check firewall allows UDP on port 3012
- ✅ Verify `LMU_UDP_PORT=3012` in `.env`

### Telemetry Not Persisting

- ✅ Check `MONGODB_ENABLED=true`
- ✅ Verify MongoDB connection in console logs
- ✅ Check `lmu_telemetry` collection exists
- ✅ Verify `currentSessionId` is set (not null)

### Performance Issues

- Telemetry inserts are non-blocking (fire-and-forget)
- Error spam suppressed (1% sample rate)
- Consider increasing polling interval if CPU-limited
- MongoDB indexes optimize playback queries

## Future Enhancements

- [ ] Shared memory fallback (rf2-shm.js integration)
- [ ] Multi-player UDP support (broadcast mode)
- [ ] Telemetry compression (reduce MongoDB storage)
- [ ] Real-time aggregation (lap statistics)
- [ ] WebSocket throttling (adaptive frame rate)

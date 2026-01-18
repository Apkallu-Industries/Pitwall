# iRacing Sidecar (SVappsLAB.iRacingTelemetrySDK)

A minimal .NET 8 sidecar that streams iRacing telemetry using `SVappsLAB.iRacingTelemetrySDK` and exposes:

- WebSocket: `ws://localhost:3001` (configurable via `IRACING_WS_PORT`)
- HTTP health: `http://localhost:3001/api/iracing/status` (configurable via `IRACING_HTTP_PORT`)
- Session info: `/api/iracing/session`
- Variable set: `/api/iracing/vars`

## Prerequisites

- .NET SDK 8.0+
- iRacing installed with `iRSDK64.dll` (defaults to `C:\Program Files (x86)\iRacing`)

## Configure ports

```bash
IRACING_WS_PORT=3001
IRACING_HTTP_PORT=3001
IRACING_SDK_DIR="D:\\iRacing"       # set this if your install isn't in the default path
IRACING_SDK_DLL="C:\\Users\\danym\\OneDrive\\Documents\\GitHub\\DDRE\\iRacing\\IRDSDK.dll" # optional direct DLL override
```

## Build & run (dev)

```bash
dotnet restore iRacing/iracing-sidecar/IracingSidecar.csproj
dotnet run --project iRacing/iracing-sidecar/IracingSidecar.csproj --configuration Release
```

The process exits with code **42** if the SDK (iRSDK64.dll) is not found.

## Protocol

- Sends JSON frames over WS:
  - `{ "type": "hello", ... }`
  - `{ "type": "telemetry", data: { speed, rpm, gear, throttle, brake, clutch, isOnTrack, lap, lapCurrent, lapBest, sessionTime, time } }`
  - `{ "type": "sessionInfo", data: { track, series, eventType, driverCount } }`
- HTTP `/api/iracing/status` returns connection freshness and ports.

## Deployment

The Electron runner (`electron/legacy/iracing.runner.cjs`) will launch this sidecar via `dotnet` and propagate its exit code back to the proxy/UI.

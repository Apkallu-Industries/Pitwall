# iRacing Adapter Migration (N-API)

## Feature flag

- `IRACING_SOURCE={napi|legacy}`; default `napi` once validated.
- If C# sidecar must stay temporarily, move it to a distinct port/pipe and mark legacy in config.

## Integration points

- Adapter entry: apps/iracingApp.cjs (start/stop/status routes) -> instantiate IRacingClient.
- Telemetry mapping: iRacing/adapter/samples/switchboard-telemetry.map.json to keep field names/units.
- Profiles: configs/telemetry_profiles.json (tickRateHz, ports, timeouts).
- IPC/WS: keep existing publishers; feed snapshots from `on('tick')`.
- UI/IPC consumers: iRacing/iRacing_Template/hooks/useIracingTelemetry.js should see identical shape.

## Adapter shape

- `IRacingClient` (native wrapper) -> `IracingAdapter` (domain translator) -> event bus/IPCs.
- Managers (Car/Session) are instance-scoped and carry a reference to the adapter/client.
- Emits: `telemetry:frame`, `telemetry:session`, `telemetry:state`.

## Migration steps

1) Land addon + TS wrapper behind flag (no busy loops).
2) Wire adapter to emit mapped frames; keep legacy path for comparison.
3) Staging: run both, diff key channels (LapDistPct, Speed, Throttle, Brake, Gear) and YAML fields (track, session type).
4) Flip flag to `napi` in staging; validate Switchboard handshake and UI.
5) Remove legacy binding/sidecar once parity confirmed.

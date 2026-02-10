# LMU Adapter (RF2 Shared Memory)

This adapter reads telemetry from Le Mans Ultimate (LMU) via the rFactor2 Shared Memory Map Plugin on Windows. It prefers reading directly from the shared memory map and falls back to LMUTools REST or a mock generator when unavailable.

## Files

- `rf2-shm.js` — Defensive shared memory reader using `ffi-napi`/`ref-napi`. Polls a small header slice and parses fields defined in your maps. In addition to a stable `summary`, the reader now includes:
  - `extended`: every mapped field value extracted from the buffers
  - `raw`: optional base64 of the underlying buffers (Telemetry/Scoring/Weather) when enabled via env
- `telemetry-server.js` — WebSocket server that streams telemetry to clients. Order of preference:
  1. RF2 shared memory
  2. LMUTools REST (LMU_TOOLS_URL)
  3. Mock generator
- `rf2-offsets.json` — Legacy single-buffer offsets (fallback).
- `rf2-map.json` — Multi-buffer mapping (Telemetry/Scoring/Weather) with typed offsets. Update this file (no code changes) to align with a specific plugin header/tag.
  - See also `rf2-map.template.json` for a ready-to-paste template. Copy it to `rf2-map.json` and replace all `-1` offsets with values printed by the offset dumper.

## Install (Windows)

Install native deps for shared memory access:

```powershell
npm install ffi-napi ref-napi
```

If you don't have LMU or the RF2 plugin running, the server will automatically fall back to LMUTools REST (if `LMU_TOOLS_URL` is set) or a mock data source.

- `LMU_BRIDGE_PORT` (default 3011): WebSocket port
  - `setup(id, ts, source, car, track, fuelLevel, compoundId, pressures JSON, temps JSON, suspension JSON)`
  - `telemetry(id, ts, source, payload JSON)`
- `LMU_TOOLS_TELEMETRY_PATH` (default `/api/telemetry`)
  - Setup snapshots are persisted by default when sql.js is available
  - Telemetry logging is opt-in via `LMU_DB_LOG_TELEMETRY=1`
- `LMU_UDP_PORT`: Optional UDP port for JSON telemetry ingest
- `LMU_HEADLESS_CAPTURE` (0|1): Start shared-memory polling immediately on server boot (no WS client required)
- `LMU_CAPTURE_RAW_SHM` (0|1): Include base64-encoded raw shared-memory buffers in each frame for full-fidelity capture
- `LMU_DB_PATH` (default `database/lmu.db`): SQLite database path for logging
- `LMU_DB_LOG_TELEMETRY` (0|1, default 0): Enable logging of telemetry frames (off by default). Setup snapshots are always logged when DB is available.

## Diagnostics

- HTTP status: `GET http://localhost:{LMU_BRIDGE_HTTP_PORT||LMU_BRIDGE_PORT+1}/api/lmu/status`
  - Returns `{ source, connected, mapName, lastTs, freshnessMs, session }`
  - `source`: `rf2-shm` | `lmutools` | `mock` | `idle`
  - `freshnessMs`: time since last telemetry frame
- Offsets report: `GET /api/lmu/offsets`
  - Returns RF2 config plus `presentFields` determined from `readLen` and numeric offsets
  - Useful to validate JSON alignment without dumping memory
  - Local validator: `npm run -s rf2:validate-map` (checks types, offsets within buffer `readLen`)
  - Local validator: `npm run -s rf2:validate-map` (checks types, offsets within buffer `readLen`)
  - Optional auto-apply: `npm run -s rf2:apply-offsets -- --input path\to\offsets.txt` fills `rf2-map.template.json` and writes `rf2-map.json`.
- Latest setup: `GET /api/lmu/setup/latest?car=..&track=..`
  - Returns the most recent setup snapshot matching car and track (use `null` to match unset)

### Telemetry selection API

- `GET /api/lmu/telemetry/select?limit=50&fields=summary.rpm,summary.speedMps,extended.fuelLevel`
  - Returns a lightweight projection of recent telemetry rows with only the requested fields.
  - If `fields` is omitted, the endpoint returns parsed payloads (`data_json`) alongside row metadata.
  - Optional compression: append `&compress=1` or set `LMU_HTTP_COMPRESS=1` to gzip the JSON response.
  - Payload shaping: append `&omitRaw=1` and/or `&omitExtended=1` (or set env `LMU_HTTP_OMIT_RAW=1`, `LMU_HTTP_OMIT_EXTENDED=1`) to strip those layers from the response.

### Recent Telemetry API

- `GET /api/lmu/telemetry/recent?limit=50`
  - Returns raw rows from the unified DB, including `data_json`.
  - Options: `compress=1`, `omitRaw=1`, `omitExtended=1` (same semantics as above).

### Dev: Present Fields Panel

- Open `http://localhost:{LMU_BRIDGE_HTTP_PORT||LMU_BRIDGE_PORT+1}/dev/present-fields`
  - Shows adapter status, v2 map present fields, and a live probe for selected fields via `/api/lmu/telemetry/select`.
  - Use this to confirm offsets are in-bounds and that mapped fields produce non-null values.

### Storage and Retention

- Environment variables:
  - `LMU_RAW_RETENTION_DAYS`: When > 0, a background sweeper purges telemetry rows older than N days that contain `raw` buffers.
  - `LMU_RAW_RETENTION_SWEEP_MINUTES` (default 60): How often to run the purge task.
- Endpoints:
  - `GET /api/lmu/storage` — returns `{ stats: { total, withRaw, withoutRaw }, info: { path, sizeBytes }, retentionDays, sweepMinutes, lastPurge }`.
  - `GET /api/lmu/telemetry/recent?omitRaw=1` — strip heavy `raw` payloads from responses without changing what’s captured.

## Events over WebSocket

- `hello` — handshake with adapter name/version
- `sessionInfo` — object with `{ track, car, driver, session, conditions, source?, mapName? }`
- `telemetry` — live frames including:
  - `summary` (stable subset for UI/logic)
  - `extended` (all mapped fields you defined in `rf2-map.json`)
  - `raw` (optional; base64 of buffers when `LMU_CAPTURE_RAW_SHM=1`)
  - optional `tires`, `suspension`, `environment`, `flags`
- `setupSnapshot` — emitted once on pit entry when using RF2 SHM; includes `{ fuelLevel, tires: {pressures, compoundId}, car?, track? }`

## Database Schema (sql.js)

Tables:

- `setup(id, ts, source, car, track, fuelLevel, compoundId, pressures JSON, temps JSON, suspension JSON)`
- `telemetry(id, ts, source, payload JSON)`

Notes:

- Setup snapshots are persisted by default when sql.js is available
- Telemetry logging is opt-in via `LMU_DB_LOG_TELEMETRY=1`

## Notes

- The RF2 plugin exposes multiple maps. This reader supports multi-buffer maps (Telemetry/Scoring/Weather) via `rf2-map.json` and falls back to legacy single-buffer offsets.
- The struct layout is versioned; adjust `offsets` in `rf2-offsets.json` (not code) to match your target header. The current mapping is intentionally conservative and validated with sanity checks to avoid emitting garbage frames.
- No iRacing files are touched by this adapter.

## Rich Telemetry Fields

If provided in `rf2-offsets.json`, the reader will emit additional sections:

- `tires`: `{ temps: {FL,FR,RL,RR}, pressures: {FL,FR,RL,RR} }`
- `suspension`: `{ travel: {FL,FR,RL,RR} }`
- `environment`: `{ airTemp, trackTemp, rainLevel, windSpeed }`
- `flags`: numeric bitfield if offset configured

Unset or out-of-range offsets yield `null` values, so UI code can feature-detect safely.

### Capture everything

If your goal is to store all available data for AI training and overlay tooling:

1. Populate `adapters/lmu/rf2-map.json` with every field you care about (use plugin headers or a dumper to derive offsets).
1. Start headless capture so persistence runs without a WS client.

```powershell
npm run -s telemetry:lmu:headless
```

1. If you need perfect fidelity for offline analysis or backfilling new fields later, enable raw buffer capture:

```powershell
npm run -s telemetry:lmu:headless:raw
```

Telemetry frames will then include `extended` for all mapped numeric fields and `raw` base64 buffers for Telemetry/Scoring/Weather.

## Locking to rF2 SMMP v3.7.15.1 (recommended)

To flip multi-buffer reads from placeholder to live, populate exact offsets from the rF2 Shared Memory Map Plugin headers (v3.7.15.1):

1. Obtain headers locally (no code changes here)

- Grab `rF2SMMP_Telemetry.hpp`, `rF2SMMP_Scoring.hpp`, `rF2SMMP_Weather.hpp` from the plugin tag `3.7.15.1`.
- Confirm packing/align pragmas in headers (commonly 4). Types of interest: `float` (4), `double` (8), `int32` (4).

1. Compute offsets (two options)

- Manual: In each struct, sum field sizes in order (respecting packing/alignment) to derive byte `offset` for the fields you want exposed in `rf2-map.json`.
- Programmatic: Create a small C++ offset dumper using `offsetof(StructType, Field)` to print exact offsets on your toolchain, then copy results into `rf2-map.json`.

1. Edit `adapters/lmu/rf2-map.json`

- Update `buffers.*.readLen` conservatively (e.g., Telemetry/Scoring 8192, Weather 4096).
- Fill `fields` entries with `{ buffer, offset, type }` using computed offsets.
- Keep only keys you intend to use; extra keys are ignored at runtime.

1. Validate and test

- Run: `npm run -s rf2:validate-map` — ensures types and offsets fit within `readLen`.
- Start your telemetry server and check:
  - `GET /api/lmu/offsets` — `presentFields` should include your added keys.
  - `GET /api/lmu/status` — `source` should be `rf2-shm`, `freshnessMs` low under stream.
  - WebSocket `telemetry` frames — verify tires/suspension/environment/flags.
  - Enter pits — expect `setupSnapshot` with real `fuelLevel` and `tireCompoundId`.
  - `GET /api/lmu/setup/latest` — returns the persisted setup row.

Notes:

- The adapter is defensive: if an offset is out-of-range, that field becomes `null` and is excluded from `presentFields`.
- You can keep `rf2-offsets.json` for single-buffer fallback; `rf2-map.json` takes precedence when present.

### Optional: Build a quick offset dumper (C++)

For exact offsets on your toolchain, compile and run the provided dumper:

1. Place the rF2 SMMP headers for v3.7.15.1 somewhere locally.
2. Open a "x64 Native Tools Command Prompt for VS" (or any MSVC-enabled shell).
3. Compile:

```powershell
cl /std:c++20 /O2 /EHsc /nologo /I C:\path\to\rF2SharedMemoryMapPlugin\src adapters\lmu\tools\offset_dumper.cpp
```

Tip: If you’re unsure where the headers live, search for them:

```powershell
Get-ChildItem -Recurse -Filter rF2SMMP_Telemetry.hpp -Path C:\path\to\rF2SharedMemoryMapPlugin
```

Or let the helper scripts do the work (they bootstrap MSVC and search for headers automatically):

```powershell
npm run -s rf2:dump-offsets -- --IncludePath "C:\path\to\rF2SharedMemoryMapPlugin;C:\path\to\another\include" --OutFile ".\offsets.txt"
```

1. Run the produced `offset_dumper.exe` and copy the printed offsets into `rf2-map.json`.

If field names in your headers differ (e.g., arrays named differently), adjust the identifiers inside `offset_dumper.cpp` accordingly and rebuild.

# iRacing sidecar smoke test

A quick manual/CI helper to verify the sidecar is reachable.

## Usage

```pwsh
cd "C:\\Users\\danym\\OneDrive\\Documents\\GitHub\\DDRE"
# ensure env matches your setup
$env:IRACING_SDK_DLL="C:\\Users\\danym\\OneDrive\\Documents\\GitHub\\DDRE\\iRacing\\IRDSDK.dll"
node iRacing/iracing-smoke.cjs
```

Environment overrides:

- `IRACING_STATUS_URL` (default `http://localhost:3001/api/iracing/status`)
- `IRACING_WS_URL` (default `ws://localhost:3001`)

Exit codes:

- `0` success (status connected or any WS frames)
- `2` SDK not detected
- `3` not connected / no frames within timeout
- `4` network/other error

# Build Instructions — iRacing N-API Addon

## Prerequisites

- Windows x64
- Visual Studio Build Tools (x64 toolchain, Desktop C++ workload)
- Python 3.x on PATH
- Node.js (matching your Electron target ABI if packaging) and `node-gyp` configured
- `npm i` in the repo root to pull `node-addon-api`

## Quick build (from iRacing/native-addon)

```bash
npm install
npm run build:iracing   # node-gyp rebuild --debug=false
```

For Electron:

```bash
set npm_config_target=<electron-version>
set npm_config_disturl=https://electronjs.org/headers
set npm_config_runtime=electron
npm run build:iracing
```

## binding.gyp (iRacing/native-addon)

Points at the SDK via IRSDK_SDK_DIR env:

```json
{
 "targets": [
  {
   "target_name": "iracing_native",
   "sources": ["addon.cc", "../node-iracing-master/lib/irsdk_utils.cpp"],
   "include_dirs": ["<!(node -p \"require('node-addon-api').include\")", "../node-iracing-master/lib", "<(IRSDK_SDK_DIR)"],
   "libraries": ["<(IRSDK_SDK_DIR)/irsdk.lib"],
   "cflags_cc": ["/std:c++17"],
   "defines": ["NAPI_DISABLE_CPP_EXCEPTIONS"]
  }
 ]
}
```

## Scripts (iRacing/native-addon/package.json)

- "build:iracing": "node-gyp rebuild --debug=false"
- "clean:iracing": "node-gyp clean"
- "test:iracing": "node test/iracing-smoke.test.cjs"

## Minimal test (test/iracing-smoke.test.cjs)

- Require `build/Release/iracing_native.node`.
- Call `getVarHeaders()` (array, even if sim is offline).
- Optionally call `waitForDataReady(60)` then `getAllTelemetry()` when sim is live.

## Notes

- Target 64-bit; iRacing SDK ships 64-bit shared memory layout.
- Link against Winmm/User32 if using irsdk_utils style helpers (match legacy binding).
- Keep ABI stable via N-API; avoid V8 APIs directly.
- Document supported Node/Electron versions in README once finalized.

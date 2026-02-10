// iRacing legacy runner
// Launches the .NET sidecar that uses SVappsLAB.iRacingTelemetrySDK to stream telemetry over WS + HTTP.

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const SIDECAR_DIR = path.join(ROOT, 'iRacing', 'iracing-sidecar');
const PROJECT = path.join(SIDECAR_DIR, 'IracingSidecar.csproj');

function sdkPresent() {
  const base = process.env.IRACING_SDK_DIR || 'C:/Program Files (x86)/iRacing';
  const dllPath = path.join(base, 'iRSDK64.dll');
  return fs.existsSync(base) && fs.existsSync(dllPath);
}

function findBuiltDll() {
  const override = process.env.IRACING_SIDECAR_DLL;
  if (override && fs.existsSync(override)) return override;

  const candidates = [
    path.join(SIDECAR_DIR, 'bin', 'Release', 'net8.0', 'IracingSidecar.dll'),
    path.join(SIDECAR_DIR, 'bin', 'Debug', 'net8.0', 'IracingSidecar.dll'),
  ];

  return candidates.find((p) => fs.existsSync(p)) || null;
}

function launchSidecar() {
  const dotnet = process.env.DOTNET_PATH || 'dotnet';
  const dll = findBuiltDll();

  const args = dll
    ? [dll]
    : ['run', '--project', PROJECT, '--configuration', 'Release'];

  console.error(`[iracing.runner] starting sidecar via: ${dotnet} ${args.join(' ')}`);

  const child = spawn(dotnet, args, {
    env: { ...process.env },
    cwd: ROOT,
    stdio: ['ignore', 'inherit', 'inherit'],
  });

  child.on('exit', (code) => {
    console.error(`[iracing.runner] sidecar exited with code ${code}`);
    process.exit(code ?? 1);
  });

  child.on('error', (err) => {
    console.error('[iracing.runner] failed to start sidecar:', err?.message || err);
    process.exit(1);
  });
}

function main() {
  if (!sdkPresent()) {
    console.error('[iracing.runner] SDK not detected (iRSDK64.dll missing).');
    process.exit(42);
  }

  launchSidecar();
}

main();

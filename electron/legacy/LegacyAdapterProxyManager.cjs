const { spawn } = require('child_process');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { getLegacyAdapter, listLegacyAdapters } = require('./legacyRegistry.cjs');

const ROOT = path.resolve(__dirname, '..', '..');

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    const req = lib.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data || '{}');
          resolve(parsed);
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(1500, () => {
      req.destroy(new Error('timeout'));
    });
  });
}

class LegacyAdapterProxyManager {
  constructor() {
    this.processes = new Map(); // id -> { proc, startedAt, exitedAt, exitCode, error }
  }

  list() {
    return listLegacyAdapters().map((a) => ({
      id: a.id,
      name: a.name,
      wsPort: a.wsPort,
      httpPort: a.httpPort,
      udpPort: a.udpPort,
      running: this.processes.has(a.id) && !this.processes.get(a.id).exitedAt,
    }));
  }

  async start(id) {
    const adapter = getLegacyAdapter(id);
    if (!adapter) throw new Error(`Legacy adapter ${id} not found`);
    if (this.processes.has(id) && !this.processes.get(id).exitedAt) {
      return { running: true, pid: this.processes.get(id).proc.pid };
    }

    if (!adapter.runner || !fs.existsSync(adapter.runner)) {
      throw new Error(`Runner not found for ${id}: ${adapter.runner}`);
    }

    const envOverrides = typeof adapter.env === 'function' ? adapter.env(adapter) : adapter.env || {};

    const proc = spawn(process.execPath, [adapter.runner], {
      cwd: ROOT,
      env: { ...process.env, ...envOverrides },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const meta = { proc, startedAt: Date.now(), exitedAt: null, exitCode: null, error: null };
    this.processes.set(id, meta);

    proc.stdout.on('data', (d) => console.log(`[legacy:${id}] ${d.toString().trim()}`));
    proc.stderr.on('data', (d) => console.error(`[legacy:${id}][err] ${d.toString().trim()}`));

    proc.on('exit', (code) => {
      meta.exitedAt = Date.now();
      meta.exitCode = code;
      console.warn(`[legacy:${id}] exited with code ${code}`);
    });

    return { running: true, pid: proc.pid };
  }

  async stop(id) {
    const meta = this.processes.get(id);
    if (!meta) return { running: false, message: 'not started' };
    if (meta.proc.exitCode !== null) return { running: false, message: 'already exited' };

    meta.proc.kill('SIGTERM');
    meta.exitedAt = Date.now();
    return { running: false };
  }

  async stopAll() {
    const ids = Array.from(this.processes.keys());
    await Promise.all(ids.map((id) => this.stop(id)));
    return { success: true };
  }

  async status(id) {
    const adapter = getLegacyAdapter(id);
    if (!adapter) throw new Error(`Legacy adapter ${id} not found`);

    const meta = this.processes.get(id);
    const running = meta && meta.proc.exitCode === null;
    let health = null;
    let errorReason = null;
    let errorMessage = null;

    if (adapter.httpPort && adapter.healthPath) {
      const url = `http://localhost:${adapter.httpPort}${adapter.healthPath}`;
      try {
        health = await httpGetJson(url);
      } catch (err) {
        health = { error: err.message || String(err) };
      }
    }

    if (!running && meta?.exitCode !== null && meta?.exitCode !== undefined) {
      if (meta.exitCode === 42) {
        errorReason = 'sdk_missing';
        errorMessage = 'SDK not detected';
      } else if (meta.exitCode === 43) {
        errorReason = 'adapter_unavailable';
        errorMessage = 'Adapter implementation unavailable';
      } else {
        errorReason = 'process_exit';
        errorMessage = `Exited with code ${meta.exitCode}`;
      }
    }

    return {
      id,
      running,
      pid: meta?.proc?.pid,
      startedAt: meta?.startedAt,
      exitedAt: meta?.exitedAt,
      exitCode: meta?.exitCode,
      wsUrl: adapter.wsPort ? `ws://localhost:${adapter.wsPort}` : null,
      httpUrl: adapter.httpPort ? `http://localhost:${adapter.httpPort}` : null,
      health,
      errorReason,
      errorMessage,
    };
  }

  async statsAll() {
    const entries = await Promise.all(listLegacyAdapters().map(async (a) => [a.id, await this.status(a.id)]));
    return Object.fromEntries(entries);
  }
}

let instance = null;
function getLegacyAdapterProxyManager() {
  if (!instance) instance = new LegacyAdapterProxyManager();
  return instance;
}

module.exports = {
  LegacyAdapterProxyManager,
  getLegacyAdapterProxyManager,
};

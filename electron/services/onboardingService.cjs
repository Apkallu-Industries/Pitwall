const fs = require('fs');
const path = require('path');
const { exec, spawn } = require('child_process');

class OnboardingService {
  constructor() {
    this.installationPath = null;
    this.apiBase = 'http://localhost:1234';
  }

  /**
   * Detect if LM Studio is installed on the system (Sovereign Mode)
   */
  async detectInstallation() {
    console.log('[LMS-DISCOVERY] Starting Sovereign Machine Sweep...');

    // 0. CHECK FOR MANUAL OVERRIDE (USER PREFERENCE)
    try {
      const configPath = path.join(process.cwd(), 'configs', 'global.json');
      if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        if (config.lms?.exePath && fs.existsSync(config.lms.exePath)) {
          console.log(`[LMS-Discovery] FOUND via User Override: ${config.lms.exePath}`);
          this.installationPath = config.lms.exePath;
          return { installed: true, path: config.lms.exePath, method: 'manual' };
        }
      }
    } catch (e) {
      console.warn('[LMS-Discovery] Failed to read manual override from global config:', e.message);
    }

    // 1. Authoritative Registry Check (Windows)
    const regPaths = [
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
      'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
      'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
    ];

    console.log('[LMS-Registry] Scanning HKLM and HKCU uninstall entries...');
    for (const regBase of regPaths) {
      try {
        const cmd = `reg query "${regBase}" /s /f "LM Studio" /v "DisplayName"`;
        const { stdout } = await this.promiseExec(cmd);
        const lines = stdout.split('\r\n').filter(l => l.trim());

        for (let i = 0; i < lines.length; i++) {
          if (lines[i].startsWith('HKEY_')) {
            const key = lines[i].trim();
            try {
              const { stdout: keyData } = await this.promiseExec(`reg query "${key}"`);

              // CRITICAL: Strictly verify this is actually LM Studio
              if (!keyData.toLowerCase().includes('lm studio')) continue;

              // Try InstallLocation
              let match = keyData.match(/InstallLocation\s+REG_SZ\s+(.+)/);
              if (match && match[1]) {
                const dir = match[1].trim();
                const exe = path.join(dir, 'LM Studio.exe');
                if (fs.existsSync(exe)) {
                  console.log(`[LMS-Registry] FOUND via InstallLocation: ${exe}`);
                  this.installationPath = exe;
                  return { installed: true, path: exe, method: 'registry' };
                }
              }

              // Try DisplayIcon
              match = keyData.match(/DisplayIcon\s+REG_SZ\s+(.+)/);
              if (match && match[1]) {
                let iconPath = match[1].trim().split(',')[0];
                if (iconPath.startsWith('"') && iconPath.endsWith('"')) iconPath = iconPath.slice(1, -1);

                if (iconPath.endsWith('.exe') && fs.existsSync(iconPath)) {
                  console.log(`[LMS-Registry] FOUND via DisplayIcon: ${iconPath}`);
                  this.installationPath = iconPath;
                  return { installed: true, path: iconPath, method: 'registry' };
                }

                const exe = path.join(iconPath, 'LM Studio.exe');
                if (fs.existsSync(exe)) {
                  console.log(`[LMS-Registry] FOUND via DisplayIcon Folder: ${exe}`);
                  this.installationPath = exe;
                  return { installed: true, path: exe, method: 'registry' };
                }
              }
            } catch (e) { continue; }
          }
        }
      } catch (e) { /* next regBase */ }
    }

    // 2. Deterministic Drive Sweep (C: → Z:)
    const drives = 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    const subPaths = [
      'LM Studio\\LM Studio.exe',
      'Programs\\LM Studio\\LM Studio.exe',
      'AppData\\Local\\Programs\\LM Studio\\LM Studio.exe' // Just in case registry missed it
    ];

    console.log(`[LMS-Scan] Sweeping ${drives.length} drives for root-level installations...`);
    for (const drive of drives) {
      for (const sp of subPaths) {
        const p = `${drive}:\\${sp}`;
        try {
          if (fs.existsSync(p)) {
            console.log(`[LMS-Scan] FOUND at ${p}`);
            this.installationPath = p;
            return { installed: true, path: p, method: 'sweep' };
          }
        } catch (e) { /* drive not ready */ }
      }
    }

    // 3. Fallback to common env and explicit paths
    const envPaths = [
      'D:\\LM Studio\\LM Studio.exe',
      'C:\\LM Studio\\LM Studio.exe',
      path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'LM Studio', 'LM Studio.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'lm-studio', 'LM Studio.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'lm-studio-updater', 'LM Studio.exe'),
    ];

    for (const p of envPaths) {
      if (fs.existsSync(p)) {
        console.log(`[LMS-Scan] FOUND via Priority/Env Path: ${p}`);
        this.installationPath = p;
        return { installed: true, path: p, method: 'priority' };
      }
    }

    console.warn('[LMS-Resolve] NO INSTALLATION FOUND. Fallback required.');
    return { installed: false };
  }

  /**
   * Phase 2: Local Modal Scan (Manifest Awareness)
   */
  async scanLocalModals() {
    console.log('[LMS-Modal] Initiating local modal scan...');
    const manifests = [];
    let ggufCount = 0;

    // 1. Collect candidate directories
    const homeDir = process.env.USERPROFILE || process.env.HOME;
    const searchDirs = new Set([
      path.join(homeDir, 'LMStudio', 'models'),
      path.join(homeDir, 'LMStudio', 'workflows'),
      path.join(homeDir, '.cache', 'lm-studio', 'models'),
      path.join(homeDir, '.lmstudio', 'models'),
      path.join(homeDir, '.lmstudio', 'models', 'lmstudio-community') // Common default for downloads
    ]);

    // 2. CHECK FOR MANUAL MODELS OVERRIDE (USER PREFERENCE)
    try {
      const configPath = path.join(process.cwd(), 'configs', 'global.json');
      if (fs.existsSync(configPath)) {
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        if (config.lms?.modelsPath && fs.existsSync(config.lms.modelsPath)) {
          console.log(`[LMS-Modal] Adding user-defined models path: ${config.lms.modelsPath}`);
          searchDirs.add(config.lms.modelsPath);
        }
      }
    } catch (e) {
      console.warn('[LMS-Modal] Failed to read models override from global config:', e.message);
    }

    // If we have an installation path, check if there's a models folder nearby
    if (this.installationPath) {
      const installDir = path.dirname(this.installationPath);
      searchDirs.add(path.join(installDir, 'models'));
      // Check drive root since user mentioned "default folder" and is on D:
      const driveRoot = path.parse(this.installationPath).root;
      searchDirs.add(path.join(driveRoot, 'LM Studio', 'models'));
    }

    for (const dir of searchDirs) {
      if (!fs.existsSync(dir)) continue;

      try {
        const allFiles = this.recursiveReaddir(dir);

        // Count raw GGUFs (LMS default format)
        ggufCount += allFiles.filter(f => f.toLowerCase().endsWith('.gguf')).length;

        // Process DDRE Manifests
        const jsonFiles = allFiles.filter(f => f.endsWith('.json'));
        for (const file of jsonFiles) {
          try {
            const content = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (content.name && (content.type === 'workflow' || content.type === 'model')) {
              manifests.push({
                ...content,
                source: file,
                dir: path.dirname(file)
              });
            }
          } catch (e) { /* invalid json */ }
        }
      } catch (e) { /* dir read error */ }
    }

    console.log(`[LMS-Modal] DISCOVERED: ${manifests.length} manifests | ${ggufCount} raw GGUFs.`);
    return { manifests, ggufCount };
  }

  recursiveReaddir(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(file => {
      file = path.join(dir, file);
      const stat = fs.statSync(file);
      if (stat && stat.isDirectory()) {
        results = results.concat(this.recursiveReaddir(file));
      } else {
        results.push(file);
      }
    });
    return results;
  }

  /**
   * Consolidated Status for Boot Sequence
   */
  async getSovereignStatus() {
    const installation = await this.detectInstallation();
    const { manifests, ggufCount } = await this.scanLocalModals();
    const running = await this.isRunning();

    let apiStatus = { online: false, models: [] };
    if (running) {
      apiStatus = await this.getApiStatus();
    }

    const status = {
      installed: installation.installed,
      path: installation.path,
      method: installation.method,
      modals: manifests,
      rawModelsCount: ggufCount,
      running,
      apiOnline: apiStatus.online,
      models: apiStatus.models,
      recommendedModel: this.selectBestModel(apiStatus.models, manifests)
    };

    console.log(`[LMS-Resolve] BOOT STATUS: ${status.installed ? 'FOUND' : 'MISSING'} | API: ${status.apiOnline ? 'ONLINE' : 'OFFLINE'} | GGUFs: ${ggufCount}`);
    return status;
  }

  /**
   * Check if LM Studio is currently running
   */
  async isRunning() {
    try {
      const { stdout } = await this.promiseExec('tasklist /FI "IMAGENAME eq LM Studio.exe" /NH');
      return stdout.includes('LM Studio.exe');
    } catch (e) {
      return false;
    }
  }

  /**
   * Launch LM Studio
   */
  async launch() {
    if (!this.installationPath) {
      const detection = await this.detectInstallation();
      if (!detection.installed) return { success: false, error: 'NOT_INSTALLED' };
    }

    if (await this.isRunning()) return { success: true, alreadyRunning: true };

    try {
      console.log(`[LMS-Boot] Launching canonical binary: ${this.installationPath}`);
      const subprocess = spawn(this.installationPath, [], {
        detached: true,
        stdio: 'ignore'
      });
      subprocess.unref();
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  /**
   * Ping the local API
   */
  async getApiStatus() {
    try {
      // Try Native API first for most accurate model list
      let response = await fetch(`${this.apiBase}/api/v1/models`, { method: 'GET', signal: AbortSignal.timeout(2000) });
      if (response.ok) {
        const data = await response.json();
        return { online: true, models: data.data || [], apiVersion: 'native' };
      }
      
      // Fallback to OpenAI-compatible endpoint
      response = await fetch(`${this.apiBase}/v1/models`, { method: 'GET', signal: AbortSignal.timeout(2000) });
      if (response.ok) {
        const data = await response.json();
        return { online: true, models: data.data || [], apiVersion: 'openai-compat' };
      }
      return { online: false, error: `HTTP ${response.status}` };
    } catch (e) {
      return { online: false, error: e.message };
    }
  }

  /**
   * Selection strategy (Refined with Modal awareness)
   */
  selectBestModel(apiModels, localModals) {
    // 1. If we have a local "StarterModal", prioritize it
    const starter = localModals.find(m => m.name === 'StarterModal');
    if (starter) return starter.name;

    if (!apiModels || apiModels.length === 0) return null;

    // 2. Preferred high-quality small models from API
    const preferred = ['qwen2.5-coder-7b', 'deepseek-r1-distill-qwen-7b', 'llama-3.2-3b'];
    for (const p of preferred) {
      const found = apiModels.find(m => m.id.toLowerCase().includes(p));
      if (found) return found.id;
    }

    return apiModels[0].id;
  }

  promiseExec(command) {
    return new Promise((resolve, reject) => {
      exec(command, (error, stdout, stderr) => {
        if (error) reject({ error, stderr });
        else resolve({ stdout, stderr });
      });
    });
  }
}

module.exports = new OnboardingService();

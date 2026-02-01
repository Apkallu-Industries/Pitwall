// electron/adapters/SmartConnector.js
// Ported to CommonJS

const { EventEmitter } = require('events');
const { exec } = require('child_process');
const { promisify } = require('util');
const { getAdapterManager } = require('./AdapterManager.cjs');
const { getLegacyAdapterProxyManager } = require('../legacy/LegacyAdapterProxyManager.cjs');

const execAsync = promisify(exec);

const SIM_PROCESS_MAP = {
  'PMR': { exe: ['ProjectMotorRacingGame.exe', 'ProjectMotorRacing.exe'], type: 'modern' },
  'ACEVO': { exe: ['acevo.exe', 'ac_evo.exe', 'acevo-win64-shipping.exe'], type: 'modern' },
  'ACC': { exe: ['AC2-Win64-Shipping.exe', 'ACC.exe'], type: 'modern' },
  'IRacing': { exe: ['iRacingSim64DX11.exe'], type: 'modern' },
  'LMU': { exe: ['Le Mans Ultimate.exe', 'LeMansUltimate.exe', 'LMUTools.exe'], type: 'modern-bridge', legacyId: 'lmu' },
  'RENNSPORT': { exe: ['Rennsport.exe', 'Rennsport'], type: 'legacy', legacyId: 'rennsport' }
};


class SmartConnector extends EventEmitter {
  constructor() {
    super();
    this.activeSim = null;
    this.isMonitoring = false;
    this.checkInterval = 10000; // 10 seconds
    this.intervalHandle = null;
  }

  startMonitoring() {
    if (this.isMonitoring) return;
    this.isMonitoring = true;
    console.log('[SmartConnector] Starting automated sim detection...');
    this.check();
    this.intervalHandle = setInterval(() => this.check(), this.checkInterval);
  }

  stopMonitoring() {
    this.isMonitoring = false;
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  async check() {
    try {
      const runningProcesses = await this.getRunningProcesses();
      let detectedSim = null;

      for (const [sim, config] of Object.entries(SIM_PROCESS_MAP)) {
        // Check both with and without .exe for better matching
        const isRunning = config.exe.some(exe => {
          const exeLower = exe.toLowerCase();
          const exeNoExt = exeLower.replace('.exe', '');
          return runningProcesses.includes(exeLower) || runningProcesses.includes(exeNoExt);
        });
        if (isRunning) {
          detectedSim = sim;
          break;
        }
      }

      if (detectedSim !== this.activeSim) {
        await this.handleSimChange(detectedSim);
      }
    } catch (error) {
      console.error('[SmartConnector] Check error:', error);
    }
  }

  async getRunningProcesses() {
    const cmd = process.platform === 'win32' ? 'tasklist /NH /FO CSV' : 'ps -A';
    const { stdout } = await execAsync(cmd);
    return stdout.toLowerCase();
  }

  async handleSimChange(newSim) {
    console.log(`[SmartConnector] ========================================`);
    console.log(`[SmartConnector] Sim transition: ${this.activeSim || 'NONE'} -> ${newSim || 'NONE'}`);

    // 1. Stop old adapters
    if (this.activeSim) {
      const oldConfig = SIM_PROCESS_MAP[this.activeSim];
      try {
        if (oldConfig.type === 'modern') {
          await getAdapterManager().stopAdapter(this.activeSim);
        } else {
          await getLegacyAdapterProxyManager().stop(oldConfig.legacyId);
        }
      } catch (e) {
        console.error(`[SmartConnector] Error stopping ${this.activeSim}:`, e.message);
      }
    }

    // 2. Update state
    this.activeSim = newSim;
    console.log(`[SmartConnector] State updated: activeSim=${this.activeSim}`);

    // 3. Start new adapter
    if (newSim) {
      const newConfig = SIM_PROCESS_MAP[newSim];
      console.log(`[SmartConnector] Starting ${newSim} adapter (type: ${newConfig.type})...`);
      try {
        if (newConfig.type === 'modern') {
          console.log(`[SmartConnector] Calling getAdapterManager().startAdapter('${newSim}')...`);
          await getAdapterManager().startAdapter(newSim);
          console.log(`[SmartConnector] startAdapter('${newSim}') completed!`);
        } else if (newConfig.type === 'modern-bridge') {
          // modern-bridge means it's handled via the Sovereign Backend (router.cjs)
          // The main.cjs listener for 'statusChange' will send the start message
          console.log(`[SmartConnector] Detected ${newSim} (Sovereign Bridge). Initiation queued.`);
        } else {
          await getLegacyAdapterProxyManager().start(newConfig.legacyId);
        }
        console.log(`[SmartConnector] 🚀 Automatically engaged ${newSim} connector`);
      } catch (e) {
        console.error(`[SmartConnector] ❌ Error starting ${newSim}:`, e.message);
        console.error(`[SmartConnector] Stack:`, e.stack);
      }
    }
    console.log(`[SmartConnector] ========================================`);

    // 4. Notify listeners
    this.emit('statusChange', {
      activeSim: this.activeSim,
      timestamp: Date.now()
    });
  }
}

const smartConnector = new SmartConnector();
module.exports = smartConnector;

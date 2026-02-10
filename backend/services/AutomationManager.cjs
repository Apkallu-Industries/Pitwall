// backend/services/AutomationManager.cjs
// The Brainstem - Orchestrates Universal Automation Framework (UAF)
// Routes high-level commands to sim-specific actuators (AHK/SDK)

const { spawn } = require('child_process');
const path = require('path');
const EventEmitter = require('events');
const backendEmitter = require('../../shared/services/backendEmitter.cjs');
const { supportsCommand, Capabilities } = require('../automation/CapabilityManifest.cjs');
const { resolveAnchor } = require('../automation/memory-anchoring.cjs');
const { execSync } = require('child_process');

class AutomationManager extends EventEmitter {
    constructor() {
        super();
        this.sidecar = null;
        this.currentSim = null;
        this.ahkEnabled = true; // Global AHK enable flag
        this.sidecarPath = path.join(__dirname, '..', 'automation', 'ddre-sidecar.ahk');
    }

    /**
     * Set the AHK automation enabled state
     */
    setAhkEnabled(enabled) {
        this.ahkEnabled = !!enabled;
        console.log(`[AutomationManager] AHK automation ${this.ahkEnabled ? 'ENABLED' : 'DISABLED'}`);
    }

    /**
     * Check if AHK automation is enabled
     */
    isAhkEnabled() {
        return this.ahkEnabled;
    }

    /**
     * Initialize the automation sidecar
     */
    init(simId) {
        this.currentSim = simId;
        console.log(`[AutomationManager] Initializing UAF for sim: ${simId}`);

        // Start AHK for sims that need visual automation or BB navigation
        if (simId === 'acc' || simId === 'acevo' || simId === 'iracing') {
            this.startAHKSidecar();
        }
    }

    startAHKSidecar() {
        if (this.sidecar) return;

        console.log(`[AutomationManager] Spawning AHK Sidecar: ${this.sidecarPath}`);

        try {
            // Check for AutoHotkey in common locations or use path
            const possiblePaths = [
                'C:\\Program Files\\AutoHotkey\\v2\\AutoHotkey.exe',
                'C:\\Program Files\\AutoHotkey\\AutoHotkey.exe',
                'AutoHotkey.exe'
            ];

            let ahkPath = 'AutoHotkey.exe';
            const fs = require('fs');

            for (const p of possiblePaths) {
                if (fs.existsSync(p)) {
                    ahkPath = p;
                    console.log(`[AutomationManager] Found AutoHotkey at: ${ahkPath}`);
                    break;
                }
            }

            this.sidecar = spawn(ahkPath, [this.sidecarPath]);

            this.sidecar.on('error', (err) => {
                if (err.code === 'ENOENT') {
                    console.error('[AutomationManager] ❌ AutoHotkey.exe not found. Automation sidecar will not be available.');
                    console.error('Please ensure AutoHotkey is installed and in your PATH.');
                } else {
                    console.error('[AutomationManager] AHK Spawn Error:', err.message);
                }
            });

            this.sidecar.stderr.on('data', (data) => {
                console.error(`[AHK-Sidecar] ERR: ${data}`);
            });

            this.sidecar.stdout.on('data', (data) => {
                const line = data.toString().trim();
                if (line.startsWith('SAP_EVENT:')) {
                    try {
                        const sap = JSON.parse(line.substring(10));
                        console.log(`[AutomationManager] SAP Acknowledgement: ${sap.status} - ${sap.msg}`);
                        backendEmitter.emit('automation:sap:event', {
                            sim: this.currentSim,
                            ...sap
                        });
                    } catch (e) {
                        console.warn('[AutomationManager] Failed to parse SAP event:', line);
                    }
                } else if (line.startsWith('[AHK]')) {
                    console.log(`[AHK-Sidecar] ${line}`);
                }
            });

            this.sidecar.on('close', (code) => {
                console.warn(`[AutomationManager] AHK Sidecar closed with code ${code}`);
                this.sidecar = null;
            });
        } catch (e) {
            console.error('[AutomationManager] Failed to start AHK Sidecar:', e.message);
        }
    }

    /**
     * Dispatch a Universal Command
     * @param {string} command - Command name from UCC
     * @param {Object} params - Command parameters (flat object with sim, amount, location, etc.)
     */
    async dispatch(command, params = {}) {
        // Check if AHK automation is enabled
        if (!this.ahkEnabled) {
            console.log(`[AutomationManager] AHK disabled - blocking command: ${command}`);
            return { ok: false, error: 'AHK_DISABLED', message: 'AHK automation is currently disabled' };
        }

        // Allow override of sim context via params (for testbed compatibility)
        const targetSim = params.sim || this.currentSim;
        
        if (!targetSim) {
            console.warn('[AutomationManager] Attempted dispatch without active sim context.');
            return { ok: false, error: 'NO_SIM_CONTEXT' };
        }

        // Check if command is supported for the target sim
        if (!supportsCommand(targetSim, command)) {
            console.warn(`[AutomationManager] Simulation ${targetSim} does not support command: ${command}`);
            return { ok: false, error: 'COMMAND_NOT_SUPPORTED' };
        }

        // 🔧 FLAT PAYLOAD for AHK Sidecar (expects: command, sim, amount, location, etc. at root level)
        const flatPayload = {
            command,
            sim: targetSim,
            ...params,  // Spread all params (amount, location, windshield, fastRepair, etc.)
            timestamp: Date.now()
        };

        console.log(`[AutomationManager] Dispatching ${command} to ${targetSim}...`, flatPayload);
        backendEmitter.emit('automation:rlc:stage', { ritual: command, stage: 'INTAKE', sim: targetSim });

        // 1. If iRacing, try native SDK broadcast first
        if (targetSim === 'iracing') {
            backendEmitter.emit('automation:rlc:stage', { ritual: command, stage: 'NATIVE_ACTION', sim: targetSim });
            const nativeResult = await this.dispatchNativeIRacing(command, params);
            if (nativeResult.ok) {
                backendEmitter.emit('automation:rlc:stage', { ritual: command, stage: 'ACK', sim: targetSim, status: 'SUCCESS' });
                return nativeResult;
            }
            // If fallback is requested or command not supported natively, continue to AHK
            backendEmitter.emit('automation:rlc:stage', { ritual: command, stage: 'FALLBACK_TO_AHK', sim: targetSim });
        }

        // 3. Memory Mode Actuator (PMR/ACE)
        const cap = Capabilities[targetSim];
        if (cap && cap.actuator === 'memory' && this.sidecar) {
            return await this.dispatchMemory(command, params);
        }

        // 4. Fallback to AHK Sidecar (Legacy/UI)
        if (this.sidecar) {
            backendEmitter.emit('automation:rlc:stage', { ritual: command, stage: 'AHK_ACTION', sim: targetSim });
            this.sidecar.stdin.write(JSON.stringify(flatPayload) + '\n');
            return { ok: true, source: 'AHK_SIDECAR' };
        }

        return { ok: false, error: 'NO_ACTUATOR_AVAILABLE' };
    }

    async dispatchNativeIRacing(command, params) {
        // ... (existing code stays)
        try {
            // N-API Migration: Command support pending in iracing_native.node
             console.warn('[AutomationManager] Native commands via N-API not yet implemented.');
             return { ok: false, error: 'NAPI_CMD_NOT_IMPLEMENTED' };

            /* Legacy Code Remnant - waiting for N-API parity
            const iracingAdapter = require('../../iRacing/adapter/iracing-adapter-native.cjs');
            // Check UniversalCommandContract for mappings
            switch (command) {
                case 'SET_PIT_FUEL':
                    // iRacing SDK: 2 = set fuel, params.amount
                    iracingAdapter.sendCommand(2, params.amount || 0);
                    break;
                case 'EXECUTE_PITSTOP':
                    // iRacing SDK: 1 = request pit
                    iracingAdapter.sendCommand(1, 0);
                    break;
                case 'OPEN_MFD':
                    // We'll use the AHK fallback for MFD (F-keys) as SDK doesn't always expose this cleanly
                    return { ok: false, error: 'FALLBACK_TO_AHK' };
                default:
                    console.warn(`[AutomationManager] iRacing native doesn't support ${command} yet.`);
                    return { ok: false, error: 'COMMAND_NOT_SUPPORTED' };
            }
            return { ok: true, source: 'IRACING_SDK' };
            */
        } catch (e) {
            return { ok: false, error: e.message };
        }
    }

    /**
     * Phase 4: Direct Memory Actuation
     */
    async dispatchMemory(command, params) {
        const anchor = resolveAnchor(this.currentSim, this._getAnchorKeyForCommand(command));
        if (!anchor) {
            return { ok: false, error: 'MEMORY_ANCHOR_NOT_FOUND' };
        }

        // Get Context from Adapter
        let context = null;
        try {
            let AdapterClass = null;
            if (this.currentSim === 'pmr') {
                AdapterClass = require('../../PMR/adapter/standard/pmr-adapter.cjs');
            } else if (this.currentSim === 'acevo' || this.currentSim === 'acc') {
                AdapterClass = require('../../ACE/adapter/ace-adapter.cjs');
            }

            if (AdapterClass) {
                const tempAdapter = new AdapterClass();
                if (tempAdapter.getMemoryContext) {
                    context = tempAdapter.getMemoryContext();
                }
            }
        } catch (e) {
            console.warn('[AutomationManager] Could not get adapter context:', e.message);
        }

        if (!context) return { ok: false, error: 'SIM_CONTEXT_MISSING' };

        // Resolve PID for UDP Lineage
        let pid = 0;
        if (context.lineage === 'udp_injection') {
            pid = this._getPidByName(context.processName);
            if (!pid) return { ok: false, error: 'PROCESS_NOT_FOUND', process: context.processName };
        }

        const payload = {
            command,
            mode: 'memory',
            sim: this.currentSim,
            address: anchor.base !== undefined ? anchor.base : anchor.offset,
            block: anchor.block || null,
            value: params.amount !== undefined ? params.amount : (params.value || 1),
            type: anchor.type || 'Float',
            pid: pid,
            context: context
        };

        backendEmitter.emit('automation:rlc:stage', { ritual: command, stage: 'MEMORY_ACTION', sim: this.currentSim });
        this.sidecar.stdin.write(JSON.stringify(payload) + '\n');
        return { ok: true, source: 'MEMORY_ACTUATOR' };
    }

    _getAnchorKeyForCommand(command) {
        switch (command) {
            case 'SET_PIT_FUEL': return 'pitFuelLiters';
            case 'EXECUTE_PITSTOP': return 'pitRequestFlag';
            default: return null;
        }
    }

    _getPidByName(name) {
        try {
            const output = execSync(`tasklist /FI "IMAGENAME eq ${name}" /NH /FO CSV`).toString();
            const parts = output.split(',');
            if (parts.length > 1) {
                return parseInt(parts[1].replace(/"/g, ''));
            }
        } catch (e) { }
        return null;
    }

    stop() {
        if (this.sidecar) {
            this.sidecar.kill();
            this.sidecar = null;
        }
    }

    getAutomationStatus() {
        return {
            activeSim: this.currentSim,
            sidecarConnected: !!this.sidecar,
            ahkEnabled: this.ahkEnabled,
            supportedCommands: this.currentSim ? Capabilities[this.currentSim]?.supportedCommands : []
        };
    }
}

// Singleton Instance
module.exports = new AutomationManager();

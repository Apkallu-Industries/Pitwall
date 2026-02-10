// electron/ipc/coachingHandlers.cjs
// Handles voice coaching, radio engineer, and AI assistant enable/disable states

const { ipcMain } = require('electron');

// Voice coaching enabled state (persisted in memory, can sync to store)
let voiceEnabled = true;

// Pit Chief (The Organ Grinder) enabled state
let pitChiefEnabled = true;

// Coaching mode (technique coaching ON/OFF within Pit Chief)
let coachingModeEnabled = false;

function registerCoachingHandlers(getBackendProcess) {

    // === VOICE COACHING TOGGLE (TRACK WHISPER / LEGACY) ===
    // When Pit Chief is ON, legacy voice coaching is suppressed at the backend.
    // No mutual exclusivity needed — Pit Chief is the master voice system.
    ipcMain.handle('coaching:setVoiceEnabled', async (_event, enabled) => {
        voiceEnabled = !!enabled;
        console.log(`[IPC] Voice coaching ${voiceEnabled ? 'ENABLED' : 'DISABLED'} (Pit Chief: ${pitChiefEnabled ? 'ON' : 'OFF'})`);

        // Notify backend of state change
        const backendProcess = getBackendProcess();
        if (backendProcess) {
            backendProcess.postMessage({ type: 'coaching:setVoiceEnabled', data: { enabled: voiceEnabled } });
        }
        return { ok: true, enabled: voiceEnabled, pitChiefEnabled };
    });

    ipcMain.handle('coaching:getVoiceEnabled', async () => {
        return { ok: true, enabled: voiceEnabled };
    });

    // === PIT CHIEF (THE ORGAN GRINDER) CONTROLS ===
    // Pit Chief is the master voice system. When enabled, it owns all radio output.
    // Legacy voice coaching (OutlapCoach) is suppressed at the backend when Pit Chief is active.
    ipcMain.handle('coaching:setPitChiefEnabled', async (_event, enabled) => {
        pitChiefEnabled = !!enabled;
        console.log(`[IPC] Pit Chief ${pitChiefEnabled ? 'ENABLED' : 'DISABLED'}`);
        
        const backendProcess = getBackendProcess();
        if (backendProcess) {
            backendProcess.postMessage({ type: 'coaching:setPitChiefEnabled', data: { enabled: pitChiefEnabled } });
        }
        return { ok: true, enabled: pitChiefEnabled, voiceEnabled };
    });

    ipcMain.handle('coaching:getPitChiefEnabled', async () => {
        return { ok: true, enabled: pitChiefEnabled };
    });

    ipcMain.handle('coaching:getPitChiefStatus', async () => {
        const backendProcess = getBackendProcess();
        if (backendProcess) {
            return new Promise((resolve) => {
                const handler = (msg) => {
                    if (msg.type === 'coaching:getPitChiefStatus:response') {
                        clearTimeout(timeout);
                        backendProcess.off('message', handler);
                        resolve(msg.data);
                    }
                };

                const timeout = setTimeout(() => {
                    backendProcess.off('message', handler);
                    resolve({ ok: false, error: 'Status timeout' });
                }, 2000);

                backendProcess.on('message', handler);
                backendProcess.postMessage({ type: 'coaching:getPitChiefStatus' });
            });
        }
        return { ok: false, error: 'Backend not available' };
    });

    // === DRIVER VOICE INPUT (for emotional detection) ===
    ipcMain.handle('coaching:onDriverVoice', async (_event, transcription) => {
        const backendProcess = getBackendProcess();
        if (backendProcess) {
            backendProcess.postMessage({ type: 'coaching:onDriverVoice', data: { transcription } });
        }
        return { ok: true };
    });

    // === COACHING MODE TOGGLE (Technique coaching within Pit Chief) ===
    // When ON: Pit Chief gives corner-by-corner driving technique coaching
    // When OFF: Pit Chief stays quiet on technique, talks strategy/gaps/tyres only
    ipcMain.handle('coaching:setCoachingMode', async (_event, enabled) => {
        coachingModeEnabled = !!enabled;
        console.log(`[IPC] Coaching mode ${coachingModeEnabled ? 'ON - technique coaching active' : 'OFF - technique coaching muted'}`);

        const backendProcess = getBackendProcess();
        if (backendProcess) {
            backendProcess.postMessage({ type: 'coaching:setCoachingMode', data: { enabled: coachingModeEnabled } });
        }
        return { ok: true, enabled: coachingModeEnabled };
    });

    ipcMain.handle('coaching:getCoachingMode', async () => {
        return { ok: true, enabled: coachingModeEnabled };
    });

    console.log('[IPC] Coaching handlers registered (incl. Pit Chief)');
}

module.exports = { registerCoachingHandlers };

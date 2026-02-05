// electron/ipc/coachingHandlers.cjs
// Handles voice coaching, radio engineer, and AI assistant enable/disable states

const { ipcMain } = require('electron');

// Voice coaching enabled state (persisted in memory, can sync to store)
let voiceEnabled = true;

// Pit Chief (The Organ Grinder) enabled state
let pitChiefEnabled = true;

function registerCoachingHandlers(getBackendProcess) {

    // === VOICE COACHING TOGGLE (TRACK WHISPER) ===
    ipcMain.handle('coaching:setVoiceEnabled', async (_event, enabled) => {
        voiceEnabled = !!enabled;
        console.log(`[IPC] Voice coaching ${voiceEnabled ? 'ENABLED' : 'DISABLED'}`);
        
        // Exclusivity: If Coaching (Track Whisper) is ON, Pit Chief (Organ Grinder) is OFF
        if (voiceEnabled && pitChiefEnabled) {
            pitChiefEnabled = false;
            console.log('[IPC] Exclusivity Check: Disabling Pit Chief');
            
            // Sync Pit Chief state change to backend
            const backendProcess = getBackendProcess();
            if (backendProcess) {
                backendProcess.postMessage({ type: 'coaching:setPitChiefEnabled', data: { enabled: false } });
            }
        }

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
    ipcMain.handle('coaching:setPitChiefEnabled', async (_event, enabled) => {
        pitChiefEnabled = !!enabled;
        console.log(`[IPC] Pit Chief ${pitChiefEnabled ? 'ENABLED' : 'DISABLED'}`);

        // Exclusivity: If Pit Chief is ON, Coaching (Track Whisper) is OFF
        if (pitChiefEnabled && voiceEnabled) {
            voiceEnabled = false;
            console.log('[IPC] Exclusivity Check: Disabling Voice Coaching');

            // Sync Voice Coach state change to backend
            const backendProcess = getBackendProcess();
            if (backendProcess) {
                backendProcess.postMessage({ type: 'coaching:setVoiceEnabled', data: { enabled: false } });
            }
        }
        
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

    console.log('[IPC] Coaching handlers registered (incl. Pit Chief)');
}

module.exports = { registerCoachingHandlers };

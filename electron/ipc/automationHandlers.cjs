// electron/ipc/automationHandlers.cjs
const { ipcMain } = require('electron');

// AHK enabled state (persisted in memory, can be synced to store if needed)
let ahkEnabled = true;

function registerAutomationHandlers(getBackendProcess) {

    // === AHK ENABLED TOGGLE ===
    ipcMain.handle('automation:setAhkEnabled', async (_event, enabled) => {
        ahkEnabled = !!enabled;
        console.log(`[IPC] AHK automation ${ahkEnabled ? 'ENABLED' : 'DISABLED'}`);
        
        // Notify backend of state change
        const backendProcess = getBackendProcess();
        if (backendProcess) {
            backendProcess.postMessage({ type: 'automation:setAhkEnabled', data: { enabled: ahkEnabled } });
        }
        return { ok: true, enabled: ahkEnabled };
    });

    ipcMain.handle('automation:getAhkEnabled', async () => {
        return { ok: true, enabled: ahkEnabled };
    });

    ipcMain.handle('automation:get-status', async () => {
        const backendProcess = getBackendProcess();
        if (backendProcess) {
            return new Promise((resolve) => {
                const handler = (msg) => {
                    if (msg.type === 'automation:get-status:response') {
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
                backendProcess.postMessage({ type: 'automation:get-status' });
            });
        }
        return { ok: false, error: 'Backend not available' };
    });

    ipcMain.handle('automation:dispatch', async (_event, { command, params }) => {
        // Check if AHK is enabled before dispatching
        if (!ahkEnabled) {
            console.log(`[IPC] AHK dispatch blocked (disabled): ${command}`);
            return { ok: false, error: 'AHK_DISABLED', message: 'AHK automation is currently disabled' };
        }
        
        const backendProcess = getBackendProcess();
        if (backendProcess) {
            return new Promise((resolve) => {
                const handler = (msg) => {
                    if (msg.type === 'automation:dispatch:response') {
                        clearTimeout(timeout);
                        backendProcess.off('message', handler);
                        resolve(msg.data);
                    }
                };

                const timeout = setTimeout(() => {
                    backendProcess.off('message', handler);
                    resolve({ ok: false, error: 'Dispatch timeout' });
                }, 5000); // 5s for dispatch

                backendProcess.on('message', handler);
                backendProcess.postMessage({ type: 'automation:dispatch', data: { command, params } });
            });
        }
        return { ok: false, error: 'Backend not available' };
    });

    console.log('[IPC] Automation handlers registered');
}

module.exports = { registerAutomationHandlers };

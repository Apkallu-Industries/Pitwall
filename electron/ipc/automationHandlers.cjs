// electron/ipc/automationHandlers.cjs
const { ipcMain } = require('electron');

function registerAutomationHandlers(getBackendProcess) {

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

// src/services/cathedralHealth.cjs
/**
 * Service to aggregate health data from the backend.
 * Provides a unified status for the Launcher's command center.
 */

export async function getSystemHealth() {
    if (!window.electronAPI?.launcher?.getHealth) return null;

    try {
        const health = await window.electronAPI.launcher.getHealth();
        return {
            database: health.mongo?.connected || false,
            steam: health.steam?.connected || false,
            lmStudio: health.lmStudio?.connected || false,
            timestamp: Date.now()
        };
    } catch (err) {
        console.error('[Health] Failed to fetch system health:', err);
        return null;
    }
}

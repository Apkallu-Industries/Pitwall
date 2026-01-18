// Shared Electron API Wrapper
// Type-safe wrapper around window.electronAPI for renderer process

class ElectronAPI {
  constructor() {
    if (!window.electronAPI) {
      console.warn('[ElectronAPI] window.electronAPI not available. Running in browser mode.');
      this.isElectron = false;
    } else {
      this.isElectron = true;
    }
  }

  // ============================================================================
  // Database Operations
  // ============================================================================

  async dbQuery(collection, query) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.db.query(collection, query);
  }

  async dbInsert(collection, data) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.db.insert(collection, data);
  }

  async dbUpdate(collection, query, update) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.db.update(collection, query, update);
  }

  async dbDelete(collection, query) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.db.delete(collection, query);
  }

  async getDbStatus() {
    if (!this.isElectron) return { connected: false };
    return await window.electronAPI.db.getStatus();
  }

  // ============================================================================
  // Session Operations
  // ============================================================================

  async createSession(sessionData) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.sessions.create(sessionData);
  }

  async getSession(sessionId) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.sessions.get(sessionId);
  }

  async listSessions(filters = {}) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.sessions.list(filters);
  }

  async updateSession(sessionId, updates) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.sessions.update(sessionId, updates);
  }

  async deleteSession(sessionId) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.sessions.delete(sessionId);
  }

  // ============================================================================
  // Lap Operations
  // ============================================================================

  async insertLap(lapData) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.laps.insert(lapData);
  }

  async getLap(lapId) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.laps.get(lapId);
  }

  async listLaps(filters = {}) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.laps.list(filters);
  }

  async getBestLaps(trackName, filters = {}) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.laps.getBest(trackName, filters);
  }

  async compareLaps(lapId1, lapId2) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.laps.compare(lapId1, lapId2);
  }

  // ============================================================================
  // Telemetry Operations
  // ============================================================================

  async insertTelemetry(telemetryData) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.telemetry.insert(telemetryData);
  }

  async getTelemetry(filters = {}) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.telemetry.get(filters);
  }

  subscribeTelemetry(callback) {
    if (!this.isElectron) return () => {};
    return window.electronAPI.telemetry.subscribe(callback);
  }

  // ============================================================================
  // Telemetry Adapter Control
  // ============================================================================

  async startAdapter(game) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.adapters.start(game);
  }

  async stopAdapter(game) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.adapters.stop(game);
  }

  async getAdapterStatus(game) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.adapters.status(game);
  }

  async listAdapters() {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.adapters.list();
  }

  async getAllAdapterStats() {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.adapters.statsAll();
  }

  async startAllAdapters() {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.adapters.startAll();
  }

  async stopAllAdapters() {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.adapters.stopAll();
  }

  // ============================================================================
  // Legacy Adapter Control (proxy to legacy WS/HTTP servers)
  // ============================================================================

  async listLegacyAdapters() {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.legacyAdapters.list();
  }

  async startLegacyAdapter(id) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.legacyAdapters.start(id);
  }

  async stopLegacyAdapter(id) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.legacyAdapters.stop(id);
  }

  async statusLegacyAdapter(id) {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.legacyAdapters.status(id);
  }

  async statsAllLegacyAdapters() {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.legacyAdapters.statsAll();
  }

  async stopAllLegacyAdapters() {
    if (!this.isElectron) return { success: false, error: 'Not in Electron' };
    return await window.electronAPI.legacyAdapters.stopAll();
  }

  // ============================================================================
  // App Operations
  // ============================================================================

  async getAppPath(name) {
    if (!this.isElectron) return '';
    return await window.electronAPI.app.getPath(name);
  }

  async getAppVersion() {
    if (!this.isElectron) return '0.0.0';
    return await window.electronAPI.app.getVersion();
  }

  async quitApp() {
    if (!this.isElectron) return;
    return await window.electronAPI.app.quit();
  }

  // ============================================================================
  // Pit Crew & System Operations
  // ============================================================================

  async getHardwareProfile() {
    if (!this.isElectron) return { tier: 'Light', info: {} };
    return await window.electronAPI.system.getHardwareProfile();
  }

  async getLiveMetrics() {
    if (!this.isElectron) return null;
    return await window.electronAPI.system.getLiveMetrics();
  }

  async getRecommendedConfig() {
    if (!this.isElectron) return null;
    return await window.electronAPI.pitcrew.getRecommendedConfig();
  }

  async getAvailableLocalModels() {
    if (!this.isElectron) return [];
    return await window.electronAPI.pitcrew.getAvailableLocalModels();
  }

  async getActiveModelId() {
    if (!this.isElectron) return null;
    return await window.electronAPI.pitcrew.getActiveModelId();
  }

  async getRoster() {
    if (!this.isElectron) return {};
    return await window.electronAPI.pitcrew.getRoster();
  }

  async setRoster(roster) {
    if (!this.isElectron) return { success: false };
    return await window.electronAPI.pitcrew.setRoster(roster);
  }

  // ============================================================================
  // Event Listeners
  // ============================================================================

  on(channel, callback) {
    if (!this.isElectron) return () => {};
    return window.electronAPI.on(channel, callback);
  }

  off(channel, callback) {
    if (!this.isElectron) return;
    window.electronAPI.off(channel, callback);
  }
}

// Export singleton instance
export const electronAPI = new ElectronAPI();
export default electronAPI;

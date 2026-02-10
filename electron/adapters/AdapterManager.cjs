// electron/adapters/AdapterManager.js
// Manages lifecycle of all game telemetry adapters
// Ported to CommonJS

const AccAdapter = require('./acc/AccAdapter.cjs');
const PmrAdapter = require('./pmr/PmrAdapter.cjs');

class AdapterManager {
  constructor(config = {}) {
    this.adapters = new Map();
    this.config = config;
    
    // Database repositories (injected)
    this.sessionRepository = config.sessionRepository;
    this.lapRepository = config.lapRepository;
    this.telemetryRepository = config.telemetryRepository;
    this.dashboardRepository = config.dashboardRepository;
  }

  /**
   * Register an adapter
   */
  registerAdapter(game, AdapterClass, config = {}) {
    if (this.adapters.has(game)) {
      console.warn(`[AdapterManager] Adapter for ${game} already registered`);
      return;
    }

    const adapter = new AdapterClass({
      ...config,
      sessionRepository: this.sessionRepository,
      lapRepository: this.lapRepository,
      telemetryRepository: this.telemetryRepository,
      dashboardRepository: this.dashboardRepository,
    });

    this.adapters.set(game, adapter);
    console.log(`[AdapterManager] ✅ Registered adapter: ${game}`);
  }

  /**
   * Start an adapter
   */
  async startAdapter(game) {
    const adapter = this.adapters.get(game);
    if (!adapter) {
      throw new Error(`Adapter for ${game} not registered`);
    }

    await adapter.start();
    console.log(`[AdapterManager] ✅ Started adapter: ${game}`);
  }

  /**
   * Stop an adapter
   */
  async stopAdapter(game) {
    const adapter = this.adapters.get(game);
    if (!adapter) {
      throw new Error(`Adapter for ${game} not registered`);
    }

    await adapter.stop();
    console.log(`[AdapterManager] ⏹️  Stopped adapter: ${game}`);
  }

  /**
   * Start all adapters
   */
  async startAll() {
    for (const [game, adapter] of this.adapters) {
      try {
        await adapter.start();
        console.log(`[AdapterManager] ✅ Started: ${game}`);
      } catch (error) {
        console.error(`[AdapterManager] ❌ Failed to start ${game}:`, error);
      }
    }
  }

  /**
   * Stop all adapters
   */
  async stopAll() {
    for (const [game, adapter] of this.adapters) {
      try {
        await adapter.stop();
        console.log(`[AdapterManager] ⏹️  Stopped: ${game}`);
      } catch (error) {
        console.error(`[AdapterManager] ❌ Failed to stop ${game}:`, error);
      }
    }
  }

  /**
   * Get adapter by game
   */
  getAdapter(game) {
    return this.adapters.get(game);
  }

  /**
   * Get all adapter stats
   */
  getAllStats() {
    const stats = {};
    for (const [game, adapter] of this.adapters) {
      stats[game] = adapter.getStats();
    }
    return stats;
  }

  /**
   * Print stats for all adapters
   */
  printAllStats() {
    for (const [game, adapter] of this.adapters) {
      adapter.printStats();
    }
  }

  /**
   * Get list of registered adapters
   */
  getAdapters() {
    return Array.from(this.adapters.values());
  }

  /**
   * Get list of registered adapter names
   */
  getRegisteredAdapters() {
    return Array.from(this.adapters.keys());
  }
}

// Singleton instance
let instance = null;

function getAdapterManager() {
  if (!instance) {
    instance = new AdapterManager();
  }
  return instance;
}

function initializeAdapters(config) {
  const manager = getAdapterManager();
  
  // Set repositories
  manager.sessionRepository = config.sessionRepository;
  manager.lapRepository = config.lapRepository;
  manager.telemetryRepository = config.telemetryRepository;
  manager.dashboardRepository = config.dashboardRepository;

  // Register ACC adapter
  manager.registerAdapter('ACC', AccAdapter, {
    game: 'ACC',
    udpPort: config.accUdpPort || 3025,
    wsPort: config.accWsPort || 3021,
    httpPort: config.accHttpPort || 3022,
  });

  // Register ACEVO adapter (reuse Kunos logic)
  manager.registerAdapter('ACEVO', AccAdapter, {
    game: 'ACEVO',
    udpPort: config.accUdpPort || 3025,
    wsPort: config.accWsPort || 3021,
    httpPort: config.accHttpPort || 3022,
  });


  // Register PMR adapter
  manager.registerAdapter('PMR', PmrAdapter, {
    udpPort: config.pmrUdpPort || 7576,
    wsPort: config.pmrWsPort || 3021,
    sessionRepository: config.sessionRepository,
    lapRepository: config.lapRepository,
    telemetryRepository: config.telemetryRepository,
  });

  // Register SimHub Relay adapter
  const SimHubRelayAdapter = require('./SimHubRelayAdapter.cjs');
  manager.registerAdapter('SimHubRelay', SimHubRelayAdapter, {
    udpPort: config.simhubRelayPort || 20778, // Default target from user's image
    wsPort: config.simhubWsPort || 3021,
    sessionRepository: config.sessionRepository,
    lapRepository: config.lapRepository,
    telemetryRepository: config.telemetryRepository,
  });

  // Register iRacing Deep Adapter
  const IRacingAdapter = require('./iracing/IRacingAdapter.cjs');
  manager.registerAdapter('IRacing', IRacingAdapter, {
    wsPort: config.iracingWsPort || 3021, // Shared WS port for Cathedral UI
    sessionRepository: config.sessionRepository,
    lapRepository: config.lapRepository,
    telemetryRepository: config.telemetryRepository,
  });

  // Future: Register LMU, etc.

  return manager;
}

module.exports = {
  AdapterManager,
  getAdapterManager,
  initializeAdapters,
};

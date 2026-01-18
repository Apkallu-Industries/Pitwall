// electron/adapters/iracing/IRacingAdapter.js
// iRacing Telemetry Adapter (Proxy to backend native reader)
// Ported to CommonJS

const BaseTelemetryAdapter = require('../BaseTelemetryAdapter.cjs');
const axios = require('axios');
const { mapTelemetry } = require('../../utils/telemetryMapper.cjs');
const iracingProfile = require('../../../iRacing/telemetry-profile.cjs');

class IRacingAdapter extends BaseTelemetryAdapter {
  constructor(config = {}) {
    super({
      game: 'IRacing',
      wsPort: config.wsPort || 3021,
      ...config,
    });

    this.backendUrl = `http://127.0.0.1:${process.env.TELEMETRY_PORT || 3001}`;
  }

  /**
   * Start the adapter (calls backend to attach to shared memory)
   */
  async start() {
    console.log(`[iRacing] Requesting backend to start native ingest...`);
    
    try {
      const response = await axios.post(`${this.backendUrl}/api/telemetry`, {
        action: 'start',
        game: 'iracing'
      });

      if (response.data.success) {
        this.isRunning = true;
        // Start high-level processing if needed (e.g. for persistence)
        // Note: For iRacing, we might need a separate listener for the samples
        // coming from the backend if it's not already broadcasting them.
        console.log(`[iRacing] ✅ Native ingest started via backend`);
      } else {
        throw new Error(response.data.error || 'Unknown backend error');
      }
    } catch (error) {
      console.error(`[iRacing] ❌ Failed to start:`, error.message);
      throw error;
    }
  }

  /**
   * Stop the adapter
   */
  async stop() {
    console.log(`[iRacing] Requesting backend to stop native ingest...`);
    
    try {
      await axios.post(`${this.backendUrl}/api/telemetry`, {
        action: 'stop',
        game: 'iracing'
      });
      this.isRunning = false;
      console.log(`[iRacing] ⏹️  Native ingest stopped`);
    } catch (error) {
      console.warn(`[iRacing] Stop warning:`, error.message);
    }
  }

  /**
   * Normalize data - iRacing data is normalized in the backend or here
   * For the prototype, we assume the backend sends a basic unified structure.
   */

normalizeToUnified(data) {
  if (data.game !== 'iracing') return null;
  // Use generic mapper to convert raw sample to unified format based on profile
  const unified = mapTelemetry(data.sample, iracingProfile);
  // Add provenance info
  return {
    game: 'IRacing',
    timestamp: data.ts || Date.now(),
    ...unified,
    provenance: {
      source: 'iRacing',
      adapter: 'IRacingDeepAdapter',
      version: '1.0.0'
    }
  };
}
  
  // Disable UDP listener for this adapter as backend handles it
  async startUdpListener() {
    return Promise.resolve();
  }
}

module.exports = IRacingAdapter;

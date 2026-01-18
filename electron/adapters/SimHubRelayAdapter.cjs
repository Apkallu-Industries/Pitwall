// electron/adapters/SimHubRelayAdapter.js
// Universal SimHub UDP Relay Adapter
// Acts as a "Discovery Sniffer" to identify and import telemetry from third-party relays

const BaseTelemetryAdapter = require('./BaseTelemetryAdapter.cjs');
const { getAdapterManager } = require('./AdapterManager.cjs');

class SimHubRelayAdapter extends BaseTelemetryAdapter {
  constructor(config = {}) {
    super({
      game: 'SimHubRelay',
      udpPort: config.udpPort || 20778, // Default target from user's image
      wsPort: config.wsPort || 3021,
      ...config,
    });

    this.detectedGame = null;
    this.packetCount = 0;
    this.discoveryMode = true;
  }

  /**
   * Parse UDP packet and attempt to detect game signature
   */
  parseUdpPacket(buffer) {
    this.packetCount++;

    // 1. Try to detect signature if not already locked to a game
    if (!this.detectedGame || this.packetCount % 100 === 0) {
      this.detectGameSignature(buffer);
    }

    // 2. Delegate to specific parsers based on detection
    try {
      if (this.detectedGame === 'ACC') {
        const json = buffer.toString('utf8');
        return { type: 'ACC', data: JSON.parse(json) };
      }
      
      if (this.detectedGame === 'PMR') {
        return { type: 'PMR', data: buffer }; // Raw buffer for PMR parser
      }

      if (this.detectedGame === 'F1') {
        return { type: 'F1', data: buffer }; // Future: F1 parser
      }

      return { type: 'Unknown', size: buffer.length, hex: buffer.slice(0, 16).toString('hex') };
    } catch (error) {
      return { type: 'ParseError', error: error.message };
    }
  }

  /**
   * Identify game by packet format/content
   */
  detectGameSignature(buffer) {
    if (!buffer || buffer.length < 10) return;

    // 1. ACC signature (JSON)
    try {
      const str = buffer.toString('utf8');
      if (str.startsWith('{') && str.includes('"type":')) {
        if (this.detectedGame !== 'ACC') {
          console.log(`[SimHubRelay] 🎯 Detected ACC signature (JSON)`);
          this.detectedGame = 'ACC';
        }
        return;
      }
    } catch (e) {}

    // 2. F1 series signature (Starts with 2-byte m_packetFormat)
    // Common formats: 2021, 2022, 2023, 2024
    if (buffer.length >= 24) { // Minimum header size
      const format = buffer.readUInt16LE(0);
      if (format >= 2018 && format <= 2030) {
        if (this.detectedGame !== 'F1') {
          console.log(`[SimHubRelay] 🎯 Detected F1 ${format} signature`);
          this.detectedGame = 'F1';
        }
        return;
      }
    }

    // 3. PMR signature (XML-like or specific header)
    try {
      const head = buffer.toString('utf8', 0, 100);
      if (head.includes('<PMR') || head.includes('<Telemetry') || head.includes('<Racing')) {
        if (this.detectedGame !== 'PMR') {
          console.log(`[SimHubRelay] 🎯 Detected Primal Racing signature`);
          this.detectedGame = 'PMR';
        }
        return;
      }
    } catch (e) {}

    if (this.discoveryMode && this.packetCount < 10) {
      console.log(`[SimHubRelay] 🔍 Sniffing packet: Size=${buffer.length}, Hex=${buffer.slice(0, 8).toString('hex')}`);
    }
  }

  /**
   * Normalize based on detected game
   */
  normalizeToUnified(packet) {
    if (!packet || packet.type === 'Unknown') return null;

    // Bridge to existing adapters' normalization logic where possible
    const manager = getAdapterManager();

    if (packet.type === 'ACC') {
      const accAdapter = manager.getAdapter('ACC');
      if (accAdapter) {
        const unified = accAdapter.normalizeToUnified(packet.data);
        // Sync session state
        this.currentSession = accAdapter.currentSession;
        return unified;
      }
    }

    if (packet.type === 'PMR') {
      const pmrAdapter = manager.getAdapter('PMR');
      if (pmrAdapter) {
        const pPacket = pmrAdapter.parseUdpPacket(packet.data);
        const unified = pmrAdapter.normalizeToUnified(pPacket);
        // Sync session state
        this.currentSession = pmrAdapter.currentSession;
        return unified;
      }
    }

    return null;
  }

  /**
   * Statistics override to include detection info
   */
  getStats() {
    const stats = super.getStats();
    
    // Calculate "Firehose" health (packets per second)
    const pps = stats.performance?.rates?.packetsPerSec || 0;
    const firehoseStatus = pps > 50 ? 'Healthy' : pps > 0 ? 'Light' : 'Idle';

    return {
      ...stats,
      detectedGame: this.detectedGame,
      discoveryMode: this.discoveryMode,
      relayPort: this.udpPort,
      firehose: {
        status: firehoseStatus,
        ratePps: pps.toFixed(1),
        totalPackets: this.packetCount,
        integrityLocked: !!this.detectedGame
      }
    };
  }
}

module.exports = SimHubRelayAdapter;

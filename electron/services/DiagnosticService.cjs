// Cathedral Diagnostic Service - Sovereignty & Integrity Auditing

const dgram = require('dgram');
const { getAdapterManager } = require('../adapters/AdapterManager.cjs');

class DiagnosticService {
  constructor() {
    this.manifestVersion = '1.1.0';
    this.wellKnownPorts = {
      f1: 20777,
      acc: 9000, // Common ACC UDP
      lmu: 5606, // Example
      simhub_relay: 20778
    };
  }

  /**
   * Check if a UDP port is in use
   */
  async checkPortBusy(port) {
    return new Promise((resolve) => {
      const socket = dgram.createSocket('udp4');
      socket.once('error', (err) => {
        if (err.code === 'EADDRINUSE') {
          resolve(true);
        } else {
          resolve(false);
        }
      });
      socket.once('listening', () => {
        socket.close();
        resolve(false);
      });
      try {
        socket.bind(port);
      } catch (e) {
        resolve(true);
      }
    });
  }

  /**
   * Perform a full system audit of the telemetry layer
   */
  async performAudit() {
    const manager = getAdapterManager();
    const relayAdapter = manager.getAdapter('SimHubRelay');
    const results = {
      timestamp: new Date().toISOString(),
      manifestVersion: this.manifestVersion,
      complianceStatus: 'Pending',
      checks: []
    };

    // 1. Check SimHub Relay Adapter Status
    if (!relayAdapter) {
      results.checks.push({
        id: 'adapter_exists',
        name: 'Relay Adapter Registration',
        status: 'Fail',
        message: 'SimHubRelayAdapter is not registered in AdapterManager.'
      });
    } else {
      const stats = relayAdapter.getStats();
      results.checks.push({
        id: 'adapter_running',
        name: 'Relay Discovery Process',
        status: stats.isRunning ? 'Pass' : 'Warning',
        message: stats.isRunning ? 'Sniffer is active and listening.' : 'Sniffer is registered but stopped.'
      });

      // 2. Check Port Bindings
      results.checks.push({
        id: 'port_binding',
        name: 'UDP Port Binding',
        status: stats.isRunning ? 'Pass' : 'Fail',
        message: stats.isRunning ? `Successfully bound to target port ${stats.relayPort}.` : `Failed to bind to port ${stats.relayPort}.`
      });

      // 3. Check "Firehose" Status (Traffic flow)
      const firehose = stats.firehose || {};
      results.checks.push({
        id: 'telemetry_flow',
        name: 'Telemetry Firehose',
        status: (firehose.status === 'Healthy' || firehose.status === 'Light') ? 'Pass' : 'Warning',
        message: firehose.status === 'Idle' ? 'Listening but no packets detected.' : `Active stream detected (${firehose.ratePps} PPS).`
      });

      // 4. Check Signature Lock
      results.checks.push({
        id: 'signature_lock',
        name: 'Manifest Signature Match',
        status: firehose.integrityLocked ? 'Pass' : 'Warning',
        message: firehose.integrityLocked ? `Locked to ${stats.detectedGame} signature.` : 'Searching for game signature...'
      });

      // 5. Port Collision Audit (Advanced)
      const gamePort = stats.detectedGame === 'F1' ? 20777 : null;
      if (gamePort) {
        const isBusy = await this.checkPortBusy(gamePort);
        results.checks.push({
          id: 'port_collision',
          name: 'Upstream Port Conflict',
          status: isBusy ? 'Pass' : 'Warning', // If busy, SimHub likely has it. If NOT busy, SimHub isn't listening!
          message: isBusy ? `Source port ${gamePort} is occupied (Likely by SimHub).` : `Source port ${gamePort} is idle. Is SimHub running?`
        });
      }

      // 6. Session Provenance
      results.checks.push({
        id: 'session_sync',
        name: 'Context Provenance',
        status: stats.session ? 'Pass' : 'Warning',
        message: stats.session ? `Syncing with Session: ${stats.session.sessionId.slice(0, 8)}...` : 'No active session context metadata.'
      });
    }

    // Determine overall compliance
    const statusCounts = results.checks.reduce((acc, c) => {
      acc[c.status] = (acc[c.status] || 0) + 1;
      return acc;
    }, {});

    if (statusCounts.Fail) {
      results.complianceStatus = 'Insecure';
    } else if (statusCounts.Warning) {
      results.complianceStatus = 'Degraded';
    } else {
      results.complianceStatus = 'Sovereign';
    }

    return results;
  }
}

// Singleton instance
const diagnosticService = new DiagnosticService();
module.exports = diagnosticService;

// electron/adapters/BaseTelemetryAdapter.js
// Base class for all telemetry adapters
// Ported to CommonJS

const { WebSocketServer } = require('ws');
const dgram = require('dgram');
const { BrowserWindow } = require('electron');
const RingBuffer = require('./utils/RingBuffer.cjs');
const BatchQueue = require('./utils/BatchQueue.cjs');
const ObjectPool = require('./utils/ObjectPool.cjs');
const PerformanceMonitor = require('./utils/PerformanceMonitor.cjs');
const TelemetryCalculator = require('../services/TelemetryCalculator.cjs');
const steamManager = require('../steam/SteamManager.cjs');
const dnaLearningService = require('../services/dna-learning-service.cjs');
const IPC_CHANNELS = require('../ipcChannels.cjs');

class BaseTelemetryAdapter {
  constructor(config) {
    this.game = config.game; // 'ACC', 'PMR', 'LMU', etc.
    this.udpPort = config.udpPort;
    this.wsPort = config.wsPort;
    this.httpPort = config.httpPort;
    
    // Ring buffer for high-frequency telemetry
    this.ringBuffer = new RingBuffer(config.bufferSize || 1000);
    
    // Batch queue for database writes - RELAXED for performance
    this.dbQueue = new BatchQueue({
      maxSize: config.batchSize || 100,
      maxWaitMs: config.batchWaitMs || 2000,
      onFlush: (batch) => this.flushToDatabase(batch),
    });
    
    // Object pool for telemetry objects
    this.telemetryPool = new ObjectPool(
      () => ({}),
      { initialSize: 100, maxSize: 1000 }
    );
    
    // Performance monitoring
    this.perfMonitor = new PerformanceMonitor({
      windowSize: 1000,
      enabled: config.enableMetrics !== false,
    });
    
    // WebSocket server and clients
    this.wss = null;
    this.wsClients = new Set();
    
    // UDP socket
    this.udpSocket = null;
    
    // Session tracking
    this.currentSession = null;
    
    // State
    this.isRunning = false;
    this.processingLoopHandle = null;
    
    // UI throttling (15Hz updates to reduce IPC overhead)
    this.uiUpdateIntervalMs = config.uiUpdateIntervalMs || 66; // ~15Hz
    this.lastUiUpdate = 0;
    
    // Database repositories (injected)
    this.sessionRepository = config.sessionRepository;
    this.lapRepository = config.lapRepository;
    this.telemetryRepository = config.telemetryRepository;
    
    // Telemetry calculator for derived metrics
    this.calculator = new TelemetryCalculator();
    this.previousSample = null;
    this.lastSample = null;
  }

  // ============================================================================
  // Abstract Methods - Must be implemented by game-specific adapters
  // ============================================================================

  /**
   * Parse game-specific UDP packet
   * @param {Buffer} buffer - Raw UDP packet
   * @returns {Object} Parsed packet data
   */
  parseUdpPacket(buffer) {
    throw new Error('parseUdpPacket() must be implemented by subclass');
  }

  /**
   * Normalize game-specific data to unified format
   * @param {Object} gameData - Game-specific telemetry data
   * @returns {Object} Unified telemetry format
   */
  normalizeToUnified(gameData) {
    throw new Error('normalizeToUnified() must be implemented by subclass');
  }

  /**
   * Enrich telemetry with game-specific calibration/metadata
   * @param {Object} data - Normalized telemetry data
   * @returns {Object} Enriched telemetry data
   */
  enrichTelemetry(data) {
    // Optional - can be overridden
    return data;
  }

  // ============================================================================
  // Core Adapter Lifecycle
  // ============================================================================

  /**
   * Start the adapter
   */
  async start() {
    if (this.isRunning) {
      console.warn(`[${this.game}] Adapter already running`);
      return;
    }

    console.log(`[${this.game}] Starting telemetry adapter...`);

    // Start WebSocket server
    await this.startWebSocketServer();

    // Start UDP listener
    await this.startUdpListener();

    // Set running state BEFORE starting processing loop (fixes race condition)
    this.isRunning = true;

    // Start processing loop
    this.startProcessingLoop();

    console.log(`[${this.game}] ✅ Adapter started successfully`);
    console.log(`[${this.game}]    UDP: ${this.udpPort}`);
    console.log(`[${this.game}]    WS:  ${this.wsPort}`);
  }

  /**
   * Stop the adapter
   */
  async stop() {
    if (!this.isRunning) return;

    console.log(`[${this.game}] Stopping adapter...`);

    this.isRunning = false;

    // Stop processing loop
    if (this.processingLoopHandle) {
      clearTimeout(this.processingLoopHandle);
      this.processingLoopHandle = null;
    }

    // Flush remaining data
    await this.dbQueue.forceFlush();

    // Close UDP socket
    if (this.udpSocket) {
      this.udpSocket.close();
      this.udpSocket = null;
    }

    // Close WebSocket server
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }

    console.log(`[${this.game}] ✅ Adapter stopped`);
  }

  // ============================================================================
  // UDP Listener
  // ============================================================================

  async startUdpListener() {
    return new Promise((resolve, reject) => {
      // Create socket with reuseAddr: true to allow multiple listeners on the same port
      this.udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

      this.udpSocket.on('message', (msg) => {
        this.perfMonitor.increment('packetsReceived');
        
        try {
          // Parse packet
          const parsed = this.perfMonitor.measure('udpParse', () => 
            this.parseUdpPacket(msg)
          );

          // Write to ring buffer
          this.ringBuffer.write(parsed);
        } catch (error) {
          this.perfMonitor.increment('errors');
          console.error(`[${this.game}] UDP parse error:`, error.message);
        }
      });

      this.udpSocket.on('error', (err) => {
        console.error(`[${this.game}] UDP error:`, err);
        // Don't reject if we are already running (could be a minor socket error)
        if (!this.isRunning) reject(err);
      });

      this.udpSocket.bind(this.udpPort, '0.0.0.0', () => {
        console.log(`[${this.game}] UDP listener on 0.0.0.0:${this.udpPort} (reuseAddr: true)`);
        resolve();
      });
    });
  }

  // ============================================================================
  // WebSocket Server
  // ============================================================================

  async startWebSocketServer() {
    return new Promise((resolve) => {
      this.wss = new WebSocketServer({ port: this.wsPort });

      this.wss.on('connection', (ws) => {
        console.log(`[${this.game}] WebSocket client connected`);
        this.wsClients.add(ws);

        // Send hello message
        this.safeSend(ws, {
          type: 'hello',
          data: {
            adapter: this.game,
            version: '1.0.0',
            timestamp: Date.now(),
          },
        });

        ws.on('close', () => {
          this.wsClients.delete(ws);
          console.log(`[${this.game}] WebSocket client disconnected`);
        });

        ws.on('error', () => {
          this.wsClients.delete(ws);
        });
      });

      this.wss.on('listening', () => {
        console.log(`[${this.game}] WebSocket server on port ${this.wsPort}`);
        resolve();
      });
    });
  }

  /**
   * Safely send message to WebSocket client
   */
  safeSend(ws, obj) {
    try {
      if (ws.readyState === 1) { // OPEN
        ws.send(JSON.stringify(obj));
      }
    } catch (error) {
      // Ignore send errors
    }
  }

  // ============================================================================
  // Processing Loop
  // ============================================================================

  startProcessingLoop() {
    const process = async () => {
      if (!this.isRunning) return;

      try {
        // Read batch from ring buffer
        const batch = this.ringBuffer.readBatch(50);

        if (batch.length > 0) {
          // Process each packet
          for (const packet of batch) {
            await this.processPacket(packet);
          }

          this.perfMonitor.increment('packetsProcessed', batch.length);
        }
      } catch (error) {
        this.perfMonitor.increment('errors');
        console.error(`[${this.game}] Processing error:`, error);
      }

      // Continue loop with a larger delay to yield significant CPU to the Game
      this.processingLoopHandle = setTimeout(process, 10);
    };

    process();
  }

  /**
   * Process a single telemetry packet
   */
  async processPacket(packet) {
    // Normalize to unified format
    const sample = await this.perfMonitor.measure('normalize', () =>
      this.normalizeToUnified(packet)
    );
    if (!sample) return;

    // Calculate derived metrics
    const derived = await this.perfMonitor.measure('calculate', () =>
      this.calculator.processSample(sample, this.previousSample)
    );
    this.previousSample = sample;

    // Create enriched packet with both sample and derived metrics
    const enriched = {
      sample,
      derived,
      timestamp: Date.now(),
    };

    // Apply game-specific enrichment
    const gameEnriched = this.enrichTelemetry(enriched);
    if (!gameEnriched) return;

    // Pulse DNA Learning (using sample data)
    this.applyDNALearning(gameEnriched.sample);

    // Update last sample (wrapped format)
    this.lastSample = gameEnriched;

    // Broadcast to UI (throttled)
    this.broadcastToClients(gameEnriched);

    // Queue for database (batched)
    this.dbQueue.push(gameEnriched);
  }

  /**
   * Pulse the DNA Learning engine with a new telemetry frame.
   * Can be called manually by subclasses if they override processPacket.
   */
  applyDNALearning(enriched) {
    if (!enriched) return;
    
    // DNA Learning: Analyze frame for style markers
    const dnaMarkers = dnaLearningService.processFrame(enriched);
    if (dnaMarkers) {
      this.broadcastToClients({
        type: 'dna-insight',
        markers: dnaMarkers,
        timestamp: Date.now()
      });
    }
  }

  // ============================================================================
  // UI Broadcasting
  // ============================================================================

  broadcastToClients(data) {
    const now = Date.now();

    // Throttle UI updates to ~30Hz
    if (now - this.lastUiUpdate < this.uiUpdateIntervalMs) {
      return; // Skip this frame
    }

    this.lastUiUpdate = now;

    // DEBUG: Confirm broadcast is being called
    if (!this._broadcastLog) this._broadcastLog = 0;
    if (this._broadcastLog % 600 === 0) {
      const windows = BrowserWindow.getAllWindows();
      console.log(`[${this.game}] 📡 Broadcasting telemetry to ${windows.length} window(s). Sample speed: ${data?.sample?.speed}, RPM: ${data?.sample?.rpm}`);
    }
    this._broadcastLog++;

    // Broadcast via IPC to renderer windows (for UI components)
    try {
      const windows = BrowserWindow.getAllWindows();
      for (const win of windows) {
        if (!win.isDestroyed()) {
          win.webContents.send(IPC_CHANNELS.TELEMETRY_UPDATE, data);
          // Also broadcast on iracing:telemetryFrame for compatibility with existing sensor components
          win.webContents.send('iracing:telemetryFrame', data);
        }
      }
    } catch (err) {
      // Ignore IPC errors
    }

    // Broadcast via WebSocket (for external clients)
    this.perfMonitor.measure('wsBroadcast', () => {
      const payload = {
        type: 'telemetry',
        data: data,
      };

      for (const client of this.wsClients) {
        this.safeSend(client, payload);
      }

      this.perfMonitor.increment('wsMessages', this.wsClients.size);
    });
  }

  // ============================================================================
  // Database Persistence
  // ============================================================================

  async flushToDatabase(batch) {
    if (!this.telemetryRepository) {
      console.warn(`[${this.game}] No telemetry repository configured`);
      return;
    }

    await this.perfMonitor.measure('dbWrite', async () => {
      try {
        // Insert batch
        for (const telemetry of batch) {
          await this.telemetryRepository.insert(telemetry);
        }

        this.perfMonitor.increment('dbWrites', batch.length);
      } catch (error) {
        this.perfMonitor.increment('errors');
        console.error(`[${this.game}] DB write error:`, error);
      }
    });
  }

  // ============================================================================
  // Session Management
  // ============================================================================

  async createSession(sessionData) {
    if (!this.sessionRepository) return null;

    try {
      const session = await this.sessionRepository.create({
        game: this.game,
        steamId: steamManager.currentUser?.steamid || null,
        ...sessionData,
      });

      this.currentSession = session;
      console.log(`[${this.game}] 📝 Session created: ${session.sessionId}`);
      return session;
    } catch (error) {
      console.error(`[${this.game}] Session creation error:`, error);
      return null;
    }
  }

  async endSession() {
    if (!this.currentSession) return;

    try {
      await this.sessionRepository.update(this.currentSession.sessionId, {
        endTime: new Date(),
      });

      console.log(`[${this.game}] 🏁 Session ended: ${this.currentSession.sessionId}`);
      this.currentSession = null;
    } catch (error) {
      console.error(`[${this.game}] Session end error:`, error);
    }
  }

  // ============================================================================
  // Statistics & Monitoring
  // ============================================================================

  getStats() {
    const perfStats = this.perfMonitor.getStats();
    const bufferStats = this.ringBuffer.getStats();
    const queueStats = this.dbQueue.getStats();
    const poolStats = this.telemetryPool.getStats();

    return {
      game: this.game,
      isRunning: this.isRunning,
      session: this.currentSession,
      wsClients: this.wsClients.size,
      performance: perfStats,
      buffer: bufferStats,
      dbQueue: queueStats,
      objectPool: poolStats,
    };
  }

  printStats() {
    const stats = this.getStats();
    console.log(`\n[${this.game}] ═══════════════════════════════════════`);
    console.log(`  Packets: ${stats.performance.metrics.packetsReceived} received, ${stats.performance.metrics.packetsProcessed} processed`);
    console.log(`  Rate: ${stats.performance.rates.packetsPerSec.toFixed(1)} pkt/s`);
    console.log(`  Drop Rate: ${stats.performance.rates.dropRate.toFixed(2)}%`);
    console.log(`  Buffer: ${stats.buffer.count}/${stats.buffer.size} (${stats.buffer.utilization.toFixed(1)}%)`);
    console.log(`  DB Queue: ${stats.dbQueue.queueSize}/${stats.dbQueue.maxSize}`);
    console.log(`  WS Clients: ${stats.wsClients}`);
    console.log(`  Avg Timings: parse=${stats.performance.timings.udpParse.avg.toFixed(2)}ms, db=${stats.performance.timings.dbWrite.avg.toFixed(2)}ms`);
    console.log(`═══════════════════════════════════════\n`);
  }
}

module.exports = BaseTelemetryAdapter;

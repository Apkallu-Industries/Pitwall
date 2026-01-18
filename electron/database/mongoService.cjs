// MongoDB Service
// Handles connection, initialization, and provides database instance
// Ported to CommonJS

const { MongoClient } = require('mongodb');

class MongoService {
  constructor() {
    this.client = null;
    this.db = null;
    this.isConnected = false;

    // Get connection details from environment or use defaults
    this.uri = process.env.MONGODB_URI || 'mongodb://localhost:27017';
    this.dbName = process.env.MONGODB_DB || 'ddre';
  }

  /**
   * Connect to MongoDB
   */
  async connect() {
    if (this.isConnected && this.client) {
      console.log('[MongoDB] Already connected');
      return this.db;
    }

    try {
      console.log(`[MongoDB] Connecting to ${this.uri}...`);

      this.client = new MongoClient(this.uri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 10000,
      });

      await this.client.connect();
      this.db = this.client.db(this.dbName);
      this.isConnected = true;

      console.log(`[MongoDB] ✅ Connected to database: ${this.dbName}`);

      // Initialize schema (create indexes)
      await this.initializeSchema();

      return this.db;
    } catch (error) {
      console.error('[MongoDB] ❌ Connection failed:', error.message);
      this.isConnected = false;
      throw error;
    }
  }

  /**
   * Initialize database schema and indexes
   */
  async initializeSchema() {
    if (!this.db) {
      throw new Error('Database not connected');
    }

    try {
      console.log('[MongoDB] Initializing schema...');

      // Sessions collection
      const sessions = this.db.collection('sessions');
      await sessions.createIndex({ sessionId: 1 }, { unique: true });
      await sessions.createIndex({ trackName: 1 });
      await sessions.createIndex({ game: 1 });
      await sessions.createIndex({ startTime: -1 });
      await sessions.createIndex({ driverName: 1 });

      // Laps collection
      const laps = this.db.collection('laps');
      await laps.createIndex({ sessionId: 1, lapNumber: 1 }, { unique: true });
      await laps.createIndex({ trackName: 1, carModel: 1 });
      await laps.createIndex({ lapTimeMs: 1 });
      await laps.createIndex({ isValid: 1 });
      await laps.createIndex({ driverName: 1 });

      // Telemetry collection
      const telemetry = this.db.collection('telemetry');
      await telemetry.createIndex({ sessionId: 1, timestamp: 1 });
      await telemetry.createIndex({ sessionId: 1, lapNumber: 1 });
      await telemetry.createIndex({ timestamp: -1 });

      // Cars collection
      const cars = this.db.collection('cars');
      await cars.createIndex({ carId: 1 }, { unique: true });
      await cars.createIndex({ game: 1, carModel: 1 });

      // Drivers collection
      const drivers = this.db.collection('drivers');
      await drivers.createIndex({ driverName: 1 }, { unique: true });

      // Setup Timeline collection (Phase 6: Chronicle)
      const setupTimeline = this.db.collection('setup_timeline');
      await setupTimeline.createIndex({ sessionId: 1, timestamp: 1 });
      await setupTimeline.createIndex({ steamId: 1, timestamp: -1 });
      await setupTimeline.createIndex({ eventType: 1 });
      await setupTimeline.createIndex({ 'setupSnapshot.track': 1, 'setupSnapshot.car': 1 });

      // User Settings collection (Cathedral Identity Layer)
      // Cathedral Law: "User identity governs persistence. No identity, no persistence."
      const userSettings = this.db.collection('user_settings');
      await userSettings.createIndex({ steamId: 1 }, { unique: true });

      console.log('[MongoDB] ✅ Schema initialized (indexes created)');
    } catch (error) {
      console.error('[MongoDB] ❌ Schema initialization failed:', error.message);
      throw error;
    }
  }

  /**
   * Get database instance
   */
  getDb() {
    if (!this.db) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.db;
  }

  /**
   * Get connection status
   */
  getStatus() {
    return {
      connected: this.isConnected,
      uri: this.uri.replace(/\/\/.*@/, '//<credentials>@'), // Hide credentials
      database: this.dbName,
      timestamp: Date.now(),
    };
  }

  /**
   * Disconnect from MongoDB
   */
  async disconnect() {
    if (this.client) {
      try {
        await this.client.close();
        this.isConnected = false;
        this.db = null;
        this.client = null;
        console.log('[MongoDB] Disconnected');
      } catch (error) {
        console.error('[MongoDB] Error during disconnect:', error.message);
        throw error;
      }
    }
  }

  /**
   * Health check - ping the database
   */
  async healthCheck() {
    if (!this.db) {
      return { healthy: false, error: 'Not connected' };
    }

    try {
      await this.db.admin().ping();
      return { healthy: true, timestamp: Date.now() };
    } catch (error) {
      return { healthy: false, error: error.message, timestamp: Date.now() };
    }
  }
}

// Export singleton instance
const mongoService = new MongoService();
module.exports = mongoService;

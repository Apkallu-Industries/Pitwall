// backend/services/PersistenceService.cjs (moved to shared/services)
class PersistenceService {
  constructor() {
    this.connected = false;
    this.db = null;
  }

  async connect(uri) {
    if (this.connected) return { success: true };
    try {
      const { MongoClient } = await import('mongodb');
      const client = new MongoClient(uri, { useUnifiedTopology: true });
      await client.connect();
      this.db = client.db('ddre');
      this.connected = true;
      console.log('[PersistenceService] MongoDB Connected.');
      return { success: true };
    } catch (e) {
      console.error('[PersistenceService] Failed to connect to MongoDB:', e.message);
      return { success: false, error: e.message };
    }
  }

  async getCollection(name) {
    if (!this.connected) throw new Error('Not connected');
    return this.db.collection(name);
  }

  /**
   * Generic KV Get
   */
  async get(key) {
    try {
      const col = await this.getCollection('settings');
      const doc = await col.findOne({ key });
      return doc ? doc.value : null;
    } catch (e) {
      console.error(`[PersistenceService] Error getting ${key}:`, e.message);
      return null;
    }
  }

  /**
   * Generic KV Set
   */
  async set(key, value) {
    try {
      const col = await this.getCollection('settings');
      await col.updateOne(
        { key },
        { $set: { key, value, updatedAt: new Date() } },
        { upsert: true }
      );
      return true;
    } catch (e) {
      console.error(`[PersistenceService] Error setting ${key}:`, e.message);
      return false;
    }
  }
}

module.exports = new PersistenceService();

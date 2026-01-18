// backend/services/DeviceSnapshotStore.cjs
const crypto = require('crypto');
const { RigSnapshot, SnapshotSource, RigRank } = require('../../shared/models/RigSnapshot.cjs');
const { connectMongo } = require('../../shared/utils/mongo.cjs');
const RigAchievementEvaluator = require('./RigAchievementEvaluator.cjs');

/**
 * DeviceSnapshotStore
 * Manages the persistence and identity stability of rig configurations.
 * Enforces "Vendor-First" fidelity and deterministic Rig IDs.
 */
class DeviceSnapshotStore {
  constructor() {
    this.isConnected = false;
    this._initPromise = this._initialize();
  }

  async _initialize() {
    try {
      await connectMongo();
      this.isConnected = true;
    } catch (e) {
      console.error('[DeviceSnapshotStore] MongoDB Connection Failed:', e.message);
    }
  }

  /**
   * Capture a new rig snapshot if it has changed.
   * @param {string} userId - Driver ID
   * @param {Object} profile - Full hardware profile from HardwareTier
   */
  async captureSnapshot(userId, profile) {
    await this._initPromise;
    if (!this.isConnected) return null;

    try {
      const info = profile.info;
      
      // 1. Generate Deterministic Rig ID
      const signature = this._generateSignature(info);
      const rigId = this._hashSignature(signature);

      // 2. De-duplication check: Is the newest identity different?
      const latest = await RigSnapshot.findOne({ userId }).sort({ timestamp: -1 });
      if (latest && latest.rigId === rigId) {
        return latest; // Stable
      }

      // 3. Evaluate Achievements & Reason if changing
      const achievements = RigAchievementEvaluator.evaluate(profile, latest);
      const changeReason = RigAchievementEvaluator.getChangeReason(profile, latest);

      // 4. Prepare Component Data (Priority Merge SDK > SIMHUB > OS)
      const gear = info.controllers?.allDevices || [];
      const wheel = gear.find(d => d.type === 'wheel') || {};
      const pedals = gear.find(d => d.type === 'pedals') || {};
      const shifter = gear.find(d => d.type === 'shifter') || {};
      const handbrake = gear.find(d => d.type === 'handbrake') || {};

      const snapshotData = {
        rigId,
        userId,
        timestamp: new Date(),
        
        wheelbase: {
          vendor: wheel.manufacturer || 'Unknown',
          model: wheel.name || 'Generic Wheelbase',
          torqueNm: wheel.torqueNm || null,
          tier: wheel.tier || 1,
          source: wheel.source || SnapshotSource.OS_REGISTRY
        },
        pedals: {
          vendor: pedals.manufacturer || 'Unknown',
          model: pedals.name || 'Generic Pedals',
          technology: pedals.technology || 'unknown',
          tier: pedals.tier || 1,
          source: pedals.source || SnapshotSource.OS_REGISTRY
        },
        shifter: {
          vendor: shifter.manufacturer || 'Unknown',
          model: shifter.name || 'Generic Shifter',
          type: shifter.gearType || 'unknown',
          tier: shifter.tier || 1,
          source: shifter.source || SnapshotSource.OS_REGISTRY
        },
        handbrake: {
          vendor: handbrake.manufacturer || 'Unknown',
          model: handbrake.name || 'Generic Handbrake',
          tier: handbrake.tier || 1,
          source: handbrake.source || SnapshotSource.OS_REGISTRY
        },

        pc: {
          cpu: {
            model: info.cpu?.model,
            threads: info.cpu?.threads,
            speed: info.cpu?.speed
          },
          gpu: {
            model: info.gpu?.model,
            vramGb: info.gpu?.vramGb
          },
          ram: {
            totalGb: info.ram?.totalGb,
            type: info.ram?.type
          },
          storage: (info.storageInventory || []).map(s => ({
            model: s.name,
            sizeGb: s.sizeGb,
            type: s.type,
            isSystemDrive: s.isSystemDrive
          }))
        },

        rigRank: profile.rank || RigRank.BRONZE,
        pcTier: profile.pcTier || 1,
        gearTier: profile.gearTier || 1,
        rigRankConfidence: profile.confidence || 0.4,
        changeReason,
        achievements,
        rigSignature: JSON.stringify(signature),
        version: 2
      };

      const snapshot = await RigSnapshot.create(snapshotData);
      console.log(`[DeviceSnapshotStore] 🔱 Rig Evolution: ${changeReason}. New ID: ${rigId} (${achievements.length} Achievements)`);
      return snapshot;

    } catch (err) {
      console.error('[DeviceSnapshotStore] Capture failed:', err);
      return null;
    }
  }

  /**
   * Internal: Generate a deterministic signature from hardware info.
   * Enforces canonical order for all identifiers.
   */
  _generateSignature(info) {
    if (!info) return {};

    return {
      pc: {
        cpu: info.cpu?.model,
        gpu: info.gpu?.model,
        ram: info.ram?.totalGb
      },
      // USB controllers sorted by ID to ensure hash stability
      controllers: (info.controllers?.allDevices || [])
        .map(d => ({ id: d.id, name: d.name }))
        .sort((a, b) => a.id.localeCompare(b.id))
    };
  }

  /**
   * Internal: SHA-256 hash of the canonical JSON string.
   */
  _hashSignature(signature) {
    const sorted = this._sortObjectKeys(signature);
    const json = JSON.stringify(sorted);
    return crypto.createHash('sha256').update(json).digest('hex').substring(0, 16);
  }

  /**
   * Internal: Keys must be sorted recursively for stable hashing.
   */
  _sortObjectKeys(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(item => this._sortObjectKeys(item));
    
    return Object.keys(obj)
      .sort()
      .reduce((acc, key) => {
        acc[key] = this._sortObjectKeys(obj[key]);
        return acc;
      }, {});
  }

  async getLatestSnapshot(userId) {
    await this._initPromise;
    return await RigSnapshot.findOne({ userId }).sort({ timestamp: -1 });
  }

  async getHistory(userId) {
    await this._initPromise;
    // We want snapshots where rigId changed or rigRank changed, to show evolution
    const snapshots = await RigSnapshot.find({ userId }).sort({ timestamp: -1 }).limit(100);
    
    const evolution = [];
    const seenRigIds = new Set();
    
    for (const s of snapshots) {
      if (!seenRigIds.has(s.rigId)) {
        evolution.push(s);
        seenRigIds.add(s.rigId);
      } else if (s.achievements && s.achievements.length > 0) {
        // Also include snapshots with achievements even if rigId is the same (though unlikely)
        evolution.push(s);
      }
    }
    
    return evolution.slice(0, 10); // Return most recent 10 evolution steps
  }

  async getAchievements(userId) {
    await this._initPromise;
    const snapshots = await RigSnapshot.find({ userId, "achievements.0": { $exists: true } }).sort({ timestamp: -1 });
    const allAchievements = [];
    snapshots.forEach(s => allAchievements.push(...s.achievements));
    return allAchievements;
  }
}

module.exports = new DeviceSnapshotStore();

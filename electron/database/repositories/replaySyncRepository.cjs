// Replay Sync Repository
// Ported to CommonJS

const mongoService = require('../mongoService.cjs');
const { COLLECTIONS } = require('../schema.cjs');
const { v4: uuidv4 } = require('uuid');
const { z } = require('zod');

const PayloadSchema = z.object({
  schemaVersion: z.number().int().positive().default(1),
  data: z.record(z.any()),
});

const ProvenanceSchema = z.object({
  version: z.number().int().positive().default(1),
  source: z.string().default('ddre-app'),
  schema: z.string().default('replay-sync.v1'),
  lastEditor: z.string().default('local-user'),
});

const ReplaySyncSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Title is required'),
  sessionId: z.string().min(1, 'sessionId is required'),
  lapRange: z.object({ start: z.number().int().nonnegative(), end: z.number().int().nonnegative() }).partial().optional(),
  cameraPreset: z.string().optional().default(''),
  tags: z.array(z.string()).optional().default([]),
  notes: z.string().optional().default(''),
  payload: PayloadSchema,
  provenance: ProvenanceSchema,
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

class ReplaySyncRepository {
  validate(doc) {
    return ReplaySyncSchema.parse(doc);
  }

  async create(doc) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.REPLAY_SYNC);
    const now = new Date();
    const parsed = this.validate(doc);
    const stamped = {
      ...parsed,
      id: parsed.id || uuidv4(),
      tags: parsed.tags || [],
      notes: parsed.notes || '',
      provenance: {
        ...parsed.provenance,
        source: parsed.provenance?.source || 'ddre-app',
        schema: parsed.provenance?.schema || 'replay-sync.v1',
        lastEditor: parsed.provenance?.lastEditor || 'local-user',
        version: parsed.provenance?.version || 1,
      },
      createdAt: parsed.createdAt || now,
      updatedAt: parsed.updatedAt || now,
    };
    await collection.insertOne(stamped);
    return stamped;
  }

  async list({ limit = 50, skip = 0 } = {}) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.REPLAY_SYNC);
    return collection.find({}).sort({ updatedAt: -1 }).skip(skip).limit(limit).toArray();
  }

  async get(id) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.REPLAY_SYNC);
    return collection.findOne({ id });
  }

  async update(id, updates) {
    const current = await this.get(id);
    if (!current) return null;

    const merged = {
      ...current,
      ...updates,
      payload: updates.payload || current.payload,
      provenance: {
        ...current.provenance,
        ...updates.provenance,
      },
      updatedAt: new Date(),
    };

    const validated = this.validate(merged);
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.REPLAY_SYNC);
    await collection.updateOne({ id }, { $set: validated });
    return validated;
  }

  async delete(id) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.REPLAY_SYNC);
    const result = await collection.deleteOne({ id });
    return result.deletedCount > 0;
  }

  async duplicate(id, { title, lastEditor = 'local-user' } = {}) {
    const existing = await this.get(id);
    if (!existing) return null;

    const clone = {
      ...existing,
      id: uuidv4(),
      title: title || `${existing.title} (Copy)`,
      createdAt: new Date(),
      updatedAt: new Date(),
      provenance: {
        ...existing.provenance,
        lastEditor,
      },
    };
    return this.create(clone);
  }
}

module.exports = new ReplaySyncRepository();

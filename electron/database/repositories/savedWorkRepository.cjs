// Saved Work Repository
// Ported to CommonJS

const mongoService = require('../mongoService.cjs');
const { COLLECTIONS } = require('../schema.cjs');
const { v4: uuidv4 } = require('uuid');
const { z } = require('zod');

const SavedWorkPayloadSchema = z.object({
  schemaVersion: z.number().int().positive().default(1),
  data: z.record(z.any()),
});

const ProvenanceSchema = z.object({
  version: z.number().int().positive().default(1),
  source: z.string().default('ddre-app'),
  schema: z.string().default('saved-work.v1'),
  lastEditor: z.string().default('local-user'),
});

const SavedWorkSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(1, 'Title is required'),
  tags: z.array(z.string()).optional().default([]),
  notes: z.string().optional().default(''),
  payload: SavedWorkPayloadSchema,
  provenance: ProvenanceSchema,
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

class SavedWorkRepository {
  validate(work) {
    return SavedWorkSchema.parse(work);
  }

  async create(work) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.SAVED_WORK);

    const now = new Date();
    const parsed = this.validate(work);
    const doc = {
      ...parsed,
      id: parsed.id || uuidv4(),
      tags: parsed.tags || [],
      notes: parsed.notes || '',
      provenance: {
        ...parsed.provenance,
        lastEditor: parsed.provenance?.lastEditor || 'local-user',
        version: parsed.provenance?.version || 1,
        schema: parsed.provenance?.schema || 'saved-work.v1',
        source: parsed.provenance?.source || 'ddre-app',
      },
      createdAt: parsed.createdAt || now,
      updatedAt: parsed.updatedAt || now,
    };

    await collection.insertOne(doc);
    return doc;
  }

  async list({ limit = 50, skip = 0 } = {}) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.SAVED_WORK);
    return collection
      .find({})
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .toArray();
  }

  async get(id) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.SAVED_WORK);
    return collection.findOne({ id });
  }

  async update(id, updates) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.SAVED_WORK);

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

    await collection.updateOne({ id }, { $set: validated });
    return validated;
  }

  async delete(id) {
    const db = mongoService.getDb();
    const collection = db.collection(COLLECTIONS.SAVED_WORK);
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
        version: (existing.provenance?.version || 1),
      },
    };

    return this.create(clone);
  }
}

module.exports = new SavedWorkRepository();
module.exports.SavedWorkSchema = SavedWorkSchema;

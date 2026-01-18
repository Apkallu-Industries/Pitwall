// Dashboard Config Repository
// Ported to CommonJS

const { COLLECTIONS } = require('../schema.cjs');
const { randomUUID } = require('crypto');

/**
 * Repository for Dashboard Configurations
 */
const dashboardConfigRepository = (mongoService) => {
  const collection = () => mongoService.db.collection(COLLECTIONS.DASHBOARDS);

  return {
    async getById(id) {
      return collection().findOne({ id });
    },

    async list() {
      return collection().find({}).toArray();
    },

    async upsert(data) {
      const id = data.id || randomUUID();
      const now = new Date();
      
      const payload = {
        ...data,
        id,
        updatedAt: now,
      };

      if (!data.createdAt) {
        payload.createdAt = now;
      }

      await collection().updateOne(
        { id },
        { $set: payload },
        { upsert: true }
      );

      return this.getById(id);
    },

    async delete(id) {
      const result = await collection().deleteOne({ id });
      return result.deletedCount > 0;
    }
  };
};

module.exports = dashboardConfigRepository;

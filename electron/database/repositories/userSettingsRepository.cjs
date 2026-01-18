// User Settings Repository
// Manages user-specific settings tied to Steam ID
// Cathedral Law: "User identity governs persistence. No identity, no persistence."

const { COLLECTIONS } = require('../schema.cjs');

/**
 * Repository for User Settings
 * All personal data is keyed by Steam ID - no ID means guest mode (no persistence)
 */
const userSettingsRepository = (mongoService) => {
    const collection = () => mongoService.getDb().collection(COLLECTIONS.USER_SETTINGS);

    return {
        /**
         * Get user settings by Steam ID
         * @param {string} steamId - Steam ID (76561198...)
         * @returns {Promise<Object|null>} Settings document or null if not found
         */
        async get(steamId) {
            if (!steamId) return null;
            return collection().findOne({ steamId });
        },

        /**
         * Save user settings (upsert)
         * @param {string} steamId - Steam ID
         * @param {Object} settings - Settings object to save
         * @returns {Promise<Object>} Saved settings document
         */
        async save(steamId, settings) {
            if (!steamId) {
                throw new Error('Cannot save settings without Steam ID');
            }

            const now = new Date();
            const payload = {
                ...settings,
                steamId,
                updatedAt: now,
            };

            // Set createdAt only on first insert
            await collection().updateOne(
                { steamId },
                {
                    $set: payload,
                    $setOnInsert: { createdAt: now }
                },
                { upsert: true }
            );

            return this.get(steamId);
        },

        /**
         * Delete user settings
         * @param {string} steamId - Steam ID
         * @returns {Promise<boolean>} True if deleted
         */
        async delete(steamId) {
            if (!steamId) return false;
            const result = await collection().deleteOne({ steamId });
            return result.deletedCount > 0;
        },

        /**
         * Get a specific setting value
         * @param {string} steamId - Steam ID
         * @param {string} key - Top-level key (e.g., 'voice', 'intelligence')
         * @returns {Promise<any>} Setting value or null
         */
        async getSetting(steamId, key) {
            const doc = await this.get(steamId);
            return doc ? doc[key] : null;
        },

        /**
         * Update a specific setting (partial update)
         * @param {string} steamId - Steam ID
         * @param {string} key - Top-level key
         * @param {any} value - New value
         * @returns {Promise<Object>} Updated settings
         */
        async updateSetting(steamId, key, value) {
            if (!steamId) {
                throw new Error('Cannot update settings without Steam ID');
            }

            await collection().updateOne(
                { steamId },
                {
                    $set: {
                        [key]: value,
                        updatedAt: new Date()
                    },
                    $setOnInsert: { createdAt: new Date() }
                },
                { upsert: true }
            );

            return this.get(steamId);
        }
    };
};

module.exports = userSettingsRepository;

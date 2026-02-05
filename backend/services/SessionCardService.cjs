/**
 * SessionCardService - Historical Data Query Service
 * 
 * Provides high-performance queries for Session Cards and Leaderboards.
 * All data is keyed by steamId for unified user identity.
 */

const { connectMongo } = require('../../shared/utils/mongo.cjs');
const mongoose = require('mongoose');

const setupAnalyzer = require('../../shared/services/setup-analyzer.cjs');

class SessionCardService {
    constructor() {
        this.db = null;
        this.isConnected = false;
        this._initPromise = this._initialize();
    }

    async _initialize() {
        try {
            await connectMongo();
            const mongoose = require('mongoose');

            // Wait for connection to be fully ready
            if (mongoose.connection.readyState !== 1) {
                await new Promise((resolve) => {
                    mongoose.connection.once('connected', resolve);
                });
            }

            this.db = mongoose.connection.db;
            if (!this.db) {
                // Secondary fallback
                this.db = mongoose.connection.useDb('ddre_achievements').db;
            }

            this.isConnected = !!this.db;
            if (this.isConnected) {
                console.log('[SessionCardService] 🏛️ Query Brain initialized');
                await this._ensureIndexes();
            } else {
                console.error('[SessionCardService] ❌ Failed to initialize: db is undefined');
            }
        } catch (e) {
            console.error('[SessionCardService] Failed to initialize:', e.message);
        }
    }

    async _ensureIndexes() {
        if (!this.isConnected) return;
        
        try {
            const laps = this.db.collection('laps');

            // Best lap for GAME-TRACK-CAR-USER (by steamId) - ignore if exists
            await laps.createIndex({ source: 1, trackName: 1, carName: 1, steamId: 1, lapTimeMs: 1 }).catch(() => {});

            // Leaderboard for GAME-TRACK-CAR
            await laps.createIndex({ source: 1, trackName: 1, carName: 1, lapTimeMs: 1 }).catch(() => {});

            // Driver history by steamId
            await laps.createIndex({ steamId: 1, completedAt: -1 }).catch(() => {});

            // Session laps - skip if exists with different options
            await laps.createIndex({ sessionId: 1, lapNumber: 1 }).catch(() => {});

            // Sessions by steamId
            const sessions = this.db.collection('sessions');
            await sessions.createIndex({ steamId: 1, startTime: -1 }).catch(() => {});

            console.log('[SessionCardService] ✅ Database indexes verified (steamId-based)');
        } catch (e) {
            console.log('[SessionCardService] Index setup completed (some may already exist)');
        }
    }

    /**
     * Get a Session Card for a specific session
     */
    async getSessionCard(sessionId) {
        await this._initPromise;
        if (!this.isConnected) throw new Error('Database not connected');

        const session = await this.db.collection('sessions').findOne({ sessionId });
        if (!session) return null;

        // Get best lap for this session
        const bestLap = await this.db.collection('laps').findOne(
            { sessionId },
            { sort: { lapTimeMs: 1 } }
        );

        // Get session stats
        const stats = await this.db.collection('laps').aggregate([
            { $match: { sessionId } },
            {
                $group: {
                    _id: "$sessionId",
                    totalLaps: { $sum: 1 },
                    avgScore: { $avg: "$scoreOverall" },
                    bestScore: { $max: "$scoreOverall" }
                }
            }
        ]).toArray();

        const sessionStats = stats[0] || { totalLaps: 0, avgScore: 0, bestScore: 0 };

        return this._formatSessionCard({
            ...session,
            bestLapTimeMs: bestLap ? bestLap.lapTimeMs : null,
            totalLaps: sessionStats.totalLaps,
            avgScore: sessionStats.avgScore,
            bestScore: sessionStats.bestScore,
            completedAt: bestLap ? bestLap.completedAt : session.startedAt
        });
    }

    /**
     * Get all Session Cards for a user by Steam ID
     */
    async getDriverHistory(steamId, limit = 50) {
        await this._initPromise;
        
        // Query by steamId - the canonical user key
        const sessions = await this.db.collection('sessions')
            .find({ steamId })
            .sort({ startTime: -1, createdAt: -1 })
            .limit(limit)
            .toArray();

        const cards = await Promise.all(sessions.map(s => this.getSessionCard(s.sessionId)));
        return cards.filter(c => c !== null);
    }

    /**
     * Get leaderboard for GAME-TRACK-CAR
     */
    async getLeaderboard(source, trackName, carName, limit = 100) {
        await this._initPromise;

        const leaderboard = await this.db.collection('laps').aggregate([
            { $match: { source, trackName, carName } },
            { $sort: { lapTimeMs: 1 } },
            {
                $group: {
                    _id: "$steamId",
                    bestLapTimeMs: { $first: "$lapTimeMs" },
                    driverName: { $first: "$driverName" },
                    totalLaps: { $sum: 1 },
                    avgScore: { $avg: "$scoreOverall" },
                    lastImprovement: { $first: "$completedAt" }
                }
            },
            { $sort: { bestLapTimeMs: 1 } },
            { $limit: limit }
        ]).toArray();

        return leaderboard.map((entry, index) => ({
            position: index + 1,
            steamId: entry._id,
            driverName: entry.driverName,
            bestLapTimeMs: entry.bestLapTimeMs,
            bestLapFormatted: this._formatLapTime(entry.bestLapTimeMs),
            totalLaps: entry.totalLaps,
            avgScore: Math.round(entry.avgScore || 0),
            lastImprovement: entry.lastImprovement
        }));
    }

    /**
     * Internal: Format data into the Session Card schema
     */
    _formatSessionCard(data) {
        // Handle different date field names
        const timestamp = data.completedAt || data.startTime || data.startedAt || data.createdAt;
        const date = new Date(timestamp);
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

        return {
            sessionId: data.sessionId,
            steamId: data.steamId,
            game: data.source || data.game,
            track: data.trackName,
            car: data.carName || data.carModel,

            bestLapTimeMs: data.bestLapTimeMs || data.bestLapTime,
            bestLapFormatted: this._formatLapTime(data.bestLapTimeMs || data.bestLapTime),

            driverName: data.driverName || 'Unknown Driver',

            date: {
                day: date.getDate(),
                month: months[date.getMonth()],
                year: date.getFullYear()
            },

            totalLaps: data.totalLaps || 0,
            avgScore: Math.round(data.avgScore || 0),
            bestScore: Math.round(data.bestScore || 0)
        };
    }

    _formatLapTime(ms) {
        if (!ms) return "--:--.---";
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const millis = Math.floor(ms % 1000);
        return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(3, '0')}`;
    }
}

// Singleton
const sessionCardService = new SessionCardService();
module.exports = sessionCardService;

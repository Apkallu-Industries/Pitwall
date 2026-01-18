/**
 * SessionCardService - The Cathedral's Query Brain
 * 
 * Provides high-performance queries for Session Cards and Leaderboards.
 * Sources data from cathedral_laps, cathedral_sessions, and cathedral_drivers.
 */

const { connectMongo } = require('../../shared/utils/mongo.cjs');
const mongoose = require('mongoose');

const iracingAdapter = require('../../iRacing/adapter/iracing-adapter-native.cjs');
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
        const laps = this.db.collection('cathedral_laps');

        // Best lap for GAME-TRACK-CAR-USER
        await laps.createIndex({ source: 1, trackName: 1, carName: 1, driverId: 1, lapTimeMs: 1 });

        // Leaderboard for GAME-TRACK-CAR
        await laps.createIndex({ source: 1, trackName: 1, carName: 1, lapTimeMs: 1 });

        // Driver history
        await laps.createIndex({ driverId: 1, completedAt: -1 });

        // Session laps
        await laps.createIndex({ sessionId: 1, lapNumber: 1 });

        console.log('[SessionCardService] ✅ Database indexes verified');
    }

    /**
     * Get a Session Card for a specific session
     */
    async getSessionCard(sessionId) {
        await this._initPromise;
        if (!this.isConnected) throw new Error('Database not connected');

        const session = await this.db.collection('cathedral_sessions').findOne({ sessionId });
        if (!session) return null;

        // Get best lap for this session
        const bestLap = await this.db.collection('cathedral_laps').findOne(
            { sessionId },
            { sort: { lapTimeMs: 1 } }
        );

        // Get session stats
        const stats = await this.db.collection('cathedral_laps').aggregate([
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
     * Get all Session Cards for a specific driver
     */
    async getDriverHistory(driverId, limit = 50) {
        await this._initPromise;
        const sessions = await this.db.collection('cathedral_sessions')
            .find({ driverId })
            .sort({ startedAt: -1 })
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

        const leaderboard = await this.db.collection('cathedral_laps').aggregate([
            { $match: { source, trackName, carName } },
            { $sort: { lapTimeMs: 1 } },
            {
                $group: {
                    _id: "$driverId",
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
            driverId: entry._id,
            driverName: entry.driverName,
            bestLapTimeMs: entry.bestLapTimeMs,
            bestLapFormatted: this._formatLapTime(entry.bestLapTimeMs),
            totalLaps: entry.totalLaps,
            avgScore: Math.round(entry.avgScore),
            lastImprovement: entry.lastImprovement
        }));
    }

    /**
     * Internal: Format data into the Session Card schema
     */
    _formatSessionCard(data) {
        const date = new Date(data.completedAt || data.startedAt);
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

        return {
            sessionId: data.sessionId,
            game: data.source,
            track: data.trackName,
            car: data.carName,

            bestLapTimeMs: data.bestLapTimeMs,
            bestLapFormatted: this._formatLapTime(data.bestLapTimeMs),

            driverName: data.driverName || 'Unknown Driver',
            driverId: data.driverId,

            date: {
                day: date.getDate(),
                month: months[date.getMonth()],
                year: date.getFullYear()
            },

            totalLaps: data.totalLaps,
            avgScore: Math.round(data.avgScore),
            bestScore: Math.round(data.bestScore)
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

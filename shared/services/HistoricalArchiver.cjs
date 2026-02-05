/**
 * HistoricalArchiver - The Cathedral's Memory
 * 
 * Listens to LapCompleted events and stores the full semantic record:
 * - Lap scores (overall, braking, rotation, exit)
 * - Corner signals (per-corner braking/rotation/exit profiles)
 * - Racecraft events
 * - Session metadata
 * 
 * This service is sim-agnostic. It stores iRacing and PMR laps identically.
 */

const { connectMongo } = require('../utils/mongo.cjs');

class HistoricalArchiver {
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
                console.log('[HistoricalArchiver] 🏛️ Cathedral Memory initialized');
            } else {
                console.error('[HistoricalArchiver] ❌ Failed to initialize: db is undefined');
            }
        } catch (e) {
            console.error('[HistoricalArchiver] Failed to connect to MongoDB:', e.message);
        }
    }

    /**
     * Handle a completed lap event
     * @param {Object} event - LapCompleted event from SessionEngine
     */
    async handleLapCompleted(event) {
        await this._initPromise;
        if (!this.isConnected) return;

        // 🟥 REPLAY FIREWALL: Never store replay-derived laps
        if (event.flags?.isReplay) {
            console.warn('[HistoricalArchiver] ⚠️ Skipping replay lap', {
                sessionId: event.sessionId,
                lap: event.lapNumber
            });
            return;
        }

        try {
            // 🟥 CATHEDRAL PROTOCOL: iRacing sessions MUST use 'ir_' prefix for driver persistence
            let driverId = event.driverId || event.session?.driverId || 'unknown';
            if (event.source === 'iracing' && !driverId.toString().startsWith('ir_')) {
                driverId = `ir_${driverId}`;
            }

            const driverName = event.driverName || event.session?.driverName || 'Unknown Driver';

            // 1. Ensure driver exists
            await this._ensureDriver(driverId, driverName);

            // 2. Ensure session exists
            await this._ensureSession(event, driverId);

            // 3. Insert lap summary via PersistenceService for dual-collection compliance
            const lapSummary = {
                sessionId: event.sessionId,
                source: event.source || 'unknown',
                trackName: event.session?.trackName || 'Unknown Track',
                carName: event.session?.carName || 'Unknown Car',
                lapNumber: event.lapNumber,
                lapTime: event.lapTime,
                sectors: event.sectors,
                drivingScore: event.drivingScore,
                driverName: driverName,
                timestamp: event.timestamp || new Date(),
                frames: event.frames,
                flags: event.flags
            };

            const lapId = await persistenceService.saveLapSummary(driverId, lapSummary);

            // 3.5. Update session totalLaps counter
            await this.db.collection('sessions').updateOne(
                { sessionId: event.sessionId },
                { $inc: { totalLaps: 1 } }
            );

            // 4. Insert corner signals (if present) - still handled here for signal-specific collection
            // Note: This requires SignalsEngine to provide per-corner data
            // For now, we store the full lap frame buffer as a placeholder
            if (event.frames && event.frames.length > 0) {
                const signalsDoc = {
                    lapId,
                    sessionId: event.sessionId,
                    lapNumber: event.lapNumber,

                    // Store full signal buffer for deep analysis
                    frameCount: event.frames.length,
                    signals: event.frames.map(f => ({
                        timestampSim: f.timestampSim,
                        braking: f.signals?.braking,
                        throttle: f.signals?.throttle,
                        steering: f.signals?.steering,
                        dynamics: f.signals?.dynamics,
                        tyres: f.signals?.tyres
                    }))
                };

                await this.db.collection('signals').insertOne(signalsDoc);
            }

            console.log('[HistoricalArchiver] ✅ Lap archived', {
                sessionId: event.sessionId,
                lap: event.lapNumber,
                source: event.source || 'unknown',
                score: lapSummary.drivingScore?.overall || 0
            });

        } catch (err) {
            console.error('[HistoricalArchiver] ❌ Failed to archive lap:', err.message);
        }
    }

    /**
     * Ensure driver exists in the database
     */
    async _ensureDriver(driverId, displayName) {
        const drivers = this.db.collection('drivers');
        const existing = await drivers.findOne({ driverId });
        if (!existing) {
            await drivers.insertOne({
                driverId,
                displayName,
                createdAt: new Date()
            });
            console.log('[HistoricalArchiver] 👤 New driver registered:', displayName);
        }
    }

    /**
     * Ensure session exists in the database
     */
    async _ensureSession(event, driverId) {
        const sessions = this.db.collection('sessions');
        const sessionId = event.sessionId;
        const existing = await sessions.findOne({ sessionId });

        // Map source to game name (matching main.cjs gameNameMap)
        const sourceToGame = {
            'iracing': 'IRacing',
            'lmu': 'LMU',
            'acc': 'ACC',
            'pmr': 'PMR',
            'r3e': 'R3E',
            'rennsport': 'Rennsport'
        };
        const source = (event.source || 'unknown').toLowerCase();
        const game = sourceToGame[source] || 'Unknown';

        if (!existing) {
            await sessions.insertOne({
                sessionId,
                source: event.source || 'unknown',
                game: game,
                trackName: event.session?.trackName || 'Unknown Track',
                carName: event.session?.carName || 'Unknown Car',
                carModel: event.session?.carName || 'Unknown Car', // UI compatibility
                driverId: driverId || event.driverId || event.session?.driverId,
                startTime: new Date(),
                startedAt: new Date(),
                endedAt: null,
                totalLaps: 0
            });
            console.log('[HistoricalArchiver] 🏁 New session started:', {
                track: event.session?.trackName,
                car: event.session?.carName,
                source: event.source,
                game: game
            });
        } else if (!existing.game || existing.game === 'unknown') {
            // Fix existing sessions with missing game field
            await sessions.updateOne(
                { sessionId },
                { $set: { game: game } }
            );
        }
    }

    /**
     * Close a session (called on session end)
     */
    async closeSession(sessionId) {
        await this._initPromise;
        if (!this.isConnected) return;

        try {
            await this.db.collection('sessions').updateOne(
                { sessionId },
                { $set: { endedAt: new Date() } }
            );
            console.log('[HistoricalArchiver] 🏁 Session closed:', sessionId);
        } catch (err) {
            console.error('[HistoricalArchiver] Failed to close session:', err.message);
        }
    }
}

// Singleton instance
const historicalArchiver = new HistoricalArchiver();

module.exports = historicalArchiver;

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
            // 1. Ensure driver exists
            const driverId = event.driverId || event.session?.driverId || 'unknown';
            const driverName = event.driverName || event.session?.driverName || 'Unknown Driver';
            await this._ensureDriver(driverId, driverName);

            // 2. Ensure session exists
            await this._ensureSession(event);

            // 3. Insert lap summary
            const lapDoc = {
                sessionId: event.sessionId,
                driverId,
                driverName, // Denormalized for display
                source: event.source || 'unknown',
                trackName: event.session?.trackName || 'Unknown Track', // Denormalized for leaderboards
                carName: event.session?.carName || 'Unknown Car',       // Denormalized for leaderboards

                lapNumber: event.lapNumber,
                lapTimeMs: event.lapTime,

                scoreOverall: event.drivingScore?.overall || 0,
                scoreBraking: event.drivingScore?.braking || 0,
                scoreRotation: event.drivingScore?.rotation || 0,
                scoreExit: event.drivingScore?.exit || 0,
                scoreConsistency: event.drivingScore?.consistency || 0,

                completedAt: new Date(event.timestamp || Date.now())
            };

            const result = await this.db.collection('cathedral_laps').insertOne(lapDoc);
            const lapId = result.insertedId;

            // 4. Insert corner signals (if present)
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

                await this.db.collection('cathedral_signals').insertOne(signalsDoc);
            }

            console.log('[HistoricalArchiver] ✅ Lap archived', {
                sessionId: event.sessionId,
                lap: event.lapNumber,
                source: event.source || 'unknown',
                score: lapDoc.scoreOverall
            });

        } catch (err) {
            console.error('[HistoricalArchiver] ❌ Failed to archive lap:', err.message);
        }
    }

    /**
     * Ensure driver exists in the database
     */
    async _ensureDriver(driverId, displayName) {
        const drivers = this.db.collection('cathedral_drivers');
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
    async _ensureSession(event) {
        const sessions = this.db.collection('cathedral_sessions');
        const sessionId = event.sessionId;
        const existing = await sessions.findOne({ sessionId });
        
        if (!existing) {
            await sessions.insertOne({
                sessionId,
                source: event.source || 'unknown',
                trackName: event.session?.trackName || 'Unknown Track',
                carName: event.session?.carName || 'Unknown Car',
                driverId: event.driverId || event.session?.driverId,
                startedAt: new Date(),
                endedAt: null
            });
            console.log('[HistoricalArchiver] 🏁 New session started:', {
                track: event.session?.trackName,
                car: event.session?.carName,
                source: event.source
            });
        }
    }

    /**
     * Close a session (called on session end)
     */
    async closeSession(sessionId) {
        await this._initPromise;
        if (!this.isConnected) return;

        try {
            await this.db.collection('cathedral_sessions').updateOne(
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

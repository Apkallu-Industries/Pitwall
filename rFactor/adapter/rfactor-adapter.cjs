// rFactor/adapter/rfactor-adapter.cjs
const EventEmitter = require('events');
const rf2Reader = require('./rfactor-reader-native.cjs');

class RFactorAdapter extends EventEmitter {
    constructor() {
        super();
        this.id = 'rf2';
        this.isRunning = false;
    }

    async start() {
        if (this.isRunning) return;
        console.log('[RFactorAdapter] 🏁 Starting Sovereign Shared Memory intake...');

        try {
            await rf2Reader.startRF2Reader();
            this.isRunning = true;
            this.emit('telemetry:state', { state: 'running', game: 'rf2' });
            return true;
        } catch (err) {
            console.error('[RFactorAdapter] ❌ Failed to start intake:', err.message);
            return false;
        }
    }

    stop() {
        if (!this.isRunning) return;
        rf2Reader.stopRF2Reader();
        this.isRunning = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'rf2' });
        console.log('[RFactorAdapter] 🛑 Stopped.');
    }

    /**
     * Get the last sample (Cathedral Bridge)
     */
    getLastSample() {
        return rf2Reader.getLastRF2Sample();
    }
}

module.exports = RFactorAdapter;

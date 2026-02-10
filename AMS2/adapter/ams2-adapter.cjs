// AMS2/adapter/ams2-adapter.cjs
const EventEmitter = require('events');
const ams2Reader = require('./ams2-reader-native.cjs');

class AMS2Adapter extends EventEmitter {
    constructor() {
        super();
        this.id = 'ams2';
        this.isRunning = false;
    }

    async start() {
        if (this.isRunning) return;
        console.log('[AMS2Adapter] 🏛️ Starting Sovereign Shared Memory intake...');

        try {
            await ams2Reader.startAMS2Reader();
            this.isRunning = true;
            this.emit('telemetry:state', { state: 'running', game: 'ams2' });
            return true;
        } catch (err) {
            console.error('[AMS2Adapter] ❌ Failed to start intake:', err.message);
            return false;
        }
    }

    stop() {
        if (!this.isRunning) return;
        ams2Reader.stopAMS2Reader();
        this.isRunning = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'ams2' });
        console.log('[AMS2Adapter] 🛑 Stopped.');
    }

    /**
     * Get the last sample (Cathedral Bridge)
     */
    getLastSample() {
        return ams2Reader.getLastAMS2Sample();
    }
}

module.exports = AMS2Adapter;

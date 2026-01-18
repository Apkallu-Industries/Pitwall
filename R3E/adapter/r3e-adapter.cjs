// R3E/adapter/r3e-adapter.cjs
const EventEmitter = require('events');
const r3eReader = require('./r3e-reader-native.cjs');

class R3EAdapter extends EventEmitter {
    constructor() {
        super();
        this.id = 'r3e';
        this.isRunning = false;
    }

    async start() {
        if (this.isRunning) return;
        console.log('[R3EAdapter] 🏁 Starting Sovereign Shared Memory intake...');

        try {
            await r3eReader.startR3EReader();
            this.isRunning = true;
            this.emit('telemetry:state', { state: 'running', game: 'r3e' });
            return true;
        } catch (err) {
            console.error('[R3EAdapter] ❌ Failed to start intake:', err.message);
            return false;
        }
    }

    stop() {
        if (!this.isRunning) return;
        r3eReader.stopR3EReader();
        this.isRunning = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'r3e' });
        console.log('[R3EAdapter] 🛑 Stopped.');
    }

    /**
     * Get the last sample (Cathedral Bridge)
     */
    getLastSample() {
        return r3eReader.getLastR3ESample();
    }
}

module.exports = R3EAdapter;

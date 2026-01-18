const EventEmitter = require('events');
const accReader = require('./acc-reader-native.cjs');

class AccAdapter extends EventEmitter {
    constructor() {
        super();
        this.id = 'acc';
        this.isRunning = false;
    }

    async start() {
        if (this.isRunning) return;
        console.log('[ACC] 🏁 Starting Sovereign Shared Memory intake...');

        try {
            await accReader.startACCReader((data) => {
                if (data.type === 'sessionInfo') {
                    this.emit('telemetry:sessionInfo', {
                        trackName: data.trackName,
                        carName: data.carName,
                        driverName: data.driverName
                    });
                    return;
                }

                // Native Pass-Through
                // The reader now creates the full frame structure
                this.emit(data.type, data);
            });
            this.isRunning = true;
            this.emit('telemetry:state', { state: 'running', game: 'acc' });
            return true;
        } catch (err) {
            console.error('[ACC] ❌ Failed to start intake:', err.message);
            return false;
        }
    }

    stop() {
        if (!this.isRunning) return;
        accReader.stopACCReader();
        this.isRunning = false;
        this.emit('telemetry:state', { state: 'stopped', game: 'acc' });
        console.log('[ACC] 🛑 Stopped.');
    }

    /**
     * Get the last sample (Cathedral Bridge)
     */
    getLastSample() {
        return accReader.getLastACCSample();
    }
}

module.exports = AccAdapter;

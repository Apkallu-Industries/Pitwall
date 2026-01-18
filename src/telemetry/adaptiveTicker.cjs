// src/telemetry/adaptiveTicker.cjs
// Dynamically adjusts the poll interval based on tick execution time.
const EventEmitter = require('events');

class AdaptiveTicker extends EventEmitter {
    constructor(baseInterval = 16) { // ms
        super();
        this.interval = baseInterval;
        this.timer = null;
    }

    start() {
        if (this.timer) return;
        this.timer = setInterval(() => this._tick(), this.interval);
    }

    stop() {
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }

    async _tick() {
        const start = Date.now();
        this.emit('tick');
        const duration = Date.now() - start;
        // Adjust interval if duration is a large fraction of current interval
        if (duration > this.interval * 0.75) {
            this.interval = Math.min(this.interval * 2, 64);
            this._restart();
        } else if (duration < this.interval * 0.3 && this.interval > 16) {
            this.interval = Math.max(this.interval / 2, 16);
            this._restart();
        }
    }

    _restart() {
        this.stop();
        this.start();
    }
}

module.exports = AdaptiveTicker;

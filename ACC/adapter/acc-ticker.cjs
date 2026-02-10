/**
 * ACC Sovereign Ticker
 * 
 * High-precision scheduler for telemetry polling.
 * Self-contained and isolated.
 */

class AccTicker {
    constructor(callback, interval = 16) {
        this.callback = callback;
        this.interval = interval;
        this.timer = null;
        this.tickCount = 0;
        this.isRunning = false;
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.timer = setInterval(() => {
            if (!this.isRunning) return;
            this.tickCount++;
            this.callback(this.interval);
        }, this.interval);
        if (this.timer.unref) this.timer.unref();
    }

    stop() {
        this.isRunning = false;
        if (this.timer) clearInterval(this.timer);
        this.timer = null;
    }
}

module.exports = AccTicker;

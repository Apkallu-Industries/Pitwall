/**
 * ReplaySyncEngine.cjs
 * 
 * Pillar 1: The Memory
 * 
 * Responsibility:
 * 1. Maintain a circular buffer of the current session's telemetry frames.
 * 2. Provide a 'seek' mechanism to find the telemetry frame matching a given SessionTime.
 * 3. Emit detailed telemetry events when the simulator is in replay mode.
 */

const backendEmitter = require('../../shared/services/backendEmitter.cjs');

// Configuration
const BUFFER_SIZE = 3600 * 60; // ~1 hour at 60Hz. Adjust based on memory constraints.
// const BUFFER_SIZE = 100000; 

class ReplaySyncEngine {
    constructor() {
        this.buffer = []; // Array of TelemetryFrames
        this.maxSize = BUFFER_SIZE;
        this.active = false;
        this.lastReplayTime = -1;
    }

    reset() {
        this.buffer = [];
        this.active = false;
        this.lastReplayTime = -1;
        console.log('[ReplaySync] Engine reset.');
    }

    /**
     * Ingest a live telemetry frame.
     * Called by iracing-adapter on every tick.
     */
    push(frame) {
        if (!frame || !frame.timestampSim) return;

        // Optimization: Drop duplicate frames if necessary, or just circular buffer
        // For now, simple array logic.
        this.buffer.push(frame);

        // Maintain buffer size
        if (this.buffer.length > this.maxSize) {
            this.buffer.shift(); // Remove oldest
        }
    }

    /**
     * Synchronize replay state.
     * Called when iracing-adapter detects IsReplayPlaying = true
     * 
     * @param {number} replaySessionTime - The SessionTime of the replay head
     */
    sync(replaySessionTime) {
        if (typeof replaySessionTime !== 'number') return;
        
        // Don't re-emit the same frame if paused
        if (Math.abs(replaySessionTime - this.lastReplayTime) < 0.001) return;
        this.lastReplayTime = replaySessionTime;

        // Find the frame
        const frame = this.findFrameAt(replaySessionTime);
        
        if (frame) {
            // Mark as replay-sourced for the frontend
            const replayFrame = {
                ...frame,
                source: 'replay',
                timestampHost: Date.now() // Update host time to now
            };
            
            backendEmitter.emit('telemetry:replayFrame', replayFrame);
        }
    }

    /**
     * Binary search to find the closest frame to the target SessionTime
     */
    findFrameAt(targetTime) {
        if (this.buffer.length === 0) return null;

        let low = 0;
        let high = this.buffer.length - 1;
        let closest = null;
        let minDiff = Infinity;

        while (low <= high) {
            const mid = Math.floor((low + high) / 2);
            const frame = this.buffer[mid];
            const diff = frame.timestampSim - targetTime;
            const absDiff = Math.abs(diff);

            if (absDiff < minDiff) {
                minDiff = absDiff;
                closest = frame;
            }

            if (absDiff < 0.001) { // Exact match enough
                return frame;
            }

            if (diff < 0) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }

        return closest;
    }
}

module.exports = new ReplaySyncEngine();

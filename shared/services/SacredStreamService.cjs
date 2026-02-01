/**
 * SacredStreamService - The Cathedral's Narrative Dispatcher
 * 🛰️ Unified dispatcher for achievements, emotional shifts, and coaching insights.
 */
const backendEmitter = require('./backendEmitter.cjs');

class SacredStreamService {
    constructor() {
        this.buffer = [];
        this.MAX_BUFFER_SIZE = 50;
        this.THROTTLE_MS = 2000; // Minimum time between similar insights
        this.lastInsights = {}; // Tracks last sent insight per type to prevent spam

        this._initListeners();
        console.log('[SacredStream] Dispatcher Active.');
    }

    _initListeners() {
        // 1. Emotional Insights from Legend Engine
        backendEmitter.on('legend:insight', (insight) => {
            this.dispatch({
                id: `emotion_${Date.now()}`,
                type: 'EMOTION',
                severity: insight.priority === 'legendary' ? 'legendary' : (insight.priority === 'high' ? 'critical' : 'normal'),
                message: insight.message,
                data: insight.state
            });
        });

        // 2. Performance Insights from Session Engine
        backendEmitter.on('telemetry:lapCompleted', (lap) => {
            this.dispatch({
                id: `lap_${lap.lapNumber}_${Date.now()}`,
                type: 'ANALYTICS',
                severity: lap.drivingScore.overall > 90 ? 'high' : 'normal',
                message: `Lap ${lap.lapNumber} complete: ${(lap.lapTime / 1000).toFixed(3)}s. Score: ${lap.drivingScore.overall}`,
                data: { lapNumber: lap.lapNumber, score: lap.drivingScore.overall }
            });
        });

        backendEmitter.on('telemetry:sectorCompleted', (sector) => {
            if (sector.isPurple) {
                this.dispatch({
                    id: `sector_purple_${sector.sectorIndex}_${Date.now()}`,
                    type: 'ACHIEVEMENT',
                    severity: 'high',
                    message: `PURPLE SECTOR ${sector.sectorIndex + 1}! You're flyin'.`,
                    data: sector
                });
            }
        });

        // 3. Hardware Warnings
        backendEmitter.on('telemetry:ffb:clipping', (result) => {
            this.dispatch({
                id: `ffb_clipping_${Date.now()}`,
                type: 'COACHING',
                severity: 'warning',
                message: `FFB Clipping detected! ${result.clippingPct}% loss. Lighten the grip.`,
                data: result
            }, true); // Urgent
        });

        // 4. Driver Growth
        backendEmitter.on('driver:improvement', (improvement) => {
            this.dispatch({
                id: `improvement_${Date.now()}`,
                type: 'ACHIEVEMENT',
                severity: 'legendary',
                message: `GROWTH DETECTED: +${improvement.delta.toFixed(1)} increase in mastery!`,
                data: improvement
            });
        });
    }

    /**
     * Unified dispatch method with throttling
     * @param {Object} insight - The insight payload
     * @param {Boolean} urgent - Skip throttle
     */
    dispatch(insight, urgent = false) {
        const now = Date.now();
        const typeKey = `${insight.type}_${insight.message.substring(0, 10)}`;

        if (!urgent && this.lastInsights[typeKey] && (now - this.lastInsights[typeKey]) < this.THROTTLE_MS) {
            return; // Throttled
        }

        this.lastInsights[typeKey] = now;
        this.buffer.unshift(insight);
        if (this.buffer.length > this.MAX_BUFFER_SIZE) this.buffer.pop();

        // Broadcast via global backend emitter (which is picked up by the IPC relay in main.cjs)
        backendEmitter.emit('sacred-stream:update', insight);
    }

    getBuffer() {
        return this.buffer;
    }
}

module.exports = new SacredStreamService();

/**
 * LegendEngine - The Cathedral's Emotional Model
 * 🧠 Interprets telemetry patterns into psychological states.
 */
const EventEmitter = require('events');
const backendEmitter = require('./backendEmitter.cjs');

class LegendEngine extends EventEmitter {
    constructor() {
        super();
        this.state = {
            stress: 0,        // 0-100: Derived from erratic inputs
            focus: 80,        // 0-100: Derived from consistency
            flow: 0,          // 0-100: Derived from rhythm and performance
            lastEvent: null
        };

        this.buffers = {
            steering: [],
            brake: [],
            throttle: [],
            lapTimes: []
        };

        console.log('[LegendEngine] Emotional Core Online.');
    }

    /**
     * Process a telemetry frame for emotional analysis
     */
    processFrame(frame, ctx) {
        if (!frame || !ctx) return;

        this._updateBuffers(frame);
        this._analyzeStress(frame);
        this._analyzeFlow(frame, ctx);

        // Broadcast state periodically or on significant shifts
        if (this.state.stress > 70 && this.state.lastEvent !== 'high_stress') {
            this._emitInsight('EMOTION', 'Stress SPIKE detected. Smooth out those inputs.', 'high');
            this.state.lastEvent = 'high_stress';
        } else if (this.state.flow > 90 && this.state.lastEvent !== 'flow_state') {
            this._emitInsight('EMOTION', 'Entering FLOW STATE. You are one with the machine.', 'legendary');
            this.state.lastEvent = 'flow_state';
        } else if (this.state.stress < 20 && this.state.lastEvent === 'high_stress') {
            this.state.lastEvent = null; // Reset
        }
    }

    /**
     * Analyze input variance for Stress
     */
    _analyzeStress(frame) {
        const steering = frame.carState?.steeringAngle || 0;
        const microCorrections = this._calculateVariance(this.buffers.steering);

        // Erratic steering (high variance over short window) spikes stress
        let stressDelta = (microCorrections > 5) ? 5 : -1;

        // Pedal pumping (brake/throttle oscillations)
        const brakeVar = this._calculateVariance(this.buffers.brake);
        if (brakeVar > 0.1) stressDelta += 3;

        this.state.stress = Math.min(100, Math.max(0, this.state.stress + stressDelta));
    }

    /**
     * Analyze Flow based on consistency and performance
     */
    _analyzeFlow(frame, ctx) {
        const recentLaps = ctx.lap.lastNLaps || [];
        if (recentLaps.length < 3) return;

        const consistency = ctx.driver.history?.avgOverallScore || 70;
        const currentLapScore = ctx.lap.lastCompletedLap?.drivingScore?.overall || 0;

        // Rhythm: Low input variance + high pace
        const steeringSmoothness = 100 - (this._calculateVariance(this.buffers.steering) * 10);

        let flowFactor = 0;
        if (steeringSmoothness > 80) flowFactor += 2;
        if (currentLapScore > consistency) flowFactor += 5;
        if (this.state.stress < 30) flowFactor += 3;

        this.state.flow = Math.min(100, Math.max(0, this.state.flow + (flowFactor > 5 ? 2 : -1)));

        // Focus is inverse to stress but bolstered by flow
        this.state.focus = Math.min(100, Math.max(0, 100 - (this.state.stress * 0.5) + (this.state.flow * 0.2)));
    }

    _updateBuffers(frame) {
        this.buffers.steering.push(frame.carState?.steeringAngle || 0);
        this.buffers.brake.push(frame.carState?.brake || 0);
        this.buffers.throttle.push(frame.carState?.throttle || 0);

        if (this.buffers.steering.length > 100) this.buffers.steering.shift();
        if (this.buffers.brake.length > 50) this.buffers.brake.shift();
        if (this.buffers.throttle.length > 50) this.buffers.throttle.shift();
    }

    _calculateVariance(buffer) {
        if (buffer.length < 2) return 0;
        const mean = buffer.reduce((a, b) => a + b) / buffer.length;
        return buffer.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / buffer.length;
    }

    _emitInsight(type, message, priority = 'normal') {
        backendEmitter.emit('legend:insight', {
            type,
            message,
            priority,
            state: { ...this.state },
            timestamp: Date.now()
        });
    }

    getState() {
        return { ...this.state };
    }
}

module.exports = new LegendEngine();

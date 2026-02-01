const EventEmitter = require('events');

/**
 * WeatherAdvisoryService ("The Skywatch")
 * 
 * Consumes Sovereign Environmental Physics to provide strategic consulting.
 * 
 * Capabilities:
 * - Air/Track Temperature Monitoring
 * - Wind Vector Analysis (Headwind/Tailwind on Strahghts)
 * - Grip Evolution Estimation
 * - Storm / Rain Prediction (if supported by sim)
 */
class WeatherAdvisoryService extends EventEmitter {
    constructor() {
        super();
        this.currentState = {
            airTemp: 0,
            trackTemp: 0,
            windVel: 0,
            windDir: 0,
            solarAltitude: 0,
            density: 1.225 // Standard air density
        };
        
        this.history = []; // Buffer for trend analysis (1 min)
    }

    /**
     * Process a frame to update weather model
     * @param {Object} frame Sovereign Frame
     */
    processFrame(frame) {
        if (!frame) return;
        
        // Extract Environment Data
        // Prioritize Sovereign Headers -> Legacy headers -> Defaults
        const air = frame.AirTemp || 20;
        const track = frame.TrackTemp || frame.TrackTempCrew || 20;
        const windV = frame.WindVel || 0;
        const windD = frame.WindDir || 0;
        const sunItem = frame.SolarAltitude || 0;

        // Detect Change
        const tempDelta = Math.abs(air - this.currentState.airTemp);
        const trackDelta = Math.abs(track - this.currentState.trackTemp);

        // Update State
        this.currentState = {
            airTemp: air,
            trackTemp: track,
            windVel: windV,
            windDir: windD,
            solarAltitude: sunItem,
            timestamp: new Date()
        };

        // Emit significant changes (e.g. 1 degree shift)
        if (tempDelta > 0.5 || trackDelta > 0.5) {
            this.emit('weather:condition_change', this.currentState);
        }
        
        // Buffer for trends
        if (this.history.length > 60) this.history.shift(); 
        this.history.push(this.currentState);
    }

    /**
     * Get strategic advice based on current wind vector vs car heading
     * @param {number} carHeadingRad 
     */
    getAeroAdvice(carHeadingRad) {
        // Simple headwind/tailwind calc
        // WindDir is usually North-relative
        // Dot product of wind vector and car vector
        
        // Placeholder implementation
        return {
            type: 'neutral',
            effect: 'none'
        };
    }

    getCurrentState() {
        return { ...this.currentState };
    }
}

module.exports = new WeatherAdvisoryService();
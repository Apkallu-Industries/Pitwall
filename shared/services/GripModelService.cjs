const EventEmitter = require('events');

/**
 * GripModelService ("The Cortex")
 * 
 * Synthesizes environmental physics (Skywatch) and driving data (CornerPerformance)
 * to model the living friction coefficient of the track.
 * 
 * Architecture:
 * 1. Corner-Specific Grip: Localized friction based on observed G-load performance.
 * 2. Global Grip: Weighted average representing session-wide track state.
 * 3. Surface Model: Interpolated 1D heatmap (Future).
 */
class GripModelService extends EventEmitter {
    constructor() {
        super();
        
        // State
        this.globalGrip = 1.0; // Baseline
        this.cornerGrip = new Map(); // cornerId -> { grip: number, confidence: number, lastUpdate: ts }
        this.weatherFactor = 1.0; // Environmental modifier
        
        // History for trend analysis
        this.gripHistory = []; 

        // Constants
        this.OPTIMAL_TRACK_TEMP = 35.0; // C (Generic GT3 baseline)
        this.TEMP_SENSITIVITY = 0.002; // Grip loss per degree off optimal
    }

    /**
     * Ingest Weather Updates (Skywatch)
     * Updates the baseline "Potential Grip" of the surface.
     */
    updateWeather(weather) {
        if (!weather) return;

        // 1. Calculate Thermal Grip Factor
        // Bell curve around optimal temp
        const deltaT = Math.abs(weather.trackTemp - this.OPTIMAL_TRACK_TEMP);
        const thermalPenalty = deltaT * this.TEMP_SENSITIVITY;
        
        // 2. Solar/Time Factor (Rubbering proxy - massive simplification)
        // Late afternoon = rubbered in? 
        const rubberFactor = 1.0; // TODO: Implement lap-count based rubbering

        this.weatherFactor = Math.max(0.8, 1.0 - thermalPenalty) * rubberFactor;

        this._recalculateGlobal();
    }

    /**
     * Ingest Corner Performance (CornerPerformanceService)
     * Updates the "Realized Grip" for specific sectors.
     */
    processCorner(performance) {
        if (!performance || !performance.metrics) return;

        const { cornerId, metrics, score } = performance;
        const currentLatG = Math.abs(metrics.lateralG);
        
        // 1. Fetch Session Best for this corner (Theoretical Limit so far)
        // We rely on the score.optimization which compares speed. 
        // Let's infer grip from G-Load ratio.
        
        let cornerState = this.cornerGrip.get(cornerId);
        if (!cornerState) {
            cornerState = { 
                maxObservedG: 0, 
                currentGrip: this.weatherFactor, 
                samples: 0 
            };
        }

        // Update Max Observed (Evolution)
        if (currentLatG > cornerState.maxObservedG) {
            cornerState.maxObservedG = currentLatG;
        }

        // Determine Grip Performance Ratio
        // If we pull 1.5G today and Max is 1.6G, grip might be 0.94 (or driver underperformed)
        // We weight this by the "Stability" score to filter out driver error.
        // High Stability + Low G = Low Grip.
        // Low Stability + Low G = Driver Error.
        
        const driverConfidence = score.stability / 100;
        let inferredGrip = this.weatherFactor; // Default to env

        // Only update local model if driver was stable (data is valid)
        if (cornerState.maxObservedG > 0 && driverConfidence > 0.8) {
            const performanceRatio = currentLatG / cornerState.maxObservedG;
            // Blending factor: How much we trust this single lap vs history
            inferredGrip = (performanceRatio * 0.3) + (cornerState.currentGrip * 0.7); 
        }

        // Update State
        cornerState.currentGrip = inferredGrip;
        cornerState.lastUpdate = performance.ts;
        cornerState.samples++;
        
        this.cornerGrip.set(cornerId, cornerState);
        this._recalculateGlobal();
        
        // Emit Corner Update
        this.emit('grip:corner_update', {
            cornerId,
            grip: parseFloat(inferredGrip.toFixed(3)),
            confidence: driverConfidence
        });
    }

    /**
     * Aggregator
     */
    _recalculateGlobal() {
        if (this.cornerGrip.size === 0) {
            this.globalGrip = this.weatherFactor;
        } else {
            // Weighted avg of corners (could weight by corner importance/length)
            let sum = 0;
            this.cornerGrip.forEach(c => sum += c.currentGrip);
            const cornerAvg = sum / this.cornerGrip.size;
            
            // Blend Environment (Potential) and Observed (Realized)
            this.globalGrip = (this.weatherFactor * 0.4) + (cornerAvg * 0.6);
        }

        this.emit('grip:global_update', {
            index: parseFloat(this.globalGrip.toFixed(3)),
            weatherComponent: parseFloat(this.weatherFactor.toFixed(3)),
            trackTemp: this.weatherFactor // approximation for debugging
        });
    }

    getSnapshot() {
        return {
            globalGrip: this.globalGrip,
            cornerGrip: Object.fromEntries(this.cornerGrip),
            weatherFactor: this.weatherFactor
        };
    }
}

module.exports = new GripModelService();
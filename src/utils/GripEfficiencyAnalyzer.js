/**
 * GripEfficiencyAnalyzer
 * Analyzes telemetry to calculate grip utilization, dynamic G-limits, and trail-braking efficiency.
 */
export class GripEfficiencyAnalyzer {
  constructor(config = {}) {
    this.maxG = config.defaultMaxG || 2.0;
    this.decayRate = config.decayRate || 0.9995; // Very slow decay to adapt to lower grip conditions
    this.minG = config.minG || 1.2;
    this.maxGPossible = config.maxGPossible || 5.0;
    
    this.history = [];
    this.maxHistoryLength = config.maxHistoryLength || 60; // ~2 seconds at 30Hz
  }

  /**
   * Process a single telemetry sample
   * @param {Object} sample Normalized telemetry sample
   * @returns {Object} Analysis results
   */
  process(sample) {
    const latG = sample.g?.lat || 0;
    const longG = sample.g?.long || 0;
    
    // Combined G magnitude (Vector sum)
    const currentG = Math.sqrt(latG * latG + longG * longG);
    
    // Update dynamic peak finder
    if (currentG > this.maxG && currentG < this.maxGPossible) {
      this.maxG = currentG;
    } else {
      // Slow decay to adapt if conditions change (e.g. rain)
      this.maxG = Math.max(this.minG, this.maxG * this.decayRate);
    }
    
    // Utilization percentage
    const utilization = (currentG / this.maxG) * 100;
    
    // Add to history for tail/arc analysis
    this.history.push({ latG, longG, timestamp: Date.now() });
    if (this.history.length > this.maxHistoryLength) {
      this.history.shift();
    }
    
    const trait = this.analyzeTrait();
    
    return {
      currentG,
      maxG: this.maxG,
      utilization,
      utilizationColor: this.getUtilizationColor(utilization),
      trait,
      isOverlimit: currentG > this.maxG * 1.05 // 5% buffer before "overlimit" flash
    };
  }

  /**
   * Determine color based on utilization
   */
  getUtilizationColor(utilization) {
    if (utilization > 95) return '#ef4444'; // Red (Critical)
    if (utilization > 80) return '#eab308'; // Yellow (Optimal/High)
    return '#22c55e'; // Green (Safe/Under-utilized)
  }

  /**
   * Analyze driving style traits
   */
  analyzeTrait() {
    if (this.history.length < 30) return null;
    
    const recent = this.history;
    const avgLongG = recent.reduce((sum, h) => sum + h.longG, 0) / recent.length;
    const avgLatG = recent.reduce((sum, h) => sum + Math.abs(h.latG), 0) / recent.length;
    const peakG = Math.max(...recent.map(h => Math.sqrt(h.latG * h.latG + h.longG * h.longG)));
    
    // 1. Grip Under-utilizer: High speed but low G Usage
    if (peakG < this.maxG * 0.7) {
      return 'Grip Under-utilizer';
    }

    // 2. Binary Braker: High braking G but very low lateral G at the same time (no trail-braking)
    const brakingSamples = recent.filter(h => h.longG < -1.0);
    if (brakingSamples.length > 10) {
      const avgLatDuringBraking = brakingSamples.reduce((sum, h) => sum + Math.abs(h.latG), 0) / brakingSamples.length;
      if (avgLatDuringBraking < 0.2) {
        return 'Binary Braker';
      }
    }

    // 3. Aggressive Trail Braker: High lateral G while still having significant longitudinal load
    const corneringSamples = recent.filter(h => Math.abs(h.latG) > 1.2);
    if (corneringSamples.length > 10) {
      const avgLongDuringCornering = corneringSamples.reduce((sum, h) => sum + h.longG, 0) / corneringSamples.length;
      if (avgLongDuringCornering < -0.4) {
        return 'Aggressive Trail Braker';
      }
      
      // 4. Smooth Rotational Driver: Balanced inputs near the limit
      if (avgLongDuringCornering > -0.2 && avgLongDuringCornering < 0.2 && peakG > this.maxG * 0.9) {
        return 'Smooth Rotational Driver';
      }
    }
    
    return null;
  }
}

export const gripAnalyzer = new GripEfficiencyAnalyzer();

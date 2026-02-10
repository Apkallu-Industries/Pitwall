/**
 * PMR Technique Analyzer
 * Analyzes deep telemetry patterns to generate technique markers and DNA.
 * Ported to CommonJS
 */
class PmrTechniqueAnalyzer {
  constructor() {
    this.reset();
  }

  reset() {
    this.samples = [];
    this.sectorSamples = {}; // sectorId -> samples[]
    this.stats = {
      smoothness: 0,
      slipMastery: 0,
      hybridEfficiency: 0,
      sympathy: 0,
    };
  }

  /**
   * Add a sample for analysis
   * @param {Object} sample Raw PMR telemetry sample
   * @param {number} sector Current sector ID
   */
  addSample(sample, sector = 1) {
    if (!sample || !sample.chassis) return;
    
    const enrichedSample = { ...sample, _sector: sector };
    this.samples.push(enrichedSample);
    
    if (!this.sectorSamples[sector]) {
      this.sectorSamples[sector] = [];
    }
    this.sectorSamples[sector].push(enrichedSample);
  }

  /**
   * Analyze the collected lap data
   * @returns {Object} Technique markers, scores, and sector breakdown
   */
  analyzeLap() {
    if (this.samples.length < 50) return { scores: this.stats, markers: [], sectorDNA: {} };

    console.log(`[TechniqueAnalyzer] Analyzing lap with ${this.samples.length} samples across ${Object.keys(this.sectorSamples).length} sectors...`);

    // 1. Calculate Global Stats
    const globalScores = this.calculateScoresForBatch(this.samples);
    this.stats = globalScores;

    // 2. Calculate Per-Sector DNA
    const sectorDNA = {};
    Object.entries(this.sectorSamples).forEach(([sectorId, samples]) => {
      if (samples.length > 5) {
        sectorDNA[sectorId] = this.calculateScoresForBatch(samples);
      }
    });

    const markers = this.generateMarkers();
    
    return {
       scores: this.stats,
       markers,
       sectorDNA
    };
  }

  calculateScoresForBatch(batch) {
    const steeringData = batch.map(s => s.chassis?.steeringWheelAngle || 0);
    const throttleData = batch.map(s => s.drivetrain?.throttle || 0);
    const brakeData = batch.map(s => s.drivetrain?.brake || 0);

    return {
      smoothness: this.calculateSmoothness(steeringData, throttleData, brakeData),
      slipMastery: this.calculateGripMastery(batch),
      hybridEfficiency: this.calculateHybridEfficiency(batch),
      sympathy: this.calculateMechanicalSympathy(batch),
    };
  }

  calculateSmoothness(steering, throttle, brake) {
    let steeringDeltaTotal = 0;
    for (let i = 1; i < steering.length; i++) {
      steeringDeltaTotal += Math.abs(steering[i] - steering[i-1]);
    }
    
    // Normalize by length and scale
    // Lower average delta = higher smoothness
    const avgSteeringDelta = (steeringDeltaTotal / steering.length) * 100;
    const steeringSmoothness = Math.max(0, 100 - avgSteeringDelta);

    return Math.round(steeringSmoothness);
  }

  calculateGripMastery(batch) {
    let gripScoreTotal = 0;
    let count = 0;

    batch.forEach(s => {
      const wheels = s.wheels || [];
      if (wheels.length < 4) return;

      // Extract slip angles (in degrees)
      const avgSlip = wheels.reduce((sum, w) => sum + Math.abs(w.slipAngle || 0), 0) / 4;
      const gLat = Math.abs(s.chassis.accelerationLS?.x || 0) / 9.81; // Local space lateral G

      // Mastery is finding the "Peak" - usually around 5-8 degrees for GT/Proto
      // If G is high and Slip is within 4-9 degrees, score is high
      if (gLat > 1.0) {
        if (avgSlip >= 4 && avgSlip <= 9) {
           gripScoreTotal += 100;
        } else if (avgSlip > 9) {
           gripScoreTotal += Math.max(0, 100 - (avgSlip - 9) * 10); // Deduct for sliding
        } else {
           gripScoreTotal += (avgSlip / 4) * 100; // Deduct for under-driving
        }
        count++;
      }
    });

    return count > 0 ? Math.round(gripScoreTotal / count) : 70;
  }

  calculateHybridEfficiency(batch) {
    let efficiencyCount = 0;
    let totalSamples = 0;

    batch.forEach(s => {
       const drivetrain = s.drivetrain || {};
       if (drivetrain.batteryRemaining === undefined) return;

       totalSamples++;
       // Efficiency check: Are we deploying (negative useRate) when throttle is high?
       // Are we regenerating (positive useRate) when braking?
       const throttle = drivetrain.throttle || 0;
       const brake = drivetrain.brake || 0;
       const flow = drivetrain.batteryUseRate || 0; // Negative usually means deployment in PMR

       if (throttle > 0.8 && flow < -50) efficiencyCount++;
       if (brake > 0.5 && flow > 20) efficiencyCount++;
    });

    return totalSamples > 0 ? Math.min(100, Math.round((efficiencyCount / (totalSamples * 0.4)) * 100)) : 50;
  }

  calculateMechanicalSympathy(batch) {
    let loadSpikes = 0;
    const loads = batch.map(s => s.suspension?.avgLoads || [0,0,0,0]);
    
    for (let i = 1; i < loads.length; i++) {
       const prevTotal = loads[i-1].reduce((a, b) => a + b, 0);
       const currTotal = loads[i].reduce((a, b) => a + b, 0);
       if (Math.abs(currTotal - prevTotal) > 500) loadSpikes++; // Abrupt mass transfer
    }

    const sympathy = Math.max(0, 100 - (loadSpikes / batch.length) * 1000);
    return Math.round(sympathy);
  }

  generateMarkers() {
    const markers = [];
    if (this.stats.smoothness > 85) markers.push('Smooth Operator');
    if (this.stats.slipMastery > 90) markers.push('Edge Finder');
    if (this.stats.slipMastery < 50) markers.push('Tire Shredder');
    if (this.stats.sympathy > 90) markers.push('Mechanical Sympathy');
    if (this.stats.hybridEfficiency > 85) markers.push('E-Master');
    
    return markers;
  }
}

module.exports = PmrTechniqueAnalyzer;

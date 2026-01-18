// shared/services/FFBMonitor.cjs
// Moved from backend/services/FFBMonitor.cjs

/**
 * FFBMonitor - Physics-Aware Torque Analysis
 * Monitors force-feedback signals to detect clipping (saturation)
 * and calculate hardware utilization.
 */

class FFBMonitor {
  constructor() {
    this.reset();
  }

  reset() {
    this.stats = {
      clippingFrames: 0,
      totalFrames: 0,
      maxObservedTorque: 0,
      cumulativeUtilization: 0,
    };
    this.isClipping = false;
  }

  /**
   * Analyze a single telemetry frame for FFB health
   * @param {Object} frame - Telemetry frame
   * @param {Object} rigProfile - Hardware context (torqueNm)
   */
  analyzeFrame(frame, rigProfile) {
    if (!frame || !frame.carState) return;

    // iRacing PctTorque is the best direct indicator of software-level clipping
    const pctTorque = frame.raw?.SteeringWheelPctTorque || frame.carState.steeringPct || 0;
    const absPct = Math.abs(pctTorque);

    // Physics torque requested (Nm)
    const physicsTorque = Math.abs(frame.raw?.SteeringWheelTorque || 0);

    // Hardware Torque Max (Nm) from Rig Profile
    const hardwareMaxNm = rigProfile?.wheelbase?.torqueNm || 2.0; // Default to 2Nm (G29 class)

    this.stats.totalFrames++;

    // 1. Clipping Detection (Saturation)
    const isSaturated = absPct >= 0.99;
    this.isClipping = isSaturated;
    if (isSaturated) this.stats.clippingFrames++;

    // 2. Max Observed Torque
    if (physicsTorque > this.stats.maxObservedTorque) this.stats.maxObservedTorque = physicsTorque;

    // 3. Utilization Calculation (% of hardware's potential being used)
    const utilization = physicsTorque / hardwareMaxNm;
    this.stats.cumulativeUtilization += utilization;

    return { isClipping: this.isClipping, utilization, physicsTorque, hardwareMaxNm };
  }

  /** Summarize FFB health for a lap */
  getLapSummary() {
    const total = this.stats.totalFrames || 1;
    const clippingPct = (this.stats.clippingFrames / total) * 100;
    const avgUtilization = (this.stats.cumulativeUtilization / total) * 100;
    return {
      clippingPct: parseFloat(clippingPct.toFixed(2)),
      avgUtilization: parseFloat(avgUtilization.toFixed(2)),
      maxTorque: parseFloat(this.stats.maxObservedTorque.toFixed(2)),
      healthScore: Math.max(0, 100 - clippingPct * 5), // Penalty for clipping
    };
  }

  /** Get wheelbase-specific tuning advice */
  getAdvice(rigProfile) {
    const summary = this.getLapSummary();
    const torqueNm = rigProfile?.wheelbase?.torqueNm || 2.2;
    if (summary.clippingPct > 5) {
      if (torqueNm < 5) return 'Wheelbase saturated. Reduce FFB Strength in iRacing or upgrade to Direct Drive.';
      return `High clipping (${summary.clippingPct}%). Increase iRacing Max Force (e.g. to ${Math.ceil(summary.maxTorque)}Nm) to regain steering detail.`;
    }
    if (summary.avgUtilization < 20 && torqueNm > 10) {
      return 'Under-utilized Direct Drive. Consider decreasing iRacing Max Force for more dynamic range.';
    }
    return 'FFB Health optimal. Good balance between detail and force.';
  }
}

module.exports = new FFBMonitor();

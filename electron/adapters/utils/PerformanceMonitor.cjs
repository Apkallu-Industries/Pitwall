// Performance Monitor - Lightweight metrics collection for telemetry adapters
// Ported to CommonJS

class PerformanceMonitor {
  constructor(options = {}) {
    this.windowSize = options.windowSize || 1000;
    this.metrics = {
      packetsReceived: 0,
      packetsProcessed: 0,
      wsMessages: 0,
      dbWrites: 0,
      errors: 0,
    };
    
    this.timings = {}; // Operation -> { total, count, min, max }
    this.startTime = Date.now();
    this.lastReset = Date.now();
  }

  increment(metric, amount = 1) {
    if (this.metrics[metric] !== undefined) {
      this.metrics[metric] += amount;
    }
  }

  /**
   * Measure synchronous operation
   */
  measure(name, fn) {
    const start = performance.now();
    try {
      return fn();
    } finally {
      this.recordTiming(name, performance.now() - start);
    }
  }

  /**
   * Measure asynchronous operation
   */
  async measureAsync(name, fn) {
    const start = performance.now();
    try {
      return await fn();
    } finally {
      this.recordTiming(name, performance.now() - start);
    }
  }

  recordTiming(name, duration) {
    if (!this.timings[name]) {
      this.timings[name] = { total: 0, count: 0, min: Infinity, max: -Infinity };
    }
    const t = this.timings[name];
    t.total += duration;
    t.count++;
    t.min = Math.min(t.min, duration);
    t.max = Math.max(t.max, duration);
  }

  getStats() {
    const now = Date.now();
    const durationSec = (now - this.lastReset) / 1000;
    
    const stats = {
      uptime: (now - this.startTime) / 1000,
      metrics: { ...this.metrics },
      rates: {
        packetsPerSec: this.metrics.packetsReceived / durationSec,
        processedPerSec: this.metrics.packetsProcessed / durationSec,
        dropRate: this.metrics.packetsReceived > 0 
          ? (1 - (this.metrics.packetsProcessed / this.metrics.packetsReceived)) * 100 
          : 0,
      },
      timings: {},
    };

    // Calculate averages
    for (const [name, t] of Object.entries(this.timings)) {
      stats.timings[name] = {
        avg: t.count > 0 ? t.total / t.count : 0,
        min: t.min === Infinity ? 0 : t.min,
        max: t.max === -Infinity ? 0 : t.max,
        count: t.count,
      };
    }

    return stats;
  }

  reset() {
    this.lastReset = Date.now();
    for (const key in this.metrics) this.metrics[key] = 0;
    this.timings = {};
  }
}

module.exports = PerformanceMonitor;

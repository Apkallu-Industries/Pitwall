// Batch Queue - Batches items into chunks for efficient processing (e.g. DB writes)
// Ported to CommonJS

class BatchQueue {
  constructor(options = {}) {
    this.maxSize = options.maxSize || 100;
    this.maxWaitMs = options.maxWaitMs || 1000;
    this.onFlush = options.onFlush || (async () => {});
    
    this.queue = [];
    this.timer = null;
    this.isFlushing = false;
  }

  /**
   * Push an item into the queue
   */
  push(item) {
    this.queue.push(item);

    if (this.queue.length >= this.maxSize) {
      this.flush();
    } else if (!this.timer) {
      this.startTimer();
    }
  }

  /**
   * Clear queue and stop timer
   */
  clear() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.queue = [];
  }

  async flush() {
    if (this.isFlushing || this.queue.length === 0) return;

    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.isFlushing = true;
    const batch = [...this.queue];
    this.queue = [];

    try {
      await this.onFlush(batch);
    } catch (error) {
      console.error('[BatchQueue] Flush error:', error);
    } finally {
      this.isFlushing = false;
      
      // If items were added while flushing, restart timer
      if (this.queue.length > 0) {
        this.startTimer();
      }
    }
  }

  /**
   * Force flush regardless of size or timer
   */
  async forceFlush() {
    await this.flush();
  }

  startTimer() {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), this.maxWaitMs);
  }

  getStats() {
    return {
      queueSize: this.queue.length,
      maxSize: this.maxSize,
      isFlushing: this.isFlushing,
    };
  }
}

module.exports = BatchQueue;

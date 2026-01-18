// Ring Buffer - Lock-free circular buffer for high-frequency telemetry
// Zero-copy design for maximum performance
// Ported to CommonJS

class RingBuffer {
  constructor(size = 1000) {
    this.size = size;
    this.buffer = new Array(size);
    this.writeIndex = 0;
    this.readIndex = 0;
    this.count = 0;
    this.droppedCount = 0;
  }

  /**
   * Write data to buffer (non-blocking)
   * Drops oldest data if buffer is full
   */
  write(data) {
    this.buffer[this.writeIndex] = data;
    this.writeIndex = (this.writeIndex + 1) % this.size;

    if (this.count < this.size) {
      this.count++;
    } else {
      // Buffer full - drop oldest
      this.readIndex = (this.readIndex + 1) % this.size;
      this.droppedCount++;
    }
  }

  /**
   * Read single item from buffer (non-blocking)
   */
  read() {
    if (this.count === 0) return null;

    const data = this.buffer[this.readIndex];
    this.readIndex = (this.readIndex + 1) % this.size;
    this.count--;
    return data;
  }

  /**
   * Read multiple items in batch (more efficient)
   */
  readBatch(maxCount) {
    const batch = [];
    const toRead = Math.min(maxCount, this.count);

    for (let i = 0; i < toRead; i++) {
      batch.push(this.read());
    }

    return batch;
  }

  /**
   * Peek at next item without removing
   */
  peek() {
    if (this.count === 0) return null;
    return this.buffer[this.readIndex];
  }

  /**
   * Clear all data
   */
  clear() {
    this.readIndex = 0;
    this.writeIndex = 0;
    this.count = 0;
  }

  /**
   * Get buffer statistics
   */
  getStats() {
    return {
      size: this.size,
      count: this.count,
      available: this.size - this.count,
      utilization: (this.count / this.size) * 100,
      droppedCount: this.droppedCount,
    };
  }

  /**
   * Check if buffer is empty
   */
  isEmpty() {
    return this.count === 0;
  }

  /**
   * Check if buffer is full
   */
  isFull() {
    return this.count === this.size;
  }
}

module.exports = RingBuffer;

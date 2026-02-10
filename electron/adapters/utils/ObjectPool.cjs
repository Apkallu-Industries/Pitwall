// Object Pool - Reuses objects to minimize GC pressure in high-frequency loops
// Ported to CommonJS

class ObjectPool {
  constructor(factory, options = {}) {
    this.factory = factory;
    this.initialSize = options.initialSize || 100;
    this.maxSize = options.maxSize || 1000;
    this.pool = [];
    
    this.initialize();
  }

  initialize() {
    for (let i = 0; i < this.initialSize; i++) {
      this.pool.push(this.factory());
    }
  }

  /**
   * Acquire an object from the pool
   */
  acquire() {
    if (this.pool.length > 0) {
      return this.pool.pop();
    }
    return this.factory();
  }

  /**
   * Release an object back to the pool
   */
  release(obj) {
    if (this.pool.length < this.maxSize) {
      // Optional: reset object state (app-specific)
      this.pool.push(obj);
    }
  }

  getStats() {
    return {
      poolSize: this.pool.length,
      maxSize: this.maxSize,
    };
  }
}

module.exports = ObjectPool;

/**
 * TelemetryContract - Runtime Base for Adapters
 * 
 * Provides basic event emission and state tracking for all telemetry adapters.
 */

const EventEmitter = require('events');

class TelemetryContract extends EventEmitter {
  constructor(game) {
    super();
    this.game = game;
    this.isRunning = false;
  }

  /**
   * Main entry point to be implemented by child classes
   */
  async start() {
    throw new Error('Adapter must implement start() method');
  }

  /**
   * Main stop point to be implemented by child classes
   */
  stop() {
    this.isRunning = false;
    this.emit('telemetry:state', { state: 'stopped', game: this.game });
  }

  /**
   * Helper to emit unified telemetry frames
   */
  emitFrame(frame) {
    if (!frame.meta) frame.meta = {};
    frame.meta.game = this.game;
    frame.meta.timestamp = Date.now();
    
    this.emit('telemetry:frame', frame);
  }

  /**
   * Helper to emit state changes
   */
  emitState(state) {
    this.isRunning = (state === 'running');
    this.emit('telemetry:state', { state, game: this.game });
  }
}

module.exports = TelemetryContract;

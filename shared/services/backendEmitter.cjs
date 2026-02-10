const { EventEmitter } = require('events');

// Shared event bus for telemetry packets
const emitter = new EventEmitter();

module.exports = emitter;

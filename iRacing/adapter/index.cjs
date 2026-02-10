// Export iRacing adapters for the iRacing template (CommonJS)
// Legacy adapters have been removed; only N-API remains.
const IracingAdapterNapi = require('./iracing-adapter-napi.cjs');

module.exports = {
  IracingAdapterNapi
};

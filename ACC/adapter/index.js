// Export ACC adapters for the ACC template
module.exports = {
    AccAdapter: require('./acc-adapter.cjs'),
    AccKoffiBridge: require('./acc-koffi-bridge.cjs'),
    AccReaderNative: require('./acc-reader-native.cjs'),
    AccTicker: require('./acc-ticker.cjs')
};

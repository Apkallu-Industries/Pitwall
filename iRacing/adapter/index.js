// Export iRacing adapters for the iRacing template
module.exports = {
    IracingAdapterNative: require('./iracing-adapter-native.cjs'),
    IracingKoffiBridge: require('./iracing-koffi-bridge.cjs'),
    IracingRacecraftEngine: require('./iracing-racecraft-engine.cjs'),
    IracingSignalExtractor: require('./iracing-signal-extractor.cjs')
};

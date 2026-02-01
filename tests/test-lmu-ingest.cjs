const LmuAdapter = require('../LMU/adapter/lmu-adapter.cjs');

console.log('🏛️ Sovereign LMU Diagnostic - Initializing Adapter...');

const adapter = new LmuAdapter({
    restUrl: 'http://[::1]:6397/rest/watch/standings',
    fallbackUrl: 'http://localhost:6397/rest/watch/standings'
});

adapter.on('telemetry:state', (state) => {
    console.log(`📡 State Update: ${state.game} -> ${state.state}`);
});

adapter.on('telemetry:sessionInfo', (info) => {
    console.log(`🏎️ Session Detected: ${info.trackName} | ${info.carName} (${info.driverName})`);
});

let frameCount = 0;
adapter.on('telemetry:frame', (frame) => {
    frameCount++;
    if (frameCount % 60 === 0) {
        const p = frame.sample || frame;
        console.log(`[LMU] 🏎️  Speed: ${p.speedKmh?.toFixed(0)}km/h | RPM: ${p.rpm?.toFixed(0)}`);
    }
});

adapter.on('telemetry:pitState', (pit) => {
    console.log(`[LMU] 🔧 Pit Event: ${pit.event} | State: ${pit.state}`);
});

adapter.on('telemetry:raceControl', (rc) => {
    // console.log(`[LMU] 🚩 Race Control: Phase=${rc.gamePhase} | Flag=${rc.yellowFlagState}`);
});

adapter.on('telemetry:liveDeltas', (delta) => {
    console.log(`[LMU] ⏱️  Delta: ${delta.deltaToPersonalBest?.toFixed(3)}s | Gap Leader: ${delta.gapToLeader?.toFixed(1)}s | Trend: ${delta.trend}`);
});

async function run() {
    console.log('🚀 Starting LMU Adapter...');
    const result = await adapter.start();
    console.log(`Start result: ${result}`);

    // Run for 30 seconds to capture data
    console.log('⏳ Collecting data for 30 seconds...');
    setTimeout(() => {
        console.log(`✅ Collection complete. Total frames received: ${frameCount}`);
        adapter.stop();
        process.exit(0);
    }, 30000);
}

run().catch(err => {
    console.error('❌ Diagnostic Failed:', err);
    process.exit(1);
});

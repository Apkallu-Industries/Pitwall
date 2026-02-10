const adapter = require('./iracing-adapter-native.cjs');

async function test() {
    console.log('--- iRacing Native Reader Calibration ---');

    adapter.on('telemetry:state', (s) => {
        console.log(`[iracing] State: ${s.state}`);
    });

    adapter.on('telemetry:sessionInfo', (info) => {
        console.log(`[iracing] Session Detected: ${info.trackName} | ${info.carName}`);
    });

    adapter.on('telemetry:frame', (frame) => {
        // Log every 60 frames (approx 1s)
        if (frame.sequence % 60 === 0) {
            console.log(`[${frame.sequence}] Speed: ${frame.carState.speedKph} Kph | RPM: ${frame.carState.rpm} | Gear: ${frame.carState.gear}`);
        }
    });

    console.log('[iracing] Starting adapter...');
    const result = await adapter.start();
    console.log('[iracing] Adapter start result:', result);

    // Keep alive for 30s
    setTimeout(() => {
        console.log('[iracing] Stopping adapter...');
        adapter.stop();
        process.exit(0);
    }, 30000);
}

test();

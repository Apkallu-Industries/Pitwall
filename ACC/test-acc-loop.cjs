const AccAdapter = require('./adapter/acc-adapter.cjs');

async function test() {
    console.log('--- Testing ACC Adapter Loop ---');
    try {
        const adapter = new AccAdapter();

        adapter.on('telemetry:state', (state) => {
            console.log('State changed:', state);
        });

        adapter.on('telemetry:sessionInfo', (info) => {
            console.log('--- SESSION INFO RECEIVED ---');
            console.log(info);
        });

        adapter.on('telemetry:frame', (frame) => {
            if (frame.signals) {
                // Log only once every 10 frames to avoid spam, or just log the raw object
                if (Math.random() > 0.9) {
                    console.log('--- RAW DUMP ---');
                    console.log(JSON.stringify(frame.signals, null, 2));
                    console.log('PacketID:', frame.raw.packetId);
                }
            } else {
                console.log('Frame received but no signals');
            }
        });

        console.log('Starting adapter...');
        const success = await adapter.start();
        console.log('Start result:', success);

        if (success) {
            console.log('Adapter started. Waiting for data...');
            setTimeout(() => {
                console.log('Stopping adapter...');
                adapter.stop();
            }, 2000);
        } else {
            console.log('Adapter failed to start (likely shared memory not found, which is expected if ACC is not running).');
        }

    } catch (e) {
        console.error('Test failed with error:', e);
    }
}

test();

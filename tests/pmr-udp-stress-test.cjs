// tests/pmr-udp-stress-test.cjs
// Stress test for PMR UDP listener – repeatedly sends malformed packets
// and reports memory usage before and after.

const { startPMR, getLastPMRSample } = require('../backend/telemetry/udp/pmr-listener.cjs');
const dgram = require('dgram');

(async () => {
    console.log('--- PMR UDP Listener Stress Test ---');
    const stopListener = await startPMR(); // start listening

    const client = dgram.createSocket('udp4');
    const targetPort = 7576;
    const targetHost = '127.0.0.1'; // localhost (listener binds to default host 224.0.0.150, but we can still send to 127.0.0.1?)
    // Actually listener binds to multicast group; sending to localhost may not be received. We'll send to the multicast address.
    const multicastHost = '224.0.0.150';

    const malformedPackets = [
        // Empty packet
        Buffer.alloc(0),
        // Too short (just type byte)
        Buffer.from([0]),
        // Invalid type byte
        Buffer.from([255, 0, 0, 0]),
        // RaceInfo with insufficient data
        Buffer.from([0, 0, 0]),
        // Participant with missing fields
        Buffer.from([1, 0, 0]),
        // Telemetry with incomplete wheel data
        Buffer.from([2, 0, 0, 0, 0, 0, 0, 0]),
    ];

    const startMem = process.memoryUsage().heapUsed;
    console.log(`Initial heap used: ${(startMem / 1024 / 1024).toFixed(2)} MB`);

    const sendInterval = setInterval(() => {
        // pick a random malformed packet and send
        const pkt = malformedPackets[Math.floor(Math.random() * malformedPackets.length)];
        client.send(pkt, targetPort, multicastHost, (err) => {
            if (err) console.error('Send error:', err);
        });
    }, 10); // send every 10ms (~100 packets/sec)

    // Run for 10 seconds
    await new Promise((resolve) => setTimeout(resolve, 10000));

    clearInterval(sendInterval);
    client.close();
    // Stop listener gracefully
    stopListener();

    // Give a moment for cleanup
    await new Promise((r) => setTimeout(r, 500));

    const endMem = process.memoryUsage().heapUsed;
    console.log(`Final heap used: ${(endMem / 1024 / 1024).toFixed(2)} MB`);
    console.log(`Heap delta: ${((endMem - startMem) / 1024 / 1024).toFixed(2)} MB`);

    console.log('Stress test completed.');
})();

// backend/telemetry/udp/diagnose-pmr.js
// Ported to CommonJS

const dgram = require('dgram');

const PORTS = [7574, 7575, 7576, 7577, 7578, 7579, 7580];
const MULTICAST_ADDR = '224.0.0.150';

console.log('🚀 Starting Multi-Port PMR Telemetry Diagnostics (7574-7580)...');

PORTS.forEach(port => {
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

  socket.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`⚠️  [Port ${port}] Already in use by another application.`);
    } else {
      console.error(`❌ [Port ${port}] Socket error:`, err);
    }
    socket.close();
  });

  socket.on('message', (msg, rinfo) => {
    console.log(`\n✅ [Port ${port}] Packet Received!`);
    console.log(`   From: ${rinfo.address}:${rinfo.port}`);
    console.log(`   Size: ${msg.length} bytes`);
    console.log(`   Hex Preview (32b): ${msg.subarray(0, 32).toString('hex')}`);
  });

  socket.on('listening', () => {
    const address = socket.address();
    console.log(`🎧 [Port ${port}] Listening on ${address.address}:${address.port}`);
    
    try {
      socket.addMembership(MULTICAST_ADDR);
      console.log(`📡 [Port ${port}] Joined multicast group: ${MULTICAST_ADDR}`);
    } catch (err) {
      // Membership error
    }
  });

  socket.bind(port);
});

console.log('\n⏳ Waiting for packets on ports 7574-7580...');
console.log('Press Ctrl+C to stop.\n');

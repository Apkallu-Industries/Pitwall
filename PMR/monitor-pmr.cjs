#!/usr/bin/env node
// PMR/monitor-pmr.cjs
// Headless PMR Telemetry Monitor — Cathedral Debug Tool
// Run with: node PMR/monitor-pmr.cjs
//
// Tests UDP intake from Moza Pit House forwarding before starting full DDRE UI.

const dgram = require('dgram');

// Configuration — try BOTH Pit House forwarding AND direct multicast
const CONFIG = {
    port: 7576,
    bindAddress: '0.0.0.0',
    multicastGroup: '224.0.0.150',  // PMR direct multicast
    tryMulticast: true              // Attempt to join multicast group
};

// PMR UDP Packet Types (from pmr-parser.cjs)
const UDPPacketType = {
    RaceInfo: 0,
    ParticipantRaceState: 1,
    ParticipantVehicleTelemetry: 2,
    Timing: 3,
    GameState: 4,
    WeatherForecast: 5,
    ParticipantCount: 6,
    Participants: 7,
    Splits: 8,
    Version: 9
};

// Reverse lookup for logging
const PacketTypeName = Object.entries(UDPPacketType).reduce((acc, [k, v]) => {
    acc[v] = k;
    return acc;
}, {});

// Stats
const stats = {
    packetsReceived: 0,
    bytesReceived: 0,
    packetsByType: {},
    startTime: Date.now(),
    lastPacketTime: null
};

function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
}

function printStats() {
    const elapsed = Date.now() - stats.startTime;
    const pps = stats.packetsReceived / (elapsed / 1000);
    
    console.log('\n--- PMR Telemetry Stats ---');
    console.log(`Uptime:         ${formatDuration(elapsed)}`);
    console.log(`Packets:        ${stats.packetsReceived}`);
    console.log(`Data:           ${formatBytes(stats.bytesReceived)}`);
    console.log(`Rate:           ${pps.toFixed(1)} packets/sec`);
    console.log(`Last packet:    ${stats.lastPacketTime ? new Date(stats.lastPacketTime).toISOString() : 'none'}`);
    console.log('\nPackets by type:');
    
    for (const [type, count] of Object.entries(stats.packetsByType)) {
        const name = PacketTypeName[type] || `Unknown(${type})`;
        console.log(`  ${name.padEnd(30)} ${count}`);
    }
    console.log('---------------------------\n');
}

// Create UDP socket
const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

socket.on('message', (msg, rinfo) => {
    stats.packetsReceived++;
    stats.bytesReceived += msg.length;
    stats.lastPacketTime = Date.now();
    
    // Read packet type (first byte)
    const packetType = msg.readUInt8(0);
    stats.packetsByType[packetType] = (stats.packetsByType[packetType] || 0) + 1;
    
    const typeName = PacketTypeName[packetType] || `Unknown(${packetType})`;
    
    // Log each packet (first 10, then periodic)
    if (stats.packetsReceived <= 10 || stats.packetsReceived % 100 === 0) {
        console.log(`[${new Date().toISOString().slice(11, 23)}] ${typeName.padEnd(25)} ${msg.length} bytes from ${rinfo.address}:${rinfo.port}`);
    }
    
    // Print summary every 500 packets
    if (stats.packetsReceived % 500 === 0) {
        printStats();
    }
});

socket.on('error', (err) => {
    console.error('Socket error:', err.message);
    socket.close();
    process.exit(1);
});

socket.on('listening', () => {
    const addr = socket.address();
    
    // Joint Multicast Strategy for PMR/Madness Engine
    const groups = ['224.0.0.150', '226.0.0.150'];
    const activeGroups = [];

    if (CONFIG.tryMulticast) {
        for (const group of groups) {
            try {
                socket.addMembership(group);
                console.log(`[INFO] Joined multicast group ${group}`);
                activeGroups.push(group);
            } catch (err) {
                console.log(`[WARN] Could not join multicast ${group}: ${err.message}`);
            }
        }
    }
    
    const mode = activeGroups.length > 0 ? `Active Multicast (${activeGroups.join(', ')}) + Pit House` : 'Pit House Forwarding Only';
    
    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║       PMR TELEMETRY MONITOR — CATHEDRAL DEBUG TOOL           ║');
    console.log('╠══════════════════════════════════════════════════════════════╣');
    console.log(`║  Listening on:    ${addr.address}:${addr.port}`.padEnd(65) + '║');
    console.log(`║  Groups:          ${groups.join(', ')}`.padEnd(65) + '║');
    console.log(`║  Mode:            ${mode}`.padEnd(65) + '║');
    console.log('╠══════════════════════════════════════════════════════════════╣');
    console.log('║  Waiting for PMR telemetry packets...                        ║');
    console.log('║  Press Ctrl+C to stop and see final stats.                   ║');
    console.log('╚══════════════════════════════════════════════════════════════╝');
    console.log('');
});

// Bind to port
socket.bind(CONFIG.port, CONFIG.bindAddress);

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
    console.log('\n\nShutting down...');
    printStats();
    socket.close();
    process.exit(0);
});

// Periodic status if no packets
setInterval(() => {
    if (stats.packetsReceived === 0) {
        console.log(`[${new Date().toISOString().slice(11, 23)}] Waiting for packets on port ${CONFIG.port}...`);
    }
}, 5000);

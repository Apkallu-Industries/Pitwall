// backend/telemetry/udp/monitor-pmr.js
// Ported to CommonJS

const dgram = require('dgram');
const { decodeRaceInfo, decodeParticipant, decodeTelemetryPacket, UDPPacketType } = require('./pmr-parser.cjs');

const PORT = 7576;
const MULTICAST_ADDR = '224.0.0.150';

const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

let lastPacketTime = Date.now();
let packetCount = 0;

console.log(`🚀 PMR Live Monitor starting on port ${PORT}...`);

socket.on('message', (msg, rinfo) => {
  packetCount++;
  lastPacketTime = Date.now();
  
  const type = msg.readUInt8(0);
  const typeName = Object.keys(UDPPacketType).find(k => UDPPacketType[k] === type) || 'Unknown';
  
  process.stdout.write(`\rReceived: ${packetCount} | last: ${typeName} (${msg.length}b) from ${rinfo.address}    `);

  try {
    if (type === UDPPacketType.RaceInfo) {
      const info = decodeRaceInfo(msg);
      console.log('\n\n🏁 RACE INFO UPDATE:');
      console.table({
        Track: info.track,
        Layout: info.layout,
        Session: info.session,
        Laps: info.duration,
        Weather: info.weather,
        Ambient: `${info.ambientTempC}°C`,
        TrackTemp: `${info.trackTempC}°C`
      });
    } 
    else if (type === UDPPacketType.ParticipantVehicleTelemetry) {
      const tel = decodeTelemetryPacket(msg);
      if (packetCount % 60 === 0) { // Log every 60th packet
        console.log(`\n\n🏎️  VEHICLE TELEMETRY (Vehicle ID: ${tel.vehicleId}):`);
        console.table({
            RPM: Math.round(tel.drivetrain.engineRPM),
            Speed: `${(tel.chassis.forwardSpeed * 3.6).toFixed(1)} km/h`,
            Gear: tel.input.gear,
            Throttle: `${(tel.input.accelerator * 100).toFixed(0)}%`,
            Brake: `${(tel.input.brake * 100).toFixed(0)}%`,
            Fuel: `${tel.drivetrain.fuelRemaining.toFixed(1)}L`
        });
      }
    }
    else if (type === UDPPacketType.ParticipantRaceState) {
        const part = decodeParticipant(msg);
        if (part.isPlayer) {
            process.stdout.write(` | Lap: ${part.currentLap} | Pos: ${part.racePos} | LapTime: ${part.currentLapTime.toFixed(2)}s`);
        }
    }
  } catch (err) {
    console.error(`\n❌ Parse error: ${err.message}`);
  }
});

socket.on('listening', () => {
  const address = socket.address();
  console.log(`🎧 Listening on ${address.address}:${address.port}`);
  try {
    socket.addMembership(MULTICAST_ADDR);
    console.log(`📡 Joined multicast: ${MULTICAST_ADDR}`);
  } catch (e) {}
});

socket.bind(PORT);

setInterval(() => {
    if (Date.now() - lastPacketTime > 5000 && packetCount > 0) {
        console.log('\n⚠️  NO DATA RECEIVED FOR 5 SECONDS. Is PMR running and UDP/Multicast enabled?');
    }
}, 5000);

console.log('Press Ctrl+C to stop.\n');
